import type {
  NimiLocalAppTextMessage,
  NimiLocalAppTextTurnEvent,
  NimiLocalAppTextTurnInput,
} from '@nimiplatform/sdk/app';
import { MEDIA_TYPE_META } from '../yamtrack/config';
import { formatProgressLabel } from '../yamtrack/library';
import type { MediaEntry, MediaType } from '../yamtrack/types';
import {
  guardNimiRuntime,
  isNimiConnectionRequiredResult,
  registerActiveNimiOperation,
  type NimiRequireRuntimeBlockedResult,
} from './runtime';

export interface CuratedRecommendation {
  readonly title: string;
  readonly mediaType: MediaType;
  readonly year: number | null;
  readonly creator: string;
  readonly genres: readonly string[];
  readonly totalProgress: number | null;
  readonly reason: string;
}

export interface ParsedTasteCuration {
  readonly archetype: string;
  readonly profileSummary: string;
  readonly signatureTraits: readonly string[];
  readonly recommendations: readonly CuratedRecommendation[];
  readonly rawText: string;
}

export type TasteCurationOutcome =
  | { readonly status: 'completed'; readonly curation: ParsedTasteCuration }
  | { readonly status: 'cancelled'; readonly partialText: string }
  | { readonly status: 'connection-required'; readonly blocked: NimiRequireRuntimeBlockedResult }
  | { readonly status: 'failed'; readonly message: string; readonly partialText: string };

export interface ParsedSpoilerFreeRecap {
  readonly headline: string;
  readonly recap: string;
  readonly keyThreads: readonly string[];
  readonly rawText: string;
}

export type SpoilerFreeRecapOutcome =
  | { readonly status: 'completed'; readonly recap: ParsedSpoilerFreeRecap }
  | { readonly status: 'cancelled'; readonly partialText: string }
  | { readonly status: 'connection-required'; readonly blocked: NimiRequireRuntimeBlockedResult }
  | { readonly status: 'failed'; readonly message: string; readonly partialText: string };

type RawStreamOutcome =
  | { readonly status: 'completed'; readonly text: string }
  | { readonly status: 'cancelled'; readonly partialText: string }
  | { readonly status: 'connection-required'; readonly blocked: NimiRequireRuntimeBlockedResult }
  | { readonly status: 'failed'; readonly message: string; readonly partialText: string };

