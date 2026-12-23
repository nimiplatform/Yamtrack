import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '@/App';
import type {
  YamtrackConnectionInfo,
  YamtrackHostBridge,
  YamtrackMedia,
} from '@/core/yamtrack-types';
import { runCuratorStream } from '@/nimi/curator';
import {
  attachPassiveNimiLifecycle,
  getNimiAccountEpoch,
  resetNimiAccountEpochForTests,
  type NimiAppSessionSnapshot,
  type NimiShellElement,
} from '@/nimi/runtime';

const LIVE_CONN: YamtrackConnectionInfo = {
  serverUrl: 'http://127.0.0.1:8000',
  serverOrigin: 'http://127.0.0.1:8000',
  serverLabel: '127.0.0.1:8000',
  serverVersion: '0.26.3',
  timezone: 'UTC',
  language: 'en-us',
  authScheme: 'api-key',
  connectedAt: '2026-12-23T00:00:00.000Z',
  connectionId: 'conn-ymt-live',
  sessionOnly: false,
  proxyBaseUrl: 'https://yamtrack.invalid/_yamtrack_proxy/http/127.0.0.1:8000',
};

const LIVE_MEDIA: YamtrackMedia = {
  id: 1,
  consumption_id: 10,
  item: {
    media_id: '52991',
    source: 'mal',
    media_type: 'anime',
    title: 'Sousou no Frieren',
    image: 'https://image.tmdb.org/t/p/w500/frieren.jpg',
  },
  item_id: 'anime/mal/52991',
  parent_id: null,
  tracked: true,
  created_at: '2026-12-01T00:00:00Z',
  score: 9,
  status: 1,
  progress: 7,
  progressed_at: '2026-12-20T00:00:00Z',
  start_date: '2026-12-01T00:00:00Z',
  end_date: null,
  notes: 'Episode 7 complete',
  lists: [],
};

afterEach(() => {
  cleanup();
  delete window.yamtrackNimiHost;
  resetNimiAccountEpochForTests();
  vi.restoreAllMocks();
});

describe('Yamtrack Companion UI & live write-back', () => {
  it('starts honestly disconnected with zero seeded placeholder entries when unconfigured', async () => {
    const host: YamtrackHostBridge = {
      getConnection: vi.fn(async () => null),
      getReconnectHint: vi.fn(async () => null),
      testConnection: vi.fn(),
      connect: vi.fn(),
      disconnect: vi.fn(async () => ({ ok: true })),
      openExternal: vi.fn(async () => ({ ok: true })),
    };
    window.yamtrackNimiHost = host;

    render(<App />);
    expect(await screen.findByText('Connect to Yamtrack Server')).toBeInTheDocument();
    expect(screen.getByText(/No placeholder or fake catalog entries are seeded/u)).toBeInTheDocument();
  });

  it('loads real server media and writes back +1 progress via PATCH /api/v1/media/...', async () => {
    const host: YamtrackHostBridge = {
      getConnection: vi.fn(async () => LIVE_CONN),
      getReconnectHint: vi.fn(async () => null),
      testConnection: vi.fn(),
      connect: vi.fn(),
      disconnect: vi.fn(async () => ({ ok: true })),
      openExternal: vi.fn(async () => ({ ok: true })),
    };
    window.yamtrackNimiHost = host;

    let patchedProgress: number | null = null;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes('/api/v1/media/?')) {
        return Response.json({
          pagination: { total: 1, limit: 30, offset: 0, next: null, previous: null },
          results: [
            patchedProgress !== null ? { ...LIVE_MEDIA, progress: patchedProgress } : LIVE_MEDIA,
          ],
        });
      }
      if (url.endsWith('/api/v1/media/anime/mal/52991/') && init?.method === 'PATCH') {
        const body = JSON.parse(String(init.body)) as { progress?: number };
        patchedProgress = body.progress ?? null;
        return Response.json({ ...LIVE_MEDIA, progress: patchedProgress });
      }
      if (url.includes('/api/v1/lists/')) {
        return Response.json({
          pagination: { total: 0, limit: 50, offset: 0, next: null, previous: null },
          results: [],
        });
      }
      if (url.includes('/api/v1/statistics/')) {
        return Response.json({
          media_count: { anime: 1 },
          media_type_distribution: {},
          score_distribution: {},
          status_distribution: {},
          top_rated: [LIVE_MEDIA],
        });
      }
      if (url.includes('/api/v1/calendar/')) {
        return Response.json({
          pagination: { total: 0, limit: 15, offset: 0, next: null, previous: null },
          results: [],
        });
      }
      return new Response('not found', { status: 404 });
    });

    render(<App />);
    expect(await screen.findByText('Sousou no Frieren')).toBeInTheDocument();
    expect(screen.getByText('Progress: 7')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '+1 Progress' }));
    await waitFor(() => expect(patchedProgress).toBe(8));
    expect(await screen.findByText('Progress: 8')).toBeInTheDocument();
  });
});

