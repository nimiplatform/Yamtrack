import {
  getNimiShell,
  waitForNimiShell,
  type NimiAppScope,
  type NimiShellElement,
} from '@nimiplatform/app-shell';
import type {
  NimiAppIntegrationProvider,
  NimiIntegrationProviderOperation,
} from '@nimiplatform/sdk/app';
import { MEDIA_TYPE_META } from '../yamtrack/config';
import { formatProgressLabel } from '../yamtrack/library';
import { loadYamtrackState } from '../yamtrack/storage';
import {
  MEDIA_STATUSES,
  MEDIA_TYPES,
  type MediaStatus,
  type MediaType,
  type YamtrackState,
} from '../yamtrack/types';

export const YAMTRACK_MEDIA_INTEGRATION_ID = 'io.github.nimiplatform.yamtrack.media.v1';
export const YAMTRACK_MEDIA_DISPLAY_NAME = 'Yamtrack · Media & Taste Library';
export const YAMTRACK_LIST_LIBRARY_OP = 'media.list_library';

export interface YamtrackExportedMediaItem {
  readonly id: string;
  readonly title: string;
  readonly mediaType: MediaType;
  readonly status: MediaStatus;
  readonly score: number | null;
  readonly progress: number;
  readonly totalProgress: number | null;
  readonly progressUnit: string;
  readonly progressLabel: string;
  readonly genres: readonly string[];
  readonly year: number | null;
  readonly creator: string;
  readonly notes: string;
  readonly updatedAt: string;
}

export interface ListLibraryInput {
  readonly mediaType?: MediaType;
  readonly status?: MediaStatus;
  readonly minScore?: number;
  readonly limit?: number;
}

export interface ListLibraryOutput {
  readonly totalMatched: number;
  readonly items: readonly YamtrackExportedMediaItem[];
}

const LIST_LIBRARY_INPUT_SCHEMA = JSON.stringify({
  type: 'object',
  additionalProperties: false,
  properties: {
    mediaType: { type: 'string', enum: [...MEDIA_TYPES] },
    status: { type: 'string', enum: [...MEDIA_STATUSES] },
    minScore: { type: 'number', minimum: 1, maximum: 10 },
    limit: { type: 'integer', minimum: 1, maximum: 200 },
  },
});

const LIST_LIBRARY_OUTPUT_SCHEMA = JSON.stringify({
  type: 'object',
  additionalProperties: false,
  properties: {
    totalMatched: { type: 'integer' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          title: { type: 'string' },
          mediaType: { type: 'string', enum: [...MEDIA_TYPES] },
          status: { type: 'string', enum: [...MEDIA_STATUSES] },
          score: { type: ['number', 'null'] },
          progress: { type: 'number' },
          totalProgress: { type: ['number', 'null'] },
          progressUnit: { type: 'string' },
          progressLabel: { type: 'string' },
          genres: { type: 'array', items: { type: 'string' } },
          year: { type: ['integer', 'null'] },
          creator: { type: 'string' },
          notes: { type: 'string' },
          updatedAt: { type: 'string' },
        },
        required: [
          'id',
          'title',
          'mediaType',
          'status',
          'score',
          'progress',
          'totalProgress',
          'progressUnit',
          'progressLabel',
          'genres',
          'year',
          'creator',
          'notes',
          'updatedAt',
        ],
      },
    },
  },
  required: ['totalMatched', 'items'],
});

export const YAMTRACK_MEDIA_OPERATIONS: readonly NimiIntegrationProviderOperation[] = Object.freeze([
  {
    name: YAMTRACK_LIST_LIBRARY_OP,
    displayName: 'List tracked media library',
    description:
      'Read tracked movies, TV shows, anime, manga, books, and games from Yamtrack filtered by mediaType or status, including 1–10 ratings and progress.',
    inputSchemaJson: LIST_LIBRARY_INPUT_SCHEMA,
    outputSchemaJson: LIST_LIBRARY_OUTPUT_SCHEMA,
    effect: 'read',
    supportsCancel: false,
    retryPolicy: 'none',
  },
]);