async function runCuratorTextStream(input: {
  readonly feature: string;
  readonly messages: NimiLocalAppTextMessage[];
  readonly temperature?: number;
  readonly maxTokens?: number;
  readonly signal?: AbortSignal;
  readonly onDelta?: (delta: string, accumulated: string) => void;
}): Promise<RawStreamOutcome> {
  const guard = await guardNimiRuntime({
    feature: input.feature,
    action: 'ai',
    slotId: 'curator',
  });
  if (!guard.ok) {
    return { status: 'connection-required', blocked: guard };
  }

  const scope = guard.scope;
  if (scope.signal.aborted || input.signal?.aborted) {
    return { status: 'cancelled', partialText: '' };
  }

  let cancelled = false;
  let streamCancel: (() => Promise<void>) | null = null;
  const triggerCancel = () => {
    if (cancelled) return;
    cancelled = true;
    void streamCancel?.().catch(() => undefined);
  };

  const unregister = registerActiveNimiOperation(triggerCancel);
  const onCallerAbort = () => triggerCancel();
  const onScopeAbort = () => triggerCancel();
  input.signal?.addEventListener('abort', onCallerAbort, { once: true });
  scope.signal.addEventListener('abort', onScopeAbort, { once: true });

  let accumulated = '';
  let sawTerminal = false;

  try {
    const turnInput: NimiLocalAppTextTurnInput = {
      selection: { slotId: 'curator' },
      messages: input.messages,
      ...(input.temperature !== undefined ? { temperature: input.temperature } : {}),
      ...(input.maxTokens !== undefined ? { maxTokens: input.maxTokens } : {}),
    };

    const stream = await scope.client.ai.text.streamTurn(turnInput);
    streamCancel = () => stream.cancel();

    if (cancelled || scope.signal.aborted || input.signal?.aborted) {
      await stream.cancel().catch(() => undefined);
      return { status: 'cancelled', partialText: accumulated };
    }

    for await (const event of stream as AsyncIterable<NimiLocalAppTextTurnEvent>) {
      if (cancelled || scope.signal.aborted || input.signal?.aborted) {
        await stream.cancel().catch(() => undefined);
        return { status: 'cancelled', partialText: accumulated };
      }

      if (event.type === 'delta') {
        accumulated += event.text;
        input.onDelta?.(event.text, accumulated);
      } else if (event.type === 'completed') {
        sawTerminal = true;
        return { status: 'completed', text: accumulated };
      } else if (event.type === 'failed') {
        sawTerminal = true;
        const message = event.actionHint
          ? `${event.reasonCode}: ${event.actionHint}`
          : `AI generation failed (${event.reasonCode})`;
        return { status: 'failed', message, partialText: accumulated };
      }
    }

    if (!sawTerminal) {
      if (cancelled) {
        return { status: 'cancelled', partialText: accumulated };
      }
      if (accumulated.trim().length > 0) {
        return { status: 'completed', text: accumulated };
      }
      return {
        status: 'failed',
        message: 'Stream ended before returning text.',
        partialText: accumulated,
      };
    }

    return { status: 'completed', text: accumulated };
  } catch (error) {
    if (cancelled || scope.signal.aborted || input.signal?.aborted) {
      return { status: 'cancelled', partialText: accumulated };
    }
    if (isNimiConnectionRequiredResult(error)) {
      return { status: 'connection-required', blocked: error };
    }
    return {
      status: 'failed',
      message: error instanceof Error ? error.message : String(error),
      partialText: accumulated,
    };
  } finally {
    unregister();
    input.signal?.removeEventListener('abort', onCallerAbort);
    scope.signal.removeEventListener('abort', onScopeAbort);
  }
}

export function normalizeMediaType(raw: string | undefined | null, fallback: MediaType = 'movie'): MediaType {
  if (!raw) return fallback;
  const cleaned = raw.trim().toLowerCase().replace(/[^a-z]/g, '');
  if (cleaned === 'movie' || cleaned === 'movies' || cleaned === 'film' || cleaned === 'cinema') return 'movie';
  if (cleaned === 'tv' || cleaned === 'tvshow' || cleaned === 'tvshows' || cleaned === 'show' || cleaned === 'series') return 'tv';
  if (cleaned === 'anime' || cleaned === 'animation') return 'anime';
  if (cleaned === 'manga' || cleaned === 'manhwa' || cleaned === 'comic') return 'manga';
  if (cleaned === 'book' || cleaned === 'books' || cleaned === 'novel' || cleaned === 'literature') return 'book';
  if (cleaned === 'game' || cleaned === 'games' || cleaned === 'videogame' || cleaned === 'videogames') return 'game';
  return fallback;
}

function parseOptionalInt(raw: unknown, min: number, max: number): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const val = Math.trunc(raw);
    return val >= min && val <= max ? val : null;
  }
  if (typeof raw === 'string') {
    const match = raw.match(/\d+/);
    if (match) {
      const val = Number.parseInt(match[0], 10);
      if (Number.isFinite(val) && val >= min && val <= max) return val;
    }
  }
  return null;
}

function cleanMarkdown(value: string): string {
  return value
    .replace(/^\*\*|\*\*$/g, '')
    .replace(/^["“]|["”]$/g, '')
    .trim();
}

