// @vitest-environment node
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  YAMTRACK_LIST_LIBRARY_OP,
  YamtrackMediaCompanion,
} from '../src-electron/yamtrack-media-companion';
import {
  encodeYamtrackProxyBaseUrl,
  handleYamtrackProxyRequest,
  INTERNAL_YAMTRACK_COMPANION_ORIGIN,
  normalizeYamtrackServerUrl,
  verifyYamtrackServerConnection,
  YAMTRACK_CONNECTION_ID_HEADER,
  YamtrackConnectionStore,
  YamtrackServerOriginAllowlist,
  type YamtrackSecretCipher,
} from '../src-electron/yamtrack-proxy';

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'yamtrack-proxy-test-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await rm(dir, { recursive: true, force: true });
  }
});

const mockCipher: YamtrackSecretCipher = {
  isAvailable: () => true,
  encrypt: (plain) => Buffer.from(`enc:${plain}`, 'utf8').toString('base64'),
  decrypt: (cipher) => {
    const decoded = Buffer.from(cipher, 'base64').toString('utf8');
    if (!decoded.startsWith('enc:')) throw new Error('bad cipher');
    return decoded.slice(4);
  },
};

describe('YamtrackConnectionStore & safeStorage protection', () => {
  it('encrypts API token with safeStorage and never writes plaintext to disk', async () => {
    const dir = await makeTempDir();
    const allowlist = new YamtrackServerOriginAllowlist(path.join(dir, 'allowlist.json'));
    const store = new YamtrackConnectionStore(path.join(dir, 'connection.json'), allowlist, mockCipher);

    const saved = await store.save({
      serverUrl: 'https://yamtrack.example.com/api/v1',
      authScheme: 'api-key',
      apiKey: 'ymt_secret_key_777',
      serverVersion: '0.26.3',
    });

    expect(saved.serverUrl).toBe('https://yamtrack.example.com');
    expect(saved.sessionOnly).toBe(false);
    expect(allowlist.isAllowed('https://yamtrack.example.com')).toBe(true);

    const diskText = await readFile(path.join(dir, 'connection.json'), 'utf8');
    expect(diskText).not.toContain('ymt_secret_key_777');
    expect(diskText).toContain('apiKeyEncrypted');

    const reloaded = new YamtrackConnectionStore(path.join(dir, 'connection.json'), allowlist, mockCipher);
    const loaded = await reloaded.load();
    expect(loaded?.apiKey).toBe('ymt_secret_key_777');
    expect(loaded?.authScheme).toBe('api-key');
  });

  it('purges legacy plaintext and stays session-only when OS safeStorage is unavailable', async () => {
    const dir = await makeTempDir();
    const connPath = path.join(dir, 'connection.json');
    const allowlist = new YamtrackServerOriginAllowlist(path.join(dir, 'allowlist.json'));

    await writeFile(
      connPath,
      JSON.stringify({
        serverUrl: 'http://127.0.0.1:8000',
        authScheme: 'bearer',
        apiKey: 'legacy_plaintext_token',
      }),
      'utf8',
    );

    const store = new YamtrackConnectionStore(connPath, allowlist, {
      isAvailable: () => false,
      encrypt: () => '',
      decrypt: () => '',
    });
    const loaded = await store.load();
    expect(loaded).toBeNull();
    expect(store.getReconnectHint()?.reason).toBe('legacy-plaintext-purged');

    const scrubbed = await readFile(connPath, 'utf8');
    expect(scrubbed).not.toContain('legacy_plaintext_token');

    const sessionSaved = await store.save({
      serverUrl: 'http://127.0.0.1:8000',
      authScheme: 'bearer',
      apiKey: 'ephemeral_token_456',
    });
    expect(sessionSaved.sessionOnly).toBe(true);
    const afterDisk = await readFile(connPath, 'utf8');
    expect(afterDisk).not.toContain('ephemeral_token_456');
  });
});

