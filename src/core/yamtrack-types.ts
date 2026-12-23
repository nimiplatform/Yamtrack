export const YAMTRACK_MEDIA_TYPES = [
  'movie',
  'tv',
  'anime',
  'manga',
  'book',
  'game',
  'comic',
  'boardgame',
] as const;

export type YamtrackMediaType = (typeof YAMTRACK_MEDIA_TYPES)[number];

/**
 * Matches Yamtrack OpenAPI MediaStatusEnum:
 * 0 = Planning, 1 = In Progress, 2 = Paused, 3 = Completed, 4 = Dropped
 */
export type YamtrackStatusCode = 0 | 1 | 2 | 3 | 4;

export const YAMTRACK_STATUS_LABELS: Record<YamtrackStatusCode, string> = {
  0: 'Planning',
  1: 'In Progress',
  2: 'Paused',
  3: 'Completed',
  4: 'Dropped',
};

export const YAMTRACK_MEDIA_LABELS: Record<
  YamtrackMediaType,
  { readonly label: string; readonly unit: string }
> = {
  movie: { label: 'Movies', unit: 'min' },
  tv: { label: 'TV Shows', unit: 'ep' },
  anime: { label: 'Anime', unit: 'ep' },
  manga: { label: 'Manga', unit: 'ch' },
  book: { label: 'Books', unit: 'pg' },
  game: { label: 'Games', unit: 'hr' },
  comic: { label: 'Comics', unit: 'issue' },
  boardgame: { label: 'Board Games', unit: 'play' },
};

export interface YamtrackPagination {
  readonly total: number;
  readonly limit: number;
  readonly offset: number;
  readonly next: string | null;
  readonly previous: string | null;
}

export interface YamtrackListMinimized {
  readonly id: number;
  readonly name: string;
}

export interface YamtrackItem {
  readonly media_id: string;
  readonly source: string;
  readonly media_type: YamtrackMediaType | 'season' | 'episode';
  readonly title: string;
  readonly image: string | null;
  readonly season_number?: number | null;
  readonly episode_number?: number | null;
}

export interface YamtrackMedia {
  readonly id: number | null;
  readonly consumption_id: number | null;
  readonly item: YamtrackItem;
  readonly item_id: string | null;
  readonly parent_id: string | null;
  readonly tracked: boolean;
  readonly created_at: string | null;
  readonly score: number | null;
  readonly status: YamtrackStatusCode | null;
  readonly progress: number | null;
  readonly progressed_at: string | null;
  readonly start_date: string | null;
  readonly end_date: string | null;
  readonly notes: string | null;
  readonly lists: readonly YamtrackListMinimized[];
}

export interface PaginatedYamtrackMedia {
  readonly pagination: YamtrackPagination;
  readonly results: readonly YamtrackMedia[];
}

export interface YamtrackSearchMedia {
  readonly media_id: string;
  readonly source: string;
  readonly media_type: YamtrackMediaType;
  readonly title: string;
  readonly image: string | null;
}

export interface PaginatedYamtrackSearch {
  readonly pagination: YamtrackPagination;
  readonly results: readonly YamtrackSearchMedia[];
}

export interface YamtrackUser {
  readonly id: number;
  readonly username: string;
}

export interface YamtrackListSummary {
  readonly id: number;
  readonly name: string;
  readonly description: string;
  readonly image: string | null;
  readonly owner: YamtrackUser;
  readonly collaborators: readonly YamtrackUser[];
  readonly items_count: number;
  readonly latest_update: string | null;
}

export interface PaginatedYamtrackLists {
  readonly pagination: YamtrackPagination;
  readonly results: readonly YamtrackListSummary[];
}

export interface YamtrackStatistics {
  readonly start_date?: string | null;
  readonly end_date?: string | null;
  readonly media_count: Record<string, number>;
  readonly media_type_distribution: Record<string, unknown>;
  readonly score_distribution: Record<string, unknown>;
  readonly status_distribution: Record<string, unknown>;
  readonly top_rated: readonly YamtrackMedia[];
}

export interface YamtrackCalendarEvent {
  readonly id: number;
  readonly item: YamtrackItem;
  readonly item_id: string;
  readonly parent_id: string | null;
  readonly content_number: number | null;
  readonly datetime: string;
  readonly notification_sent: boolean;
}

export interface PaginatedYamtrackEvents {
  readonly pagination: YamtrackPagination;
  readonly results: readonly YamtrackCalendarEvent[];
}

export interface TrackMediaInput {
  readonly source: string;
  readonly media_id?: string | null;
  readonly title?: string | null;
  readonly score?: number | null;
  readonly status?: YamtrackStatusCode | null;
  readonly progress?: number | null;
  readonly notes?: string | null;
}

export interface PatchMediaInput {
  readonly score?: number | null;
  readonly status?: YamtrackStatusCode | null;
  readonly progress?: number | null;
  readonly start_date?: string | null;
  readonly end_date?: string | null;
  readonly notes?: string | null;
}

export type YamtrackAuthScheme = 'api-key' | 'bearer';

export interface YamtrackConnectionInfo {
  readonly serverUrl: string;
  readonly serverOrigin: string;
  readonly serverLabel: string;
  readonly serverVersion: string;
  readonly timezone: string;
  readonly language: string;
  readonly authScheme: YamtrackAuthScheme;
  readonly connectedAt: string;
  readonly connectionId: string;
  readonly sessionOnly: boolean;
  readonly proxyBaseUrl: string;
}

export interface YamtrackReconnectHint {
  readonly serverUrl: string;
  readonly serverLabel: string;
  readonly authScheme: YamtrackAuthScheme;
  readonly reason: 'legacy-plaintext-purged' | 'encryption-unavailable' | 'session-only-reconnect';
}

export interface YamtrackTestConnectionResult {
  readonly serverUrl: string;
  readonly serverOrigin: string;
  readonly serverLabel: string;
  readonly serverVersion: string;
  readonly timezone: string;
  readonly language: string;
  readonly authScheme: YamtrackAuthScheme;
  readonly totalTracked: number;
}

export interface YamtrackHostBridge {
  getConnection(): Promise<YamtrackConnectionInfo | null>;
  getReconnectHint(): Promise<YamtrackReconnectHint | null>;
  testConnection(payload: {
    serverUrl: string;
    apiKey: string;
    authScheme: YamtrackAuthScheme;
  }): Promise<YamtrackTestConnectionResult>;
  connect(payload: {
    serverUrl: string;
    apiKey: string;
    authScheme: YamtrackAuthScheme;
  }): Promise<YamtrackConnectionInfo>;
  disconnect(): Promise<{ ok: boolean }>;
  openExternal(url: string): Promise<{ ok: boolean }>;
}

declare global {
  interface Window {
    yamtrackNimiHost?: YamtrackHostBridge;
  }
}
