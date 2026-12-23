import { describe, expect, it, vi } from 'vitest';
import {
  listMedia,
  resolvePosterImageUrl,
  searchProviderMedia,
  trackMedia,
  updateMedia,
  YAMTRACK_CONNECTION_ID_HEADER,
} from '@/core/yamtrack-api';
import type { YamtrackConnectionInfo, YamtrackMedia } from '@/core/yamtrack-types';

const MOCK_CONN: YamtrackConnectionInfo = {
  serverUrl: 'https://yamtrack.example.com',
  serverOrigin: 'https://yamtrack.example.com',
  serverLabel: 'yamtrack.example.com',
  serverVersion: '0.26.3',
  timezone: 'UTC',
  language: 'en-us',
  authScheme: 'api-key',
  connectedAt: '2026-12-23T00:00:00.000Z',
  connectionId: 'conn-ymt-1',
  sessionOnly: false,
  proxyBaseUrl: 'https://yamtrack.invalid/_yamtrack_proxy/https/yamtrack.example.com',
};

const SAMPLE_ENTRY: YamtrackMedia = {
  id: 101,
  consumption_id: 501,
  item: {
    media_id: '52991',
    source: 'mal',
    media_type: 'anime',
    title: 'Frieren: Beyond Journey’s End',
    image: '/media/posters/52991.jpg',
  },
  item_id: 'anime/mal/52991',
  parent_id: null,
  tracked: true,
  created_at: '2026-10-01T00:00:00Z',
  score: 9.5,
  status: 1,
  progress: 18,
  progressed_at: '2026-12-22T00:00:00Z',
  start_date: '2026-10-01T00:00:00Z',
  end_date: null,
  notes: 'Great soundtrack',
  lists: [],
};

describe('Yamtrack OpenAPI 3.0.3 client & poster resolution', () => {
  it('calls exact Django trailing-slash /api/v1/ endpoints with connectionId header', async () => {
    const fetchSpy = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      const headers = new Headers(init?.headers);
      expect(headers.get(YAMTRACK_CONNECTION_ID_HEADER)).toBe('conn-ymt-1');
      if (url.includes('/api/v1/media/?media_type=anime&status=1&limit=20')) {
        return Response.json({
          pagination: { total: 1, limit: 20, offset: 0, next: null, previous: null },
          results: [SAMPLE_ENTRY],
        });
      }
      if (url.includes('/api/v1/search/movie/?query=dune')) {
        return Response.json({
          pagination: { total: 1, limit: 15, offset: 0, next: null, previous: null },
          results: [
            {
              media_id: '438631',
              source: 'tmdb',
              media_type: 'movie',
              title: 'Dune',
              image: 'https://image.tmdb.org/t/p/w500/dune.jpg',
            },
          ],
        });
      }
      if (url.endsWith('/api/v1/media/movie/') && init?.method === 'POST') {
        return Response.json(SAMPLE_ENTRY, { status: 201 });
      }
      if (url.endsWith('/api/v1/media/anime/mal/52991/') && init?.method === 'PATCH') {
        const body = JSON.parse(String(init.body));
        return Response.json({ ...SAMPLE_ENTRY, progress: body.progress });
      }
      return new Response('not found', { status: 404 });
    });

    const page = await listMedia(
      MOCK_CONN,
      { mediaType: 'anime', status: 1, limit: 20 },
      { fetchImpl: fetchSpy as unknown as typeof fetch },
    );
    expect(page.results[0]?.item.title).toContain('Frieren');

    const searched = await searchProviderMedia(
      MOCK_CONN,
      'movie',
      'dune',
      {},
      { fetchImpl: fetchSpy as unknown as typeof fetch },
    );
    expect(searched.results[0]?.source).toBe('tmdb');

    await trackMedia(
      MOCK_CONN,
      'movie',
      { source: 'tmdb', media_id: '438631', status: 0 },
      { fetchImpl: fetchSpy as unknown as typeof fetch },
    );

    const updated = await updateMedia(
      MOCK_CONN,
      { mediaType: 'anime', source: 'mal', mediaId: '52991' },
      { progress: 19 },
      { fetchImpl: fetchSpy as unknown as typeof fetch },
    );
    expect(updated.progress).toBe(19);
  });

  it('routes relative and same-origin server posters through the proxy and keeps external HTTPS artwork', () => {
    expect(resolvePosterImageUrl(MOCK_CONN, '/media/posters/52991.jpg')).toBe(
      'https://yamtrack.invalid/_yamtrack_proxy/https/yamtrack.example.com/media/posters/52991.jpg',
    );
    expect(
      resolvePosterImageUrl(MOCK_CONN, 'https://yamtrack.example.com/media/covers/book.png'),
    ).toBe(
      'https://yamtrack.invalid/_yamtrack_proxy/https/yamtrack.example.com/media/covers/book.png',
    );
    expect(
      resolvePosterImageUrl(MOCK_CONN, 'https://image.tmdb.org/t/p/w500/poster.jpg'),
    ).toBe('https://image.tmdb.org/t/p/w500/poster.jpg');
    expect(resolvePosterImageUrl(MOCK_CONN, 'javascript:alert(1)')).toBeNull();
  });

  it('normalizes CompleteMediaSerializer responses from Yamtrack PATCH /api/v1/media/{type}/{source}/{id}/ into YamtrackMedia', async () => {
    const completeSerializerFetch = vi.fn(async () =>
      Response.json({
        id: 2,
        media_id: '05c1c5ce-80d2-42eb-ba7e-2ad9be4e0e5c',
        source: 'manual',
        source_url: null,
        media_type: 'anime',
        title: 'Frieren Real Test',
        max_progress: 28,
        image: 'https://yamtrack.example.com/static/none.svg',
        score: null,
        item_id: 'anime/manual/05c1c5ce-80d2-42eb-ba7e-2ad9be4e0e5c',
        parent_id: null,
        tracked: true,
        consumptions_number: 2,
        consumptions: [
          {
            consumption_id: 1,
            created: '2026-10-01T00:00:00Z',
            score: 8,
            progress: 5,
            progressed_at: '2026-10-02T00:00:00Z',
            status: 3,
            start_date: null,
            end_date: null,
            notes: 'First watch',
          },
          {
            consumption_id: 2,
            created: '2026-12-23T08:23:41Z',
            score: 10,
            progress: 6,
            progressed_at: '2026-12-23T08:23:45Z',
            status: 1,
            start_date: null,
            end_date: null,
            notes: 'Ep 6 done',
          },
        ],
        lists: [{ id: 4, name: 'Favorites' }],
      }),
    );

    const updated = await updateMedia(
      MOCK_CONN,
      { mediaType: 'anime', source: 'manual', mediaId: '05c1c5ce-80d2-42eb-ba7e-2ad9be4e0e5c' },
      { progress: 6, score: 10, notes: 'Ep 6 done' },
      { fetchImpl: completeSerializerFetch as unknown as typeof fetch },
    );

    expect(updated.item.title).toBe('Frieren Real Test');
    expect(updated.item.media_id).toBe('05c1c5ce-80d2-42eb-ba7e-2ad9be4e0e5c');
    expect(updated.item.media_type).toBe('anime');
    expect(updated.item.source).toBe('manual');
    expect(updated.consumption_id).toBe(2);
    expect(updated.progress).toBe(6);
    expect(updated.score).toBe(10);
    expect(updated.status).toBe(1);
    expect(updated.notes).toBe('Ep 6 done');
    expect(updated.lists).toEqual([{ id: 4, name: 'Favorites' }]);
  });
});