describe('verifyYamtrackServerConnection, proxy security & live integration companion', () => {
  it('verifies X-API-Key and Bearer auth against /api/v1/media/ and /api/v1/info/ preserving trailing slashes', async () => {
    const fetchSpy = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      const headers = new Headers(init?.headers);
      if (url === 'http://127.0.0.1:8000/api/v1/media/?limit=1') {
        expect(headers.get('x-api-key')).toBe('ymt_api_key');
        return Response.json({
          pagination: { total: 42, limit: 1, offset: 0, next: null, previous: null },
          results: [],
        });
      }
      if (url === 'http://127.0.0.1:8000/api/v1/info/') {
        return Response.json({
          version: '0.26.3',
          timezone: 'America/New_York',
          language: 'en-us',
        });
      }
      return new Response('not found', { status: 404 });
    });

    const verified = await verifyYamtrackServerConnection({
      serverUrl: 'http://127.0.0.1:8000',
      apiKey: 'ymt_api_key',
      authScheme: 'api-key',
      fetchImpl: fetchSpy as unknown as typeof fetch,
    });
    expect(verified.serverVersion).toBe('0.26.3');
    expect(verified.totalTracked).toBe(42);
    expect(verified.timezone).toBe('America/New_York');

    const unauthorizedFetch = vi.fn(async () =>
      Response.json({ detail: 'Invalid token' }, { status: 401 }),
    );
    await expect(
      verifyYamtrackServerConnection({
        serverUrl: 'http://127.0.0.1:8000',
        apiKey: 'bad_token',
        authScheme: 'bearer',
        fetchImpl: unauthorizedFetch as unknown as typeof fetch,
      }),
    ).rejects.toThrow(/401/u);
  });

  it('blocks metadata SSRF hosts, enforces connectionId on PATCH, and serves live media.list_library', async () => {
    expect(() => normalizeYamtrackServerUrl('http://169.254.169.254/')).toThrow(/blocked/u);

    const allowlist = new YamtrackServerOriginAllowlist(null);
    const store = new YamtrackConnectionStore(null, allowlist, mockCipher);

    const integrationStub = {
      registerProvider: vi.fn(),
      pollProvider: vi.fn(),
      completeProvider: vi.fn(),
      unregisterProvider: vi.fn(),
    };

    const companion = new YamtrackMediaCompanion(
      integrationStub,
      store,
      allowlist,
      vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        expect(url).toContain('/api/v1/media/?media_type=anime&status=1&limit=10&offset=0');
        expect(new Headers(init?.headers).get('authorization')).toBe('Bearer ymt_live');
        return Response.json({
          pagination: { total: 1, limit: 10, offset: 0, next: null, previous: null },
          results: [{ item: { title: 'Frieren', media_type: 'anime', source: 'mal', media_id: '52991' } }],
        });
      }) as unknown as typeof fetch,
    );

    // Disconnected -> honest YAMTRACK_NOT_CONNECTED
    const disconnectedOut = await companion.executeCall(
      { targetRef: 'ref-1', operation: YAMTRACK_LIST_LIBRARY_OP, inputJson: '{}' },
      'ref-1',
    );
    expect(disconnectedOut.errorCode).toBe('YAMTRACK_NOT_CONNECTED');

    // Connected -> live proxy call
    const saved = await store.save({
      serverUrl: 'https://yamtrack.local.test',
      authScheme: 'bearer',
      apiKey: 'ymt_live',
    });

    const stalePatch = await handleYamtrackProxyRequest(
      new Request(
        `${encodeYamtrackProxyBaseUrl('https://yamtrack.local.test', INTERNAL_YAMTRACK_COMPANION_ORIGIN)}/api/v1/media/anime/mal/52991/`,
        {
          method: 'PATCH',
          headers: {
            origin: INTERNAL_YAMTRACK_COMPANION_ORIGIN,
            [YAMTRACK_CONNECTION_ID_HEADER]: 'stale-id',
            'content-type': 'application/json',
          },
          body: JSON.stringify({ progress: 12 }),
        },
      ),
      {
        allowlist,
        getActiveConnectionId: () => saved.connectionId,
        getActiveAuthHeaders: (origin) => store.getAuthHeadersForOrigin(origin),
        getActiveServerBasePath: (origin) => store.getBasePathnameForOrigin(origin),
        rendererOrigin: INTERNAL_YAMTRACK_COMPANION_ORIGIN,
      },
    );
    expect(stalePatch.status).toBe(409);

    const liveOut = await companion.executeCall(
      {
        targetRef: 'ref-1',
        operation: YAMTRACK_LIST_LIBRARY_OP,
        inputJson: JSON.stringify({ mediaType: 'anime', status: 'in_progress', limit: 10 }),
      },
      'ref-1',
    );
    expect(liveOut.errorCode).toBe('');
    expect(JSON.parse(liveOut.resultJson).results[0].item.title).toBe('Frieren');
  });
});