export function buildTasteCuratorMessages(
  entries: readonly MediaEntry[],
  options: {
    readonly targetMediaType?: MediaType | 'all';
    readonly moodPrompt?: string;
  } = {},
): NimiLocalAppTextMessage[] {
  const favorites = [...entries]
    .filter((entry) => entry.score !== null)
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
    .slice(0, 12);

  const referenceEntries = favorites.length > 0 ? favorites : entries.slice(0, 10);
  const favoriteLines = referenceEntries.map((entry) => {
    const scoreText = entry.score !== null ? `${entry.score}/10` : 'unrated';
    const genreText = entry.genres.length > 0 ? entry.genres.join(', ') : 'General';
    const noteText = entry.notes.trim() ? ` — "${entry.notes.trim().slice(0, 110)}"` : '';
    return `- [${entry.mediaType}] ${entry.title}${entry.year ? ` (${entry.year})` : ''} | ${scoreText} | ${genreText}${noteText}`;
  });

  const existingTitles = entries.map((e) => e.title).slice(0, 40);
  const targetFocus =
    options.targetMediaType && options.targetMediaType !== 'all'
      ? `Focus all 4 recommendations specifically on: ${MEDIA_TYPE_META[options.targetMediaType].pluralLabel} (${options.targetMediaType}).`
      : 'Recommend a balanced cross-media mix spanning Movies, TV Shows, Anime, Manga, Books, and Games (4 distinct picks).';

  const systemPrompt = [
    'You are Yamtrack AI Taste Curator, a sharp, spoiler-free cross-media critic across Movies, TV Shows, Anime, Manga, Books, and Video Games.',
    'Analyze the user\'s highest-rated titles, genres, and notes to craft a vivid Taste Profile and 4 highly tailored next recommendations they have NOT already tracked.',
    'Respond ONLY using this exact structured format so Yamtrack can parse each pick into a 1-click "Add to Planned" card:',
    'ARCHETYPE: <2-4 word memorable taste archetype>',
    'PROFILE: <2-3 concise sentences synthesizing their cross-media taste>',
    'TRAITS: <comma-separated 3-5 taste traits>',
    '',
    'RECOMMENDATION:',
    'TITLE: <Exact canonical title>',
    'TYPE: <movie | tv | anime | manga | book | game>',
    'YEAR: <4-digit release year>',
    'CREATOR: <Director, Studio, Author, or Developer>',
    'GENRES: <comma-separated 2-3 genres>',
    'TOTAL: <integer runtime minutes for movie, episodes for tv/anime, chapters for manga, pages for book, or hours for game>',
    'REASON: <1-2 crisp sentences connecting this pick to specific favorites from their library>',
    '',
    'Repeat the RECOMMENDATION: block for all 4 picks.',
  ].join('\n');

  const userLines = [
    'User\'s highest-rated and active library entries:',
    ...(favoriteLines.length > 0 ? favoriteLines : ['- (Empty library — suggest 4 acclaimed starter gems across media types)']),
    '',
    existingTitles.length > 0 ? `Already tracked (DO NOT recommend these): ${existingTitles.join(', ')}` : '',
    targetFocus,
    options.moodPrompt?.trim() ? `Current mood / request: ${options.moodPrompt.trim()}` : '',
  ].filter(Boolean);

  return [
    { role: 'system', text: systemPrompt },
    { role: 'user', text: userLines.join('\n') },
  ];
}

function tryParseJsonCuration(
  trimmed: string,
  fallbackType: MediaType,
): ParsedTasteCuration | null {
  const jsonMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = jsonMatch ? jsonMatch[1].trim() : trimmed;
  if (!candidate.startsWith('{') && !candidate.startsWith('[')) return null;

  try {
    const parsed = JSON.parse(candidate) as unknown;
    if (Array.isArray(parsed)) {
      const recommendations = normalizeJsonRecommendations(parsed, fallbackType);
      if (recommendations.length === 0) return null;
      return {
        archetype: 'Cross-Media Explorer',
        profileSummary: 'Tailored recommendations synthesized from your highest-rated titles.',
        signatureTraits: [],
        recommendations,
        rawText: trimmed,
      };
    }
    if (parsed && typeof parsed === 'object') {
      const obj = parsed as Record<string, unknown>;
      const rawRecs = Array.isArray(obj.recommendations)
        ? obj.recommendations
        : Array.isArray(obj.picks)
          ? obj.picks
          : [];
      const recommendations = normalizeJsonRecommendations(rawRecs, fallbackType);
      if (recommendations.length === 0 && typeof obj.profile !== 'string' && typeof obj.profileSummary !== 'string') {
        return null;
      }
      const traitsRaw = obj.signatureTraits ?? obj.traits;
      const signatureTraits = Array.isArray(traitsRaw)
        ? traitsRaw.filter((t): t is string => typeof t === 'string' && t.trim().length > 0).map((t) => t.trim())
        : typeof traitsRaw === 'string'
          ? traitsRaw.split(',').map((t) => t.trim()).filter(Boolean)
          : [];

      return {
        archetype: typeof obj.archetype === 'string' && obj.archetype.trim() ? obj.archetype.trim() : 'Cross-Media Explorer',
        profileSummary:
          typeof obj.profileSummary === 'string' && obj.profileSummary.trim()
            ? obj.profileSummary.trim()
            : typeof obj.profile === 'string' && obj.profile.trim()
              ? obj.profile.trim()
              : 'Tailored recommendations synthesized from your highest-rated titles.',
        signatureTraits: signatureTraits.slice(0, 6),
        recommendations,
        rawText: trimmed,
      };
    }
  } catch {
    return null;
  }
  return null;
}