export function selectYamtrackLibraryItems(
  state: YamtrackState,
  input: ListLibraryInput = {},
): ListLibraryOutput {
  const rawLimit =
    typeof input.limit === 'number' && Number.isFinite(input.limit)
      ? Math.trunc(input.limit)
      : 50;
  const limit = Math.max(1, Math.min(200, rawLimit));

  const matched = state.entries
    .filter((entry) => {
      if (input.mediaType && entry.mediaType !== input.mediaType) return false;
      if (input.status && entry.status !== input.status) return false;
      if (
        typeof input.minScore === 'number' &&
        Number.isFinite(input.minScore) &&
        (entry.score === null || entry.score < input.minScore)
      ) {
        return false;
      }
      return true;
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const items: YamtrackExportedMediaItem[] = matched.slice(0, limit).map((entry) => ({
    id: entry.id,
    title: entry.title,
    mediaType: entry.mediaType,
    status: entry.status,
    score: entry.score,
    progress: entry.progress,
    totalProgress: entry.totalProgress,
    progressUnit: MEDIA_TYPE_META[entry.mediaType].unitPlural.toLowerCase(),
    progressLabel: formatProgressLabel(entry),
    genres: [...entry.genres],
    year: entry.year,
    creator: entry.creator,
    notes: entry.notes,
    updatedAt: entry.updatedAt,
  }));

  return {
    totalMatched: matched.length,
    items,
  };
}

export function dispatchYamtrackMediaOperation(
  readState: () => YamtrackState,
  operation: string,
  inputJson: string,
): unknown {
  if (operation !== YAMTRACK_LIST_LIBRARY_OP) {
    throw new Error('YAMTRACK_UNSUPPORTED_OPERATION');
  }
  const parsed = inputJson ? (JSON.parse(inputJson) as unknown) : {};
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('YAMTRACK_INVALID_INPUT');
  }
  const obj = parsed as Record<string, unknown>;

  let mediaType: MediaType | undefined;
  if (obj.mediaType !== undefined) {
    if (typeof obj.mediaType !== 'string' || !(MEDIA_TYPES as readonly string[]).includes(obj.mediaType)) {
      throw new Error('YAMTRACK_INVALID_INPUT');
    }
    mediaType = obj.mediaType as MediaType;
  }

  let status: MediaStatus | undefined;
  if (obj.status !== undefined) {
    if (typeof obj.status !== 'string' || !(MEDIA_STATUSES as readonly string[]).includes(obj.status)) {
      throw new Error('YAMTRACK_INVALID_INPUT');
    }
    status = obj.status as MediaStatus;
  }

  const minScore = typeof obj.minScore === 'number' ? obj.minScore : undefined;
  const limit = typeof obj.limit === 'number' ? obj.limit : undefined;

  return selectYamtrackLibraryItems(readState(), {
    mediaType,
    status,
    minScore,
    limit,
  });
}

export async function serveYamtrackMediaScope(
  provider: NimiAppIntegrationProvider,
  readState: () => YamtrackState,
  signal: AbortSignal,
): Promise<void> {
  const target = await provider.registerProvider({
    integrationId: YAMTRACK_MEDIA_INTEGRATION_ID,
    displayName: YAMTRACK_MEDIA_DISPLAY_NAME,
    skill: 'Read tracked movies, TV shows, anime, manga, books, and games with ratings and progress from Yamtrack.',
    operations: [...YAMTRACK_MEDIA_OPERATIONS],
  });

  try {
    while (!signal.aborted) {
      let batch;
      try {
        batch = await provider.pollProvider({ waitMs: 25000 });
      } catch {
        if (signal.aborted) break;
        await new Promise((resolve) => setTimeout(resolve, 1500));
        continue;
      }
      for (const call of batch.calls) {
        if (signal.aborted) return;
        let resultJson = '';
        let errorCode = '';
        try {
          if (call.targetRef !== target.targetRef) {
            throw new Error('YAMTRACK_TARGET_MISMATCH');
          }
          const payload = dispatchYamtrackMediaOperation(readState, call.operation, call.inputJson);
          resultJson = JSON.stringify(payload);
        } catch (cause) {
          resultJson = '';
          errorCode =
            cause instanceof Error && /^YAMTRACK_[A-Z_]+$/.test(cause.message)
              ? cause.message
              : 'YAMTRACK_OPERATION_FAILED';
        }
        if (!signal.aborted) {
          await provider
            .completeProvider({
              callId: call.callId,
              resultJson,
              errorCode,
            })
            .catch(() => undefined);
        }
      }
    }
  } finally {
    await provider.unregisterProvider({ targetRef: target.targetRef }).catch(() => undefined);
  }
}

/**
 * Passively attaches to `<nimi-shell>` and registers Yamtrack as a local
 * `integration.provide` provider whenever the Runtime scope is connected.
 * Never opens Nimi Center or interrupts guest browsing.
 */
export function attachYamtrackMediaProvider(
  options: {
    readonly shell?: NimiShellElement | null;
    readonly readState?: () => YamtrackState;
  } = {},
): () => void {
  const readState = options.readState ?? loadYamtrackState;
  let disposed = false;
  let activeController: AbortController | null = null;
  let activeScopeRef: NimiAppScope | null = null;
  let boundShell: NimiShellElement | null = null;

  const stopCurrent = (): void => {
    activeController?.abort();
    activeController = null;
    activeScopeRef = null;
  };

  const startForScope = (scope: NimiAppScope | null | undefined): void => {
    if (disposed) return;
    if (!scope || scope.signal.aborted) {
      stopCurrent();
      return;
    }
    if (activeScopeRef === scope) return;
    stopCurrent();

    const candidate = (scope.client as { integration?: Partial<NimiAppIntegrationProvider> }).integration;
    if (
      !candidate ||
      typeof candidate.registerProvider !== 'function' ||
      typeof candidate.pollProvider !== 'function' ||
      typeof candidate.completeProvider !== 'function' ||
      typeof candidate.unregisterProvider !== 'function'
    ) {
      return;
    }
    const provider = candidate as NimiAppIntegrationProvider;

    const controller = new AbortController();
    activeController = controller;
    activeScopeRef = scope;

    const onScopeAbort = () => controller.abort();
    scope.signal.addEventListener('abort', onScopeAbort, { once: true });

    void serveYamtrackMediaScope(provider, readState, controller.signal)
      .catch(() => {
        // Provider unavailable or integration.provide not active on this session.
      })
      .finally(() => {
        scope.signal.removeEventListener('abort', onScopeAbort);
        if (activeController === controller) {
          activeController = null;
          activeScopeRef = null;
        }
      });
  };

  const onScopeChange = (event: Event): void => {
    const detail = (event as CustomEvent<{ scope?: NimiAppScope | null }>).detail;
    startForScope(detail?.scope ?? null);
  };

  const onRevoked = (): void => {
    stopCurrent();
  };

  const bind = (shell: NimiShellElement): void => {
    if (disposed || boundShell === shell) return;
    boundShell = shell;
    shell.addEventListener('nimi:scope-change', onScopeChange);
    shell.addEventListener('nimi:revoked', onRevoked);
    startForScope(shell.scope);
  };

  const immediate = options.shell ?? getNimiShell();
  if (immediate) {
    bind(immediate);
  } else if (typeof document !== 'undefined') {
    void waitForNimiShell({ timeoutMs: 15_000 })
      .then((shell) => bind(shell))
      .catch(() => undefined);
  }

  return () => {
    disposed = true;
    stopCurrent();
    if (boundShell) {
      boundShell.removeEventListener('nimi:scope-change', onScopeChange);
      boundShell.removeEventListener('nimi:revoked', onRevoked);
      boundShell = null;
    }
  };
}
