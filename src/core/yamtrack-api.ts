import type {
  PaginatedYamtrackEvents,
  PaginatedYamtrackLists,
  PaginatedYamtrackMedia,
  PaginatedYamtrackSearch,
  PatchMediaInput,
  TrackMediaInput,
  YamtrackConnectionInfo,
  YamtrackListSummary,
  YamtrackMedia,
  YamtrackMediaType,
  YamtrackStatistics,
  YamtrackStatusCode,
} from './yamtrack-types';

export const YAMTRACK_CONNECTION_ID_HEADER = 'x-yamtrack-connection-id';

export class YamtrackApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'YamtrackApiError';
    this.status = status;
  }
}

export interface YamtrackRequestOptions {
  readonly fetchImpl?: typeof fetch;
  readonly signal?: AbortSignal;
}

function buildApiUrl(conn: YamtrackConnectionInfo, path: string, query?: URLSearchParams): string {
  const base = conn.proxyBaseUrl.replace(/\/+$/u, '');
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const qs = query && query.toString() ? `?${query.toString()}` : '';
  return `${base}${cleanPath}${qs}`;
}

async function requestJson<T>(
  conn: YamtrackConnectionInfo,
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE',
  path: string,
  options: YamtrackRequestOptions & {
    readonly query?: URLSearchParams;
    readonly body?: unknown;
  } = {},
): Promise<T> {
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const headers: Record<string, string> = {
    accept: 'application/json',
    [YAMTRACK_CONNECTION_ID_HEADER]: conn.connectionId,
  };
  if (options.body !== undefined) {
    headers['content-type'] = 'application/json';
  }

  const response = await fetchImpl(buildApiUrl(conn, path, options.query), {
    method,
    headers,
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
    signal: options.signal,
  });

  if (!response.ok) {
    let message = `Yamtrack API request failed (HTTP ${response.status})`;
    try {
      const parsed = (await response.json()) as {
        detail?: unknown;
        message?: unknown;
        error?: unknown;
      };
      if (typeof parsed?.detail === 'string' && parsed.detail.trim()) {
        message = parsed.detail.trim();
      } else if (typeof parsed?.message === 'string' && parsed.message.trim()) {
        message = parsed.message.trim();
      } else if (typeof parsed?.error === 'string' && parsed.error.trim()) {
        message = parsed.error.trim();
      }
    } catch {
      // Ignore non-JSON body.
    }
    throw new YamtrackApiError(message, response.status);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  if (!text.trim()) {
    return undefined as T;
  }
  return JSON.parse(text) as T;
}

export interface ListMediaParams {
  readonly mediaType?: YamtrackMediaType | 'all';
  readonly status?: YamtrackStatusCode | 'all';
  readonly search?: string;
  readonly sort?: string;
  readonly limit?: number;
  readonly offset?: number;
}

export async function listMedia(
  conn: YamtrackConnectionInfo,
  params: ListMediaParams = {},
  options: YamtrackRequestOptions = {},
): Promise<PaginatedYamtrackMedia> {
  const query = new URLSearchParams();
  if (params.mediaType && params.mediaType !== 'all') {
    query.set('media_type', params.mediaType);
  }
  if (params.status !== undefined && params.status !== 'all') {
    query.set('status', String(params.status));
  }
  if (params.search?.trim()) {
    query.set('search', params.search.trim());
  }
  if (params.sort) {
    query.set('sort', params.sort);
  }
  if (params.limit) {
    query.set('limit', String(params.limit));
  }
  if (params.offset !== undefined && params.offset > 0) {
    query.set('offset', String(params.offset));
  }
  return requestJson<PaginatedYamtrackMedia>(conn, 'GET', '/api/v1/media/', { ...options, query });
}

export async function searchProviderMedia(
  conn: YamtrackConnectionInfo,
  mediaType: YamtrackMediaType,
  searchQuery: string,
  params: { readonly limit?: number; readonly offset?: number } = {},
  options: YamtrackRequestOptions = {},
): Promise<PaginatedYamtrackSearch> {
  const query = new URLSearchParams();
  query.set('query', searchQuery.trim());
  if (params.limit) query.set('limit', String(params.limit));
  if (params.offset) query.set('offset', String(params.offset));
  return requestJson<PaginatedYamtrackSearch>(
    conn,
    'GET',
    `/api/v1/search/${encodeURIComponent(mediaType)}/`,
    { ...options, query },
  );
}

export async function trackMedia(
  conn: YamtrackConnectionInfo,
  mediaType: YamtrackMediaType,
  payload: TrackMediaInput,
  options: YamtrackRequestOptions = {},
): Promise<YamtrackMedia> {
  return requestJson<YamtrackMedia>(
    conn,
    'POST',
    `/api/v1/media/${encodeURIComponent(mediaType)}/`,
    { ...options, body: payload },
  );
}

export interface MediaIdentity {
  readonly mediaType: string;
  readonly source: string;
  readonly mediaId: string;
}

export async function updateMedia(
  conn: YamtrackConnectionInfo,
  id: MediaIdentity,
  patch: PatchMediaInput,
  options: YamtrackRequestOptions = {},
): Promise<YamtrackMedia> {
  return requestJson<YamtrackMedia>(
    conn,
    'PATCH',
    `/api/v1/media/${encodeURIComponent(id.mediaType)}/${encodeURIComponent(id.source)}/${encodeURIComponent(id.mediaId)}/`,
    { ...options, body: patch },
  );
}

export async function deleteMedia(
  conn: YamtrackConnectionInfo,
  id: MediaIdentity,
  options: YamtrackRequestOptions = {},
): Promise<void> {
  await requestJson<void>(
    conn,
    'DELETE',
    `/api/v1/media/${encodeURIComponent(id.mediaType)}/${encodeURIComponent(id.source)}/${encodeURIComponent(id.mediaId)}/`,
    options,
  );
}

export async function listCustomLists(
  conn: YamtrackConnectionInfo,
  params: { readonly limit?: number; readonly offset?: number } = {},
  options: YamtrackRequestOptions = {},
): Promise<PaginatedYamtrackLists> {
  const query = new URLSearchParams();
  if (params.limit) query.set('limit', String(params.limit));
  if (params.offset) query.set('offset', String(params.offset));
  return requestJson<PaginatedYamtrackLists>(conn, 'GET', '/api/v1/lists/', { ...options, query });
}

export async function createCustomList(
  conn: YamtrackConnectionInfo,
  payload: { readonly name: string; readonly description?: string },
  options: YamtrackRequestOptions = {},
): Promise<YamtrackListSummary> {
  return requestJson<YamtrackListSummary>(conn, 'POST', '/api/v1/lists/', {
    ...options,
    body: {
      name: payload.name.trim(),
      ...(payload.description?.trim() ? { description: payload.description.trim() } : {}),
    },
  });
}

export async function deleteCustomList(
  conn: YamtrackConnectionInfo,
  listId: number,
  options: YamtrackRequestOptions = {},
): Promise<void> {
  await requestJson<void>(conn, 'DELETE', `/api/v1/lists/${listId}/`, options);
}

export async function addMediaToList(
  conn: YamtrackConnectionInfo,
  id: MediaIdentity,
  listId: number,
  options: YamtrackRequestOptions = {},
): Promise<void> {
  await requestJson<void>(
    conn,
    'PUT',
    `/api/v1/media/${encodeURIComponent(id.mediaType)}/${encodeURIComponent(id.source)}/${encodeURIComponent(id.mediaId)}/lists/${listId}/`,
    options,
  );
}

export async function removeMediaFromList(
  conn: YamtrackConnectionInfo,
  id: MediaIdentity,
  listId: number,
  options: YamtrackRequestOptions = {},
): Promise<void> {
  await requestJson<void>(
    conn,
    'DELETE',
    `/api/v1/media/${encodeURIComponent(id.mediaType)}/${encodeURIComponent(id.source)}/${encodeURIComponent(id.mediaId)}/lists/${listId}/`,
    options,
  );
}

export async function getStatistics(
  conn: YamtrackConnectionInfo,
  options: YamtrackRequestOptions = {},
): Promise<YamtrackStatistics> {
  return requestJson<YamtrackStatistics>(conn, 'GET', '/api/v1/statistics/', options);
}

export async function getCalendarEvents(
  conn: YamtrackConnectionInfo,
  params: { readonly limit?: number } = {},
  options: YamtrackRequestOptions = {},
): Promise<PaginatedYamtrackEvents> {
  const query = new URLSearchParams();
  if (params.limit) query.set('limit', String(params.limit));
  return requestJson<PaginatedYamtrackEvents>(conn, 'GET', '/api/v1/calendar/', {
    ...options,
    query,
  });
}

/**
 * Resolves real poster image URLs from Yamtrack:
 * - Relative server paths or URLs on the connected Yamtrack server origin route through the scoped proxy.
 * - External HTTPS poster artwork (TMDB/MAL/IGDB/OpenLibrary) loads directly with referrerPolicy="no-referrer".
 */
export function resolvePosterImageUrl(
  conn: YamtrackConnectionInfo,
  rawImage: string | null | undefined,
): string | null {
  if (!rawImage || !rawImage.trim()) return null;
  const trimmed = rawImage.trim();
  if (trimmed.startsWith('/')) {
    return `${conn.proxyBaseUrl.replace(/\/+$/u, '')}${trimmed}`;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (parsed.origin === conn.serverOrigin) {
      return `${conn.proxyBaseUrl.replace(/\/+$/u, '')}${parsed.pathname}${parsed.search}`;
    }
    return parsed.href;
  } catch {
    return null;
  }
}