function normalizeJsonRecommendations(
  items: readonly unknown[],
  fallbackType: MediaType,
): CuratedRecommendation[] {
  const seen = new Set<string>();
  const out: CuratedRecommendation[] = [];
  for (const item of items) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const obj = item as Record<string, unknown>;
    const title = typeof obj.title === 'string' ? cleanMarkdown(obj.title) : '';
    if (!title) continue;
    const key = title.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const typeRaw = typeof obj.mediaType === 'string' ? obj.mediaType : typeof obj.type === 'string' ? obj.type : '';
    const genres = Array.isArray(obj.genres)
      ? obj.genres.filter((g): g is string => typeof g === 'string' && g.trim().length > 0).map((g) => g.trim())
      : typeof obj.genres === 'string'
        ? obj.genres.split(',').map((g) => g.trim()).filter(Boolean)
        : [];

    out.push({
      title,
      mediaType: normalizeMediaType(typeRaw, fallbackType),
      year: parseOptionalInt(obj.year, 1880, 2100),
      creator: typeof obj.creator === 'string' ? cleanMarkdown(obj.creator) : '',
      genres: genres.slice(0, 4),
      totalProgress: parseOptionalInt(obj.totalProgress ?? obj.total, 1, 10000),
      reason: typeof obj.reason === 'string' ? cleanMarkdown(obj.reason) : '',
    });
  }
  return out;
}

