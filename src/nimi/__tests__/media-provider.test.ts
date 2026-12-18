import { describe, expect, it, vi } from 'vitest';
import type { NimiAppIntegrationProvider } from '@nimiplatform/sdk/app';
import { createInitialYamtrackState } from '../../yamtrack/starterData';
import {
  attachYamtrackMediaProvider,
  dispatchYamtrackMediaOperation,
  selectYamtrackLibraryItems,
  serveYamtrackMediaScope,
  YAMTRACK_LIST_LIBRARY_OP,
  YAMTRACK_MEDIA_DISPLAY_NAME,
  YAMTRACK_MEDIA_INTEGRATION_ID,
  YAMTRACK_MEDIA_OPERATIONS,
} from '../media-provider';

describe('Yamtrack cross-app media integration provider (yamtrack.media.v1)', () => {
  it('declares read-only media.list_library operation with retryPolicy none and supportsCancel false', () => {
    expect(YAMTRACK_MEDIA_INTEGRATION_ID).toBe('io.github.nimiplatform.yamtrack.media.v1');
    expect(YAMTRACK_MEDIA_DISPLAY_NAME).toBe('Yamtrack · Media & Taste Library');
    expect(YAMTRACK_MEDIA_OPERATIONS).toHaveLength(1);
    expect(YAMTRACK_MEDIA_OPERATIONS[0]).toMatchObject({
      name: 'media.list_library',
      effect: 'read',
      retryPolicy: 'none',
      supportsCancel: false,
    });
  });

  it('filters tracked titles by mediaType, status, and minScore with ratings and progress', () => {
    const state = createInitialYamtrackState();
    const out = selectYamtrackLibraryItems(state, {
      mediaType: 'anime',
      status: 'completed',
    });

    expect(out.totalMatched).toBe(1);
    expect(out.items[0]).toMatchObject({
      title: "Frieren: Beyond Journey's End",
      mediaType: 'anime',
      status: 'completed',
      score: 10,
      progress: 28,
      totalProgress: 28,
      progressLabel: 'E28 / 28',
    });

    const highRated = selectYamtrackLibraryItems(state, { minScore: 10, limit: 2 });
    expect(highRated.totalMatched).toBe(3);
    expect(highRated.items).toHaveLength(2);
    expect(highRated.items.every((item) => item.score === 10)).toBe(true);
  });

  it('validates unsupported operations and invalid enum filters cleanly', () => {
    const state = createInitialYamtrackState();
    expect(() => dispatchYamtrackMediaOperation(() => state, 'media.delete_all', '{}')).toThrow(
      'YAMTRACK_UNSUPPORTED_OPERATION',
    );
    expect(() =>
      dispatchYamtrackMediaOperation(() => state, YAMTRACK_LIST_LIBRARY_OP, '{"mediaType":"podcast"}'),
    ).toThrow('YAMTRACK_INVALID_INPUT');
    expect(() =>
      dispatchYamtrackMediaOperation(() => state, YAMTRACK_LIST_LIBRARY_OP, '{"status":"archived"}'),
    ).toThrow('YAMTRACK_INVALID_INPUT');
  });

  it('registers provider, serves media.list_library calls, and unregisters cleanly on abort', async () => {
    const controller = new AbortController();
    const state = createInitialYamtrackState();
    let polls = 0;

    const provider: NimiAppIntegrationProvider = {
      registerProvider: vi.fn(async (input) => {
        expect(input.integrationId).toBe(YAMTRACK_MEDIA_INTEGRATION_ID);
        expect(input.displayName).toBe(YAMTRACK_MEDIA_DISPLAY_NAME);
        expect(input.operations[0]?.retryPolicy).toBe('none');
        expect(input.operations[0]?.supportsCancel).toBe(false);
        return {
          targetRef: 'iap_yamtrack_test',
          integrationId: input.integrationId,
          displayName: input.displayName,
          kind: 'app',
          accountLabel: '',
          available: true,
          operations: [...input.operations],
          permittedOperations: [],
          skill: input.skill,
        };
      }),
      pollProvider: vi.fn(async () => {
        polls += 1;
        if (polls === 1) {
          return {
            calls: [
              {
                callId: 'call-yt-1',
                targetRef: 'iap_yamtrack_test',
                operation: YAMTRACK_LIST_LIBRARY_OP,
                inputJson: JSON.stringify({ mediaType: 'game', status: 'in_progress' }),
                consumerDisplayName: 'Test Consumer',
                consumerRef: 'consumer_test',
                inputAssets: [],
              },
            ],
            canceledCallIds: [],
          };
        }
        controller.abort();
        return { calls: [], canceledCallIds: [] };
      }),
      completeProvider: vi.fn(async () => ({}) as never),
      unregisterProvider: vi.fn(async () => ({}) as never),
    };

    await serveYamtrackMediaScope(provider, () => state, controller.signal);

    expect(provider.registerProvider).toHaveBeenCalledTimes(1);
    expect(provider.completeProvider).toHaveBeenCalledTimes(1);
    const completed = vi.mocked(provider.completeProvider).mock.calls[0]?.[0];
    expect(completed?.errorCode).toBe('');
    const payload = JSON.parse(completed?.resultJson ?? '{}') as {
      totalMatched: number;
      items: Array<{ title: string; progress: number; score: number }>;
    };
    expect(payload.totalMatched).toBe(1);
    expect(payload.items[0]).toMatchObject({
      title: 'Hades II',
      progress: 34,
      score: 9,
    });
    expect(provider.unregisterProvider).toHaveBeenCalledWith({ targetRef: 'iap_yamtrack_test' });
  });

  it('passively attaches to <nimi-shell> scope changes and unregisters on revocation', async () => {
    const fakeShell = document.createElement('nimi-shell') as HTMLElement & { scope: unknown };
    fakeShell.scope = null;
    document.body.appendChild(fakeShell);

    const registerSpy = vi.fn(async (input) => ({
      targetRef: 'iap_passive_1',
      integrationId: input.integrationId,
      displayName: input.displayName,
      kind: 'app' as const,
      accountLabel: '',
      available: true,
      operations: [...input.operations],
      permittedOperations: [],
      skill: input.skill,
    }));
    const unregisterSpy = vi.fn(async () => ({}));
    const pollControl: { release: (() => void) | null } = { release: null };
    const pollSpy = vi.fn(
      () =>
        new Promise<{ calls: []; canceledCallIds: [] }>((resolve) => {
          pollControl.release = () => resolve({ calls: [], canceledCallIds: [] });
        }),
    );

    const detach = attachYamtrackMediaProvider({
      shell: fakeShell as never,
      readState: createInitialYamtrackState,
    });

    const scopeController = new AbortController();
    const mockScope = {
      signal: scopeController.signal,
      client: {
        integration: {
          registerProvider: registerSpy,
          pollProvider: pollSpy,
          completeProvider: vi.fn(async () => ({})),
          unregisterProvider: unregisterSpy,
        },
      },
    };

    fakeShell.dispatchEvent(
      new CustomEvent('nimi:scope-change', { detail: { scope: mockScope, reason: 'connected' } }),
    );

    await vi.waitFor(() => {
      expect(registerSpy).toHaveBeenCalledTimes(1);
    });

    fakeShell.dispatchEvent(new CustomEvent('nimi:revoked'));
    pollControl.release?.();

    await vi.waitFor(() => {
      expect(unregisterSpy).toHaveBeenCalledWith({ targetRef: 'iap_passive_1' });
    });

    detach();
    fakeShell.remove();
  });
});
