import type { NimiElectronAppBusinessServices } from '@nimiplatform/kit/shell/electron/main';
import type { NimiIntegrationProviderCall } from '@nimiplatform/sdk/app';
import {
  encodeYamtrackProxyBaseUrl,
  handleYamtrackProxyRequest,
  INTERNAL_YAMTRACK_COMPANION_ORIGIN,
  YAMTRACK_CONNECTION_ID_HEADER,
  type YamtrackConnectionStore,
  type YamtrackServerOriginAllowlist,
} from './yamtrack-proxy.js';

export const YAMTRACK_MEDIA_INTEGRATION_ID = 'io.github.nimiplatform.yamtrack.media.v1';
export const YAMTRACK_MEDIA_DISPLAY_NAME = 'Yamtrack · Connected Media Server';
export const YAMTRACK_LIST_LIBRARY_OP = 'media.list_library';

const VALID_MEDIA_TYPES = new Set([
  'movie',
  'tv',
  'anime',
  'manga',
  'book',
  'game',
  'comic',
  'boardgame',
]);

const STATUS_NAME_TO_CODE: Record<string, number> = {
  planning: 0,
  planned: 0,
  in_progress: 1,
  paused: 2,
  completed: 3,
  dropped: 4,
};

export type YamtrackMediaIntegrationClient = Pick<
  NimiElectronAppBusinessServices['integration'],
  'registerProvider' | 'pollProvider' | 'completeProvider' | 'unregisterProvider'
>;

export const YAMTRACK_MEDIA_OPERATIONS = [
  {
    name: YAMTRACK_LIST_LIBRARY_OP,
    displayName: 'List tracked Yamtrack media',
    description:
      'Reads live tracked movies, TV shows, anime, manga, books, games, comics, and boardgames from your connected self-hosted Yamtrack server via GET /api/v1/media/.',
    effect: 'read' as const,
    supportsCancel: false,
    retryPolicy: 'none' as const,
    inputSchemaJson: JSON.stringify({
      type: 'object',
      additionalProperties: false,
      properties: {
        mediaType: {
          type: 'string',
          enum: [...VALID_MEDIA_TYPES],
        },
        status: {
          type: 'string',
          enum: ['planning', 'planned', 'in_progress', 'paused', 'completed', 'dropped'],
        },
        search: { type: 'string', maxLength: 160 },
        limit: { type: 'integer', minimum: 1, maximum: 100 },
        offset: { type: 'integer', minimum: 0 },
      },
    }),
    outputSchemaJson: JSON.stringify({ type: 'object' }),
  },
] as const;

export class YamtrackMediaCompanion {
  private readonly integration: YamtrackMediaIntegrationClient;
  private readonly connectionStore: YamtrackConnectionStore;
  private readonly allowlist: YamtrackServerOriginAllowlist;
  private readonly fetchImpl?: typeof fetch;
  private readonly abortController = new AbortController();

  constructor(
    integration: YamtrackMediaIntegrationClient,
    connectionStore: YamtrackConnectionStore,
    allowlist: YamtrackServerOriginAllowlist,
    fetchImpl?: typeof fetch,
  ) {
    this.integration = integration;
    this.connectionStore = connectionStore;
    this.allowlist = allowlist;
    this.fetchImpl = fetchImpl;
  }

  stop(): void {
    this.abortController.abort();
  }

  async serve(): Promise<void> {
    const signal = this.abortController.signal;
    const target = await this.integration.registerProvider({
      integrationId: YAMTRACK_MEDIA_INTEGRATION_ID,
      displayName: YAMTRACK_MEDIA_DISPLAY_NAME,
      skill:
        'Read live tracked movies, TV shows, anime, manga, books, and games from the connected self-hosted Yamtrack server.',
      operations: [...YAMTRACK_MEDIA_OPERATIONS],
    });

    try {
      while (!signal.aborted) {
        let batch;
        try {
          batch = await this.integration.pollProvider({ waitMs: 25_000 });
        } catch {
          if (signal.aborted) break;
          await new Promise((resolve) => setTimeout(resolve, 1500));
          continue;
        }

        for (const call of batch.calls) {
          if (signal.aborted) return;
          const outcome = await this.executeCall(call, target.targetRef);
          if (!signal.aborted) {
            await this.integration
              .completeProvider({
                callId: call.callId,
                resultJson: outcome.resultJson,
                errorCode: outcome.errorCode,
              })
              .catch(() => undefined);
          }
        }
      }
    } finally {
      await this.integration
        .unregisterProvider({ targetRef: target.targetRef })
        .catch(() => undefined);
    }
  }