describe('Yamtrack App Shell 0.28.0 lifecycle hard-cut', () => {
  function makeMockShell(initial: NimiAppSessionSnapshot) {
    const target = new EventTarget();
    let snap = initial;
    return Object.assign(target, {
      get snapshot() {
        return snap;
      },
      emitState(next: NimiAppSessionSnapshot) {
        snap = next;
        target.dispatchEvent(new CustomEvent('nimi:state-change', { detail: { snapshot: next } }));
      },
    }) as unknown as NimiShellElement & { emitState: (s: NimiAppSessionSnapshot) => void };
  }

  function snapshot(overrides: Partial<NimiAppSessionSnapshot> = {}): NimiAppSessionSnapshot {
    return {
      identity: {
        status: 'signed-in',
        user: null,
        viewKey: 'view-1',
        signal: new AbortController().signal,
      },
      runtime: { status: 'disconnected' },
      busy: 'none',
      issue: null,
      pendingRevocation: false,
      revoked: false,
      view: { viewKey: 'view-1', scope: null },
      webView: { viewKey: 'view-1', scope: null },
      ...overrides,
    };
  }

  it('distinguishes view===null checking and same-view transient disconnect from revocation/account switch', () => {
    const cleared = vi.fn();
    const transient = vi.fn();
    const shell = makeMockShell(
      snapshot({ identity: { status: 'checking' }, view: null, webView: null }),
    );
    const detach = attachPassiveNimiLifecycle({
      shell,
      onAccountSessionCleared: cleared,
      onTransientDisconnect: transient,
    });

    expect(cleared).not.toHaveBeenCalled();
    expect(getNimiAccountEpoch()).toBe(0);

    // Same-view transient disconnect preserves epoch & drafts
    shell.emitState(snapshot({ view: { viewKey: 'view-1', scope: null }, runtime: { status: 'recovering' } }));
    expect(cleared).not.toHaveBeenCalled();
    expect(transient).toHaveBeenCalled();

    // Account switch bumps epoch and clears
    shell.emitState(
      snapshot({
        identity: {
          status: 'signed-in',
          user: null,
          viewKey: 'view-2',
          signal: new AbortController().signal,
        },
        view: { viewKey: 'view-2', scope: null },
      }),
    );
    expect(cleared).toHaveBeenCalledTimes(1);
    expect(getNimiAccountEpoch()).toBe(1);

    // Revocation bumps epoch and clears
    shell.emitState(snapshot({ revoked: true, view: null, webView: null }));
    expect(cleared).toHaveBeenCalledTimes(2);
    expect(getNimiAccountEpoch()).toBe(2);

    detach();
  });

  it('drops stale AI Curator completion when account switches mid-stream', async () => {
    const shell = makeMockShell(snapshot());
    const detach = attachPassiveNimiLifecycle({ shell });

    const outcome = await runCuratorStream({
      mode: 'taste-picks',
      prompt: 'Suggest anime',
      context: { serverLabel: '127.0.0.1:8000', entries: [LIVE_MEDIA] },
      requireRuntimeFn: async () => ({
        ok: true,
        scope: {
          viewKey: 'view-1',
          signal: new AbortController().signal,
          features: {} as never,
          client: {
            ai: {
              text: {
                streamTurn: async () => {
                  const cancel = vi.fn(async () => undefined);
                  async function* gen() {
                    yield { type: 'delta', text: 'partial ' };
                    shell.emitState(
                      snapshot({
                        identity: {
                          status: 'signed-in',
                          user: null,
                          viewKey: 'view-2',
                          signal: new AbortController().signal,
                        },
                        view: { viewKey: 'view-2', scope: null },
                      }),
                    );
                    yield { type: 'delta', text: 'must-not-complete' };
                    yield { type: 'completed' };
                  }
                  return Object.assign(gen(), { cancel });
                },
              },
            },
          } as never,
        },
      }),
    });

    expect(outcome.status).toBe('cancelled');
    detach();
  });
});
