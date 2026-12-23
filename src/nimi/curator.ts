import type {
  NimiLocalAppTextMessage,
  NimiLocalAppTextTurnEvent,
  NimiLocalAppTextTurnInput,
} from '@nimiplatform/sdk/app';
import {
  YAMTRACK_STATUS_LABELS,
  type YamtrackMedia,
  type YamtrackMediaType,
} from '@/core/yamtrack-types';
import {
  getNimiAccountEpoch,
  isNimiConnectionRequiredResult,
  registerActiveNimiOperation,
  requireNimiRuntime,
  type NimiRequireRuntimeBlockedResult,
  type RequireRuntimeFn,
} from './runtime';

export const CURATOR_SLOT_ID = 'curator';
export const CURATOR_MAX_TOKENS = 1600;

export type CuratorMode = 'taste-picks' | 'spoiler-free-recap';

export interface CuratorContext {
  readonly serverLabel: string;
  readonly entries: readonly YamtrackMedia[];
  readonly targetMediaType?: YamtrackMediaType | 'all';
  readonly recapEntry?: YamtrackMedia | null;
}

export type CuratorOutcome =
  | {
      readonly status: 'completed';
      readonly text: string;
      readonly accountEpoch: number;
    }
  | {
      readonly status: 'cancelled';
      readonly partialText: string;
    }
  | {
      readonly status: 'connection-required';
      readonly blocked: NimiRequireRuntimeBlockedResult;
    }
  | {
      readonly status: 'failed';
      readonly message: string;
      readonly partialText: string;
    };

function formatLiveEntry(entry: YamtrackMedia): string {
  const statusLabel =
    entry.status !== null && entry.status in YAMTRACK_STATUS_LABELS
      ? YAMTRACK_STATUS_LABELS[entry.status]
      : 'Tracked';
  const scorePart = entry.score !== null ? ` | Score: ${entry.score}/10` : '';
  const progressPart = entry.progress !== null ? ` | Progress: ${entry.progress}` : '';
  const notesPart = entry.notes?.trim() ? ` | Notes: ${entry.notes.trim().slice(0, 140)}` : '';
  return `- "${entry.item.title}" [${entry.item.media_type} · ${entry.item.source}] Status: ${statusLabel}${scorePart}${progressPart}${notesPart}`;
}

export function buildCuratorMessages(options: {
  readonly mode: CuratorMode;
  readonly prompt: string;
  readonly context: CuratorContext;
}): readonly NimiLocalAppTextMessage[] {
  const { mode, context } = options;

  if (mode === 'spoiler-free-recap') {
    const target = context.recapEntry;
    const targetLine = target ? formatLiveEntry(target) : '(no title selected)';
    const systemText = [
      `You are Yamtrack AI Taste Curator connected to the user's real Yamtrack server "${context.serverLabel}".`,
      'Write a crisp, strictly SPOILER-FREE "Previously On..." recap calibrated ONLY up to the user\'s exact logged progress below.',
      'NEVER reveal plot twists, endings, or events beyond the logged progress.',
      'Respond in the same language as the user prompt.',
      '',
      'Target Tracked Title (Live Yamtrack Server):',
      targetLine,
    ].join('\n');

    const userPrompt =
      options.prompt.trim().slice(0, 1400)
      || (target
        ? `Give me a spoiler-free recap for "${target.item.title}" up to progress ${target.progress ?? 0}.`
        : 'Give me a spoiler-free progress recap.');

    return [
      { role: 'system', text: systemText },
      { role: 'user', text: userPrompt },
    ];
  }

  const ratedPool = [...context.entries]
    .sort((a, b) => (b.score ?? -1) - (a.score ?? -1))
    .slice(0, 25);

  const scopeHint =
    context.targetMediaType && context.targetMediaType !== 'all'
      ? `Focus recommendations primarily on ${context.targetMediaType}.`
      : 'Recommend across Movies, TV Shows, Anime, Manga, Books, or Games matching the user taste.';

  const systemText = [
    `You are Yamtrack AI Taste Curator connected to the user's real Yamtrack server "${context.serverLabel}".`,
    'Respond in the same language as the user prompt.',
    'Analyze ONLY the live tracked entries below (never pretend to see titles not listed).',
    scopeHint,
    'Provide: 1) A concise Taste Profile highlighting recurring themes, pacing, and genres from their top-rated titles, and 2) 4 tailored next picks NOT already listed below, explaining why each fits.',
    '',
    `Live Tracked Library Sample (${ratedPool.length} of ${context.entries.length} loaded):`,
    ...(ratedPool.length > 0 ? ratedPool.map(formatLiveEntry) : ['(no tracked titles loaded yet)']),
  ].join('\n');

  const userPrompt =
    options.prompt.trim().slice(0, 1400)
    || 'Synthesize my taste profile from my highest-rated Yamtrack titles and suggest 4 great next picks.';

  return [
    { role: 'system', text: systemText },
    { role: 'user', text: userPrompt },
  ];
}