  async executeCall(
    call: Pick<NimiIntegrationProviderCall, 'targetRef' | 'operation' | 'inputJson'>,
    expectedTargetRef: string,
  ): Promise<{ readonly resultJson: string; readonly errorCode: string }> {
    try {
      if (call.targetRef !== expectedTargetRef) {
        return { resultJson: '', errorCode: 'YAMTRACK_TARGET_MISMATCH' };
      }
      if (call.operation !== YAMTRACK_LIST_LIBRARY_OP) {
        return { resultJson: '', errorCode: 'YAMTRACK_UNSUPPORTED_OPERATION' };
      }

      const active = this.connectionStore.get();
      if (!active) {
        return { resultJson: '', errorCode: 'YAMTRACK_NOT_CONNECTED' };
      }

      const raw = call.inputJson.trim();
      const input = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
      if (!input || typeof input !== 'object' || Array.isArray(input)) {
        return { resultJson: '', errorCode: 'YAMTRACK_INVALID_INPUT' };
      }

      const query = new URLSearchParams();
      if (typeof input.mediaType === 'string' && VALID_MEDIA_TYPES.has(input.mediaType)) {
        query.set('media_type', input.mediaType);
      }
      if (typeof input.status === 'string' && input.status in STATUS_NAME_TO_CODE) {
        query.set('status', String(STATUS_NAME_TO_CODE[input.status]));
      }
      if (typeof input.search === 'string' && input.search.trim()) {
        query.set('search', input.search.trim().slice(0, 160));
      }
      const limit =
        typeof input.limit === 'number' && Number.isFinite(input.limit)
          ? Math.max(1, Math.min(100, Math.trunc(input.limit)))
          : 25;
      const offset =
        typeof input.offset === 'number' && Number.isFinite(input.offset)
          ? Math.max(0, Math.trunc(input.offset))
          : 0;
      query.set('limit', String(limit));
      query.set('offset', String(offset));

      const proxyBase = encodeYamtrackProxyBaseUrl(
        active.serverUrl,
        INTERNAL_YAMTRACK_COMPANION_ORIGIN,
      );
      const response = await handleYamtrackProxyRequest(
        new Request(`${proxyBase}/api/v1/media/?${query.toString()}`, {
          method: 'GET',
          headers: {
            accept: 'application/json',
            origin: INTERNAL_YAMTRACK_COMPANION_ORIGIN,
            [YAMTRACK_CONNECTION_ID_HEADER]: active.connectionId,
          },
        }),
        {
          allowlist: this.allowlist,
          fetchImpl: this.fetchImpl,
          getActiveAuthHeaders: (origin) => this.connectionStore.getAuthHeadersForOrigin(origin),
          getActiveConnectionId: () => this.connectionStore.getActiveConnectionId(),
          getActiveServerBasePath: (origin) =>
            this.connectionStore.getBasePathnameForOrigin(origin),
          rendererOrigin: INTERNAL_YAMTRACK_COMPANION_ORIGIN,
          signal: this.abortController.signal,
          timeoutMs: 15_000,
        },
      );

      if (!response.ok) {
        return { resultJson: '', errorCode: `YAMTRACK_HTTP_${response.status}` };
      }

      const payload = await response.json();
      return { resultJson: JSON.stringify(payload), errorCode: '' };
    } catch {
      return { resultJson: '', errorCode: 'YAMTRACK_OPERATION_FAILED' };
    }
  }
}