export function parseCuratorOutput(
  rawText: string,
  fallbackType: MediaType = 'movie',
): ParsedTasteCuration {
  const trimmed = rawText.trim();
  const jsonParsed = tryParseJsonCuration(trimmed, fallbackType);
  if (jsonParsed) return jsonParsed;

  const extractHeaderField = (pattern: RegExp): string => {
    const match = trimmed.match(pattern);
    return match ? cleanMarkdown(match[1]) : '';
  };

  const archetype =
    extractHeaderField(/^(?:\*\*)?ARCHETYPE(?:\*\*)?\s*:\s*(.+)$/im) || 'Cross-Media Curator';
  const profileSummary =
    extractHeaderField(/^(?:\*\*)?(?:PROFILE|TASTE PROFILE)(?:\*\*)?\s*:\s*(.+)$/im) || '';
  const traitsLine = extractHeaderField(/^(?:\*\*)?TRAITS(?:\*\*)?\s*:\s*(.+)$/im);
  const signatureTraits = traitsLine
    ? traitsLine
        .split(/[,•|]+/)
        .map((t) => cleanMarkdown(t))
        .filter(Boolean)
        .slice(0, 6)
    : [];

  // Split into recommendation blocks by "RECOMMENDATION:" or numbered TITLE headers
  const blockSegments = trimmed.split(/(?=^(?:#+\s*)?(?:\*\*)?RECOMMENDATION(?:\s*\d+)?(?:\*\*)?\s*:?)/im);
  const recommendations: CuratedRecommendation[] = [];
  const seenTitles = new Set<string>();

  const parseBlock = (block: string) => {
    const field = (namePattern: string): string => {
      const rx = new RegExp(`^(?:[-*]\\s*)?(?:\\*\\*)?(?:${namePattern})(?:\\*\\*)?\\s*:\\s*(.+)$`, 'im');
      const m = block.match(rx);
      return m ? cleanMarkdown(m[1]) : '';
    };
    const title = field('TITLE');
    if (!title) return;
    const key = title.toLowerCase();
    if (seenTitles.has(key)) return;
    seenTitles.add(key);

    const typeStr = field('TYPE|MEDIA_TYPE|MEDIA TYPE');
    const year = parseOptionalInt(field('YEAR'), 1880, 2100);
    const creator = field('CREATOR|AUTHOR|DIRECTOR|STUDIO|DEVELOPER');
    const genresStr = field('GENRES|GENRE');
    const totalProgress = parseOptionalInt(field('TOTAL|LENGTH|EPISODES|CHAPTERS|PAGES|HOURS|RUNTIME'), 1, 10000);
    const reason = field('REASON|WHY|PITCH');

    const genres = genresStr
      ? genresStr
          .split(/[,/]+/)
          .map((g) => cleanMarkdown(g))
          .filter(Boolean)
          .slice(0, 4)
      : [];

    recommendations.push({
      title,
      mediaType: normalizeMediaType(typeStr, fallbackType),
      year,
      creator,
      genres,
      totalProgress,
      reason,
    });
  };

  if (blockSegments.length > 1) {
    for (const seg of blockSegments.slice(1)) {
      parseBlock(seg);
    }
  } else {
    // Fallback: split wherever a new TITLE: appears
    const titleBlocks = trimmed.split(/(?=^(?:[-*]\s*)?(?:\d+\.\s*)?(?:\*\*)?TITLE(?:\*\*)?\s*:)/im);
    for (const seg of titleBlocks) {
      parseBlock(seg);
    }
  }

  // Secondary fallback: bullet lines like "- Title (2020) [anime] — reason"
  if (recommendations.length === 0) {
    const lines = trimmed.split(/\r?\n/);
    for (const line of lines) {
      const m = line.match(/^(?:[-*]|\d+\.)\s+\*{0,2}([^(\[\-—:]+?)\*{0,2}(?:\s*\((\d{4})\))?(?:\s*\[([^\]]+)\])?\s*(?:—|-|:)\s*(.+)$/);
      if (!m) continue;
      const title = cleanMarkdown(m[1]);
      if (!title || /^(archetype|profile|traits)$/i.test(title)) continue;
      const key = title.toLowerCase();
      if (seenTitles.has(key)) continue;
      seenTitles.add(key);
      recommendations.push({
        title,
        mediaType: normalizeMediaType(m[3], fallbackType),
        year: parseOptionalInt(m[2], 1880, 2100),
        creator: '',
        genres: [],
        totalProgress: null,
        reason: cleanMarkdown(m[4]),
      });
    }
  }

  const fallbackProfile =
    profileSummary ||
    trimmed
      .split(/\r?\n/)
      .filter((line) => line.trim() && !/^(ARCHETYPE|TRAITS|RECOMMENDATION|TITLE|TYPE|YEAR|CREATOR|GENRES|TOTAL|REASON)\s*:/i.test(line.trim()))
      .slice(0, 2)
      .join(' ')
      .trim() ||
    'Taste profile synthesized from your tracked library.';

  return {
    archetype,
    profileSummary: fallbackProfile,
    signatureTraits,
    recommendations,
    rawText: trimmed,
  };
}

export async function streamTasteRecommendations(input: {
  readonly entries: readonly MediaEntry[];
  readonly targetMediaType?: MediaType | 'all';
  readonly moodPrompt?: string;
  readonly signal?: AbortSignal;
  readonly onDelta?: (delta: string, accumulated: string) => void;
}): Promise<TasteCurationOutcome> {
  const messages = buildTasteCuratorMessages(input.entries, {
    targetMediaType: input.targetMediaType,
    moodPrompt: input.moodPrompt,
  });

  const result = await runCuratorTextStream({
    feature: 'AI Taste Curator',
    messages,
    temperature: 0.65,
    maxTokens: 1400,
    signal: input.signal,
    onDelta: input.onDelta,
  });

  if (result.status !== 'completed') return result;

  const fallbackType: MediaType =
    input.targetMediaType && input.targetMediaType !== 'all' ? input.targetMediaType : 'movie';

  return {
    status: 'completed',
    curation: parseCuratorOutput(result.text, fallbackType),
  };
}

export function buildSpoilerFreeRecapMessages(entry: MediaEntry): NimiLocalAppTextMessage[] {
  const meta = MEDIA_TYPE_META[entry.mediaType];
  const progressDesc = formatProgressLabel(entry);

  const systemPrompt = [
    'You are Yamtrack\'s Spoiler-Free Recap Assistant.',
    'STRICT RULE: Never reveal plot twists, endings, character fates, or events occurring AFTER the user\'s exact logged progress.',
    'If progress is 0 (Planned), give a crisp spoiler-free premise hook and what to look forward to.',
    'Respond using this exact format:',
    'HEADLINE: <Short spoiler-free checkpoint label, e.g. Up to Episode 14 of Severance>',
    'RECAP: <2 concise paragraphs recapping where the story/experience stands up to the logged point without spoiling anything ahead>',
    'THREADS:',
    '- <Active plot thread or character dynamic to keep in mind>',
    '- <Second key thread to remember>',
    '- <Third key thread to remember>',
  ].join('\n');

  const userLines = [
    `Title: ${entry.title}`,
    `Media type: ${meta.label}`,
    entry.year ? `Release year: ${entry.year}` : '',
    entry.creator ? `Creator/Studio/Author: ${entry.creator}` : '',
    entry.genres.length > 0 ? `Genres: ${entry.genres.join(', ')}` : '',
    `Tracking status: ${entry.status}`,
    `Current logged progress (DO NOT SPOIL BEYOND THIS POINT): ${progressDesc}`,
    entry.notes.trim() ? `User's own notes so far: ${entry.notes.trim()}` : '',
  ].filter(Boolean);

  return [
    { role: 'system', text: systemPrompt },
    { role: 'user', text: userLines.join('\n') },
  ];
}

export function parseSpoilerFreeRecap(rawText: string, entry: MediaEntry): ParsedSpoilerFreeRecap {
  const trimmed = rawText.trim();
  const headlineMatch = trimmed.match(/^(?:\*\*)?HEADLINE(?:\*\*)?\s*:\s*(.+)$/im);
  const headline = headlineMatch
    ? cleanMarkdown(headlineMatch[1])
    : `${entry.title} · ${formatProgressLabel(entry)}`;

  let recap = '';
  const recapMatch = trimmed.match(/^(?:\*\*)?RECAP(?:\*\*)?\s*:\s*([\s\S]*?)(?=^(?:\*\*)?THREADS(?:\*\*)?\s*:|$)/im);
  if (recapMatch) {
    recap = recapMatch[1].trim();
  } else {
    recap = trimmed
      .split(/\r?\n/)
      .filter((line) => !/^(?:\*\*)?(?:HEADLINE|THREADS)(?:\*\*)?\s*:/i.test(line.trim()) && !/^\s*[-*•]\s+/.test(line))
      .join('\n')
      .trim();
  }

  const threadsSection = trimmed.match(/^(?:\*\*)?THREADS(?:\*\*)?\s*:\s*([\s\S]+)$/im);
  const keyThreads = (threadsSection ? threadsSection[1] : '')
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:[-*•]|\d+\.)\s*/, '').trim())
    .filter(Boolean)
    .slice(0, 5);

  return {
    headline,
    recap: recap || trimmed,
    keyThreads,
    rawText: trimmed,
  };
}

export async function streamSpoilerFreeRecap(input: {
  readonly entry: MediaEntry;
  readonly signal?: AbortSignal;
  readonly onDelta?: (delta: string, accumulated: string) => void;
}): Promise<SpoilerFreeRecapOutcome> {
  const messages = buildSpoilerFreeRecapMessages(input.entry);
  const result = await runCuratorTextStream({
    feature: 'Spoiler-Free Recap',
    messages,
    temperature: 0.4,
    maxTokens: 900,
    signal: input.signal,
    onDelta: input.onDelta,
  });

  if (result.status !== 'completed') return result;

  return {
    status: 'completed',
    recap: parseSpoilerFreeRecap(result.text, input.entry),
  };
}