export async function runCuratorStream(options: {
  readonly mode: CuratorMode;
  readonly prompt: string;
  readonly context: CuratorContext;
  readonly onDelta?: (delta: string, accumulated: string) => void;
  readonly signal?: AbortSignal;
  readonly requireRuntimeFn?: RequireRuntimeFn;
}): Promise<CuratorOutcome> {
  const capturedEpoch = getNimiAccountEpoch();
  const requireFn = options.requireRuntimeFn ?? requireNimiRuntime;

  const runtime = await requireFn({
    feature: 'AI Taste Curator',
    action: 'ai',
    slotId: CURATOR_SLOT_ID,
    ...(options.signal ? { signal: options.signal } : {}),
  });

  if (getNimiAccountEpoch() !== capturedEpoch) {
    return { status: 'cancelled', partialText: '' };
  }

  if (isNimiConnectionRequiredResult(runtime) || !runtime.ok) {
    return { status: 'connection-required', blocked: runtime };
  }

  const { scope } = runtime;
  if (scope.signal.aborted || options.signal?.aborted) {
    return { status: 'cancelled', partialText: '' };
  }

  const messages = buildCuratorMessages({
    mode: options.mode,
    prompt: options.prompt,
    context: options.context,
  });

  let cancelled = false;
  let cancelStreamFn: (() => Promise<void>) | null = null;
  const triggerCancel = () => {
    if (cancelled) return;
    cancelled = true;
    void cancelStreamFn?.().catch(() => undefined);
  };

  const unregister = registerActiveNimiOperation(triggerCancel);
  options.signal?.addEventListener('abort', triggerCancel, { once: true });
  scope.signal.addEventListener('abort', triggerCancel, { once: true });

  let accumulated = '';
  try {
    const turnInput: NimiLocalAppTextTurnInput = {
      selection: { slotId: CURATOR_SLOT_ID },
      messages: [...messages],
      maxTokens: CURATOR_MAX_TOKENS,
      temperature: 0.5,
    };

    const stream = await scope.client.ai.text.streamTurn(turnInput);
    cancelStreamFn = () => stream.cancel();

    if (
      cancelled
      || scope.signal.aborted
      || options.signal?.aborted
      || getNimiAccountEpoch() !== capturedEpoch
    ) {
      await stream.cancel().catch(() => undefined);
      return { status: 'cancelled', partialText: accumulated };
    }

    for await (const event of stream as AsyncIterable<NimiLocalAppTextTurnEvent>) {
      if (
        cancelled
        || scope.signal.aborted
        || options.signal?.aborted
        || getNimiAccountEpoch() !== capturedEpoch
      ) {
        await stream.cancel().catch(() => undefined);
        return { status: 'cancelled', partialText: accumulated };
      }

      if (event.type === 'delta' && event.text) {
        accumulated += event.text;
        options.onDelta?.(event.text, accumulated);
      } else if (event.type === 'failed') {
        const hint = event.actionHint ? ` (${event.actionHint})` : '';
        return {
          status: 'failed',
          message: `${event.reasonCode || 'AI Taste Curator request failed'}${hint}`,
          partialText: accumulated,
        };
      } else if (event.type === 'completed') {
        break;
      }
    }

    if (
      cancelled
      || scope.signal.aborted
      || options.signal?.aborted
      || getNimiAccountEpoch() !== capturedEpoch
    ) {
      return { status: 'cancelled', partialText: accumulated };
    }

    const trimmed = accumulated.trim();
    if (!trimmed) {
      return {
        status: 'failed',
        message: 'AI Taste Curator finished without returning any text.',
        partialText: accumulated,
      };
    }

    return {
      status: 'completed',
      text: trimmed,
      accountEpoch: capturedEpoch,
    };
  } catch (error) {
    if (
      cancelled
      || scope.signal.aborted
      || options.signal?.aborted
      || getNimiAccountEpoch() !== capturedEpoch
    ) {
      return { status: 'cancelled', partialText: accumulated };
    }
    return {
      status: 'failed',
      message: error instanceof Error ? error.message : String(error),
      partialText: accumulated,
    };
  } finally {
    unregister();
    options.signal?.removeEventListener('abort', triggerCancel);
    scope.signal?.removeEventListener('abort', triggerCancel);
  }
}
