export const MEDIA_TYPES = ['movie', 'tv', 'anime', 'manga', 'book', 'game'] as const;
export type MediaType = (typeof MEDIA_TYPES)[number];

export const MEDIA_STATUSES = [
  'in_progress',
  'completed',
  'planned',
  'paused',
  'dropped',
] as const;
export type MediaStatus = (typeof MEDIA_STATUSES)[number];

export const POSTER_THEMES = [
  'obsidian',
  'amber',
  'emerald',
  'cobalt',
  'crimson',
  'orchid',
  'gold',
  'teal',
] as const;
export type PosterTheme = (typeof POSTER_THEMES)[number];

export type SortOption = 'updated' | 'score' | 'title' | 'progress' | 'year';
export type ViewMode = 'library' | 'lists' | 'analytics';
export type LayoutMode = 'grid' | 'table';

export interface MediaEntry {
  readonly id: string;
  readonly title: string;
  readonly mediaType: MediaType;
  readonly status: MediaStatus;
  readonly score: number | null;
  readonly progress: number;
  readonly totalProgress: number | null;
  readonly genres: readonly string[];
  readonly year: number | null;
  readonly creator: string;
  readonly startDate: string;
  readonly endDate: string;
  readonly repeats: number;
  readonly notes: string;
  readonly posterTheme: PosterTheme;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface CustomList {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly entryIds: readonly string[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface YamtrackState {
  readonly version: 1;
  readonly entries: readonly MediaEntry[];
  readonly lists: readonly CustomList[];
}

export interface LibraryFilter {
  readonly mediaType: MediaType | 'all';
  readonly status: MediaStatus | 'all';
  readonly search: string;
  readonly sort: SortOption;
  readonly listEntryIds?: ReadonlySet<string> | null;
}

export interface MediaTypeAnalytics {
  readonly mediaType: MediaType;
  readonly count: number;
  readonly completedCount: number;
  readonly ratedCount: number;
  readonly averageScore: number | null;
}

export interface GenreAnalytics {
  readonly genre: string;
  readonly count: number;
  readonly averageScore: number | null;
}

export interface ConsumptionSummary {
  readonly totalHoursLogged: number;
  readonly moviesCompleted: number;
  readonly tvEpisodes: number;
  readonly animeEpisodes: number;
  readonly totalEpisodes: number;
  readonly mangaChapters: number;
  readonly bookPages: number;
  readonly gameHours: number;
}

export interface LibraryAnalytics {
  readonly totalCount: number;
  readonly completedCount: number;
  readonly inProgressCount: number;
  readonly plannedCount: number;
  readonly pausedCount: number;
  readonly droppedCount: number;
  readonly ratedCount: number;
  readonly ratedPercent: number;
  readonly averageScore: number | null;
  readonly byMediaType: readonly MediaTypeAnalytics[];
  readonly byStatus: Readonly<Record<MediaStatus, number>>;
  readonly consumption: ConsumptionSummary;
  readonly genreDistribution: readonly GenreAnalytics[];
  readonly topRated: readonly MediaEntry[];
}
