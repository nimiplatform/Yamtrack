import { MEDIA_STATUSES, MEDIA_TYPES, POSTER_THEMES, type CustomList, type MediaEntry, type MediaStatus, type MediaType, type PosterTheme, type YamtrackState } from './types';
import { createInitialYamtrackState } from './starterData';
import { MEDIA_TYPE_META } from './config';

export const YAMTRACK_STORAGE_KEY = 'yamtrack.nimi.library.v1';

function isValidMediaType(value: unknown): value is MediaType {
  return typeof value === 'string' && (MEDIA_TYPES as readonly string[]).includes(value);
}

function isValidStatus(value: unknown): value is MediaStatus {
  return typeof value === 'string' && (MEDIA_STATUSES as readonly string[]).includes(value);
}

function isValidPosterTheme(value: unknown): value is PosterTheme {
  return typeof value === 'string' && (POSTER_THEMES as readonly string[]).includes(value);
}

function sanitizeEntry(raw: unknown): MediaEntry | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : '';
  const title = typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim() : '';
  if (!id || !title) return null;

  const mediaType: MediaType = isValidMediaType(obj.mediaType) ? obj.mediaType : 'movie';
  const status: MediaStatus = isValidStatus(obj.status) ? obj.status : 'planned';

  let score: number | null = null;
  if (typeof obj.score === 'number' && Number.isFinite(obj.score)) {
    const clamped = Math.round(obj.score * 10) / 10;
    if (clamped >= 1 && clamped <= 10) {
      score = clamped;
    }
  }

  const progress =
    typeof obj.progress === 'number' && Number.isFinite(obj.progress) && obj.progress >= 0
      ? Math.round(obj.progress * 10) / 10
      : 0;

  const totalProgress =
    typeof obj.totalProgress === 'number' && Number.isFinite(obj.totalProgress) && obj.totalProgress > 0
      ? Math.round(obj.totalProgress * 10) / 10
      : null;

  const genres = Array.isArray(obj.genres)
    ? obj.genres
        .filter((g): g is string => typeof g === 'string' && g.trim().length > 0)
        .map((g) => g.trim())
        .slice(0, 8)
    : [];

  const year =
    typeof obj.year === 'number' && Number.isInteger(obj.year) && obj.year >= 1880 && obj.year <= 2100
      ? obj.year
      : null;

  const now = new Date().toISOString();
  return {
    id,
    title,
    mediaType,
    status,
    score,
    progress,
    totalProgress,
    genres,
    year,
    creator: typeof obj.creator === 'string' ? obj.creator.trim() : '',
    startDate: typeof obj.startDate === 'string' ? obj.startDate.trim() : '',
    endDate: typeof obj.endDate === 'string' ? obj.endDate.trim() : '',
    repeats:
      typeof obj.repeats === 'number' && Number.isFinite(obj.repeats) && obj.repeats >= 0
        ? Math.trunc(obj.repeats)
        : 0,
    notes: typeof obj.notes === 'string' ? obj.notes : '',
    posterTheme: isValidPosterTheme(obj.posterTheme)
      ? obj.posterTheme
      : MEDIA_TYPE_META[mediaType].defaultPosterTheme,
    createdAt: typeof obj.createdAt === 'string' && obj.createdAt ? obj.createdAt : now,
    updatedAt: typeof obj.updatedAt === 'string' && obj.updatedAt ? obj.updatedAt : now,
  };
}

function sanitizeList(raw: unknown, validEntryIds: Set<string>): CustomList | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : '';
  const name = typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim() : '';
  if (!id || !name) return null;

  const entryIds = Array.isArray(obj.entryIds)
    ? Array.from(
        new Set(
          obj.entryIds.filter((entryId): entryId is string => typeof entryId === 'string' && validEntryIds.has(entryId)),
        ),
      )
    : [];

  const now = new Date().toISOString();
  return {
    id,
    name,
    description: typeof obj.description === 'string' ? obj.description.trim() : '',
    entryIds,
    createdAt: typeof obj.createdAt === 'string' && obj.createdAt ? obj.createdAt : now,
    updatedAt: typeof obj.updatedAt === 'string' && obj.updatedAt ? obj.updatedAt : now,
  };
}

export function parseYamtrackState(raw: unknown): YamtrackState | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.entries)) return null;

  const entries = obj.entries
    .map((item) => sanitizeEntry(item))
    .filter((item): item is MediaEntry => item !== null);
  const entryIdSet = new Set(entries.map((e) => e.id));

  const lists = Array.isArray(obj.lists)
    ? obj.lists
        .map((item) => sanitizeList(item, entryIdSet))
        .filter((item): item is CustomList => item !== null)
    : [];

  return {
    version: 1,
    entries,
    lists,
  };
}

export function loadYamtrackState(): YamtrackState {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createInitialYamtrackState();
  }
  try {
    const raw = window.localStorage.getItem(YAMTRACK_STORAGE_KEY);
    if (!raw) {
      const initial = createInitialYamtrackState();
      saveYamtrackState(initial);
      return initial;
    }
    const parsed = parseYamtrackState(JSON.parse(raw));
    if (!parsed) {
      return createInitialYamtrackState();
    }
    return parsed;
  } catch {
    return createInitialYamtrackState();
  }
}

export function saveYamtrackState(state: YamtrackState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(YAMTRACK_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors cleanly.
  }
}

export function exportYamtrackStateJson(state: YamtrackState): string {
  return JSON.stringify(state, null, 2);
}

export function importYamtrackStateJson(jsonText: string): YamtrackState {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('Invalid JSON file. Choose a valid Yamtrack backup JSON.');
  }
  const validated = parseYamtrackState(parsed);
  if (!validated) {
    throw new Error('Backup JSON is missing a valid Yamtrack entries array.');
  }
  return validated;
}
