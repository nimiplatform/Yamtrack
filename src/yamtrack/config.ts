import type { MediaStatus, MediaType, PosterTheme } from './types';

export interface MediaTypeMeta {
  readonly type: MediaType;
  readonly label: string;
  readonly pluralLabel: string;
  readonly hex: string;
  readonly textClass: string;
  readonly badgeBgClass: string;
  readonly unitSingular: string;
  readonly unitPlural: string;
  readonly unitShort: string;
  readonly quickIncrementLabel: string;
  readonly creatorPlaceholder: string;
  readonly defaultPosterTheme: PosterTheme;
  readonly verbPast: string;
}

export const MEDIA_TYPE_META: Readonly<Record<MediaType, MediaTypeMeta>> = {
  movie: {
    type: 'movie',
    label: 'Movie',
    pluralLabel: 'Movies',
    hex: '#f97316',
    textClass: 'text-orange-400',
    badgeBgClass: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
    unitSingular: 'Minute',
    unitPlural: 'Minutes',
    unitShort: 'min',
    quickIncrementLabel: '+1 Watch',
    creatorPlaceholder: 'Director (e.g. Denis Villeneuve)',
    defaultPosterTheme: 'amber',
    verbPast: 'watched',
  },
  tv: {
    type: 'tv',
    label: 'TV Show',
    pluralLabel: 'TV Shows',
    hex: '#10b981',
    textClass: 'text-emerald-400',
    badgeBgClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    unitSingular: 'Episode',
    unitPlural: 'Episodes',
    unitShort: 'E',
    quickIncrementLabel: '+1 Ep',
    creatorPlaceholder: 'Creator / Network (e.g. Apple TV+)',
    defaultPosterTheme: 'emerald',
    verbPast: 'watched',
  },
  anime: {
    type: 'anime',
    label: 'Anime',
    pluralLabel: 'Anime',
    hex: '#3b82f6',
    textClass: 'text-blue-400',
    badgeBgClass: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
    unitSingular: 'Episode',
    unitPlural: 'Episodes',
    unitShort: 'E',
    quickIncrementLabel: '+1 Ep',
    creatorPlaceholder: 'Studio (e.g. Madhouse)',
    defaultPosterTheme: 'cobalt',
    verbPast: 'watched',
  },
  manga: {
    type: 'manga',
    label: 'Manga',
    pluralLabel: 'Manga',
    hex: '#ef4444',
    textClass: 'text-red-400',
    badgeBgClass: 'bg-red-500/15 text-red-300 border-red-500/30',
    unitSingular: 'Chapter',
    unitPlural: 'Chapters',
    unitShort: 'Ch',
    quickIncrementLabel: '+1 Ch',
    creatorPlaceholder: 'Mangaka (e.g. Takehiko Inoue)',
    defaultPosterTheme: 'crimson',
    verbPast: 'read',
  },
  book: {
    type: 'book',
    label: 'Book',
    pluralLabel: 'Books',
    hex: '#d946ef',
    textClass: 'text-fuchsia-400',
    badgeBgClass: 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30',
    unitSingular: 'Page',
    unitPlural: 'Pages',
    unitShort: 'p.',
    quickIncrementLabel: '+1 Pg',
    creatorPlaceholder: 'Author (e.g. Susanna Clarke)',
    defaultPosterTheme: 'orchid',
    verbPast: 'read',
  },
  game: {
    type: 'game',
    label: 'Game',
    pluralLabel: 'Games',
    hex: '#eab308',
    textClass: 'text-yellow-400',
    badgeBgClass: 'bg-yellow-500/15 text-yellow-300 border-yellow-500/30',
    unitSingular: 'Hour',
    unitPlural: 'Hours',
    unitShort: 'h',
    quickIncrementLabel: '+1 Hr',
    creatorPlaceholder: 'Developer (e.g. FromSoftware)',
    defaultPosterTheme: 'gold',
    verbPast: 'played',
  },
};

export interface MediaStatusMeta {
  readonly status: MediaStatus;
  readonly label: string;
  readonly hex: string;
  readonly textClass: string;
  readonly barClass: string;
  readonly pillClass: string;
}

export const MEDIA_STATUS_META: Readonly<Record<MediaStatus, MediaStatusMeta>> = {
  in_progress: {
    status: 'in_progress',
    label: 'In Progress',
    hex: '#6366f1',
    textClass: 'text-indigo-400',
    barClass: 'bg-indigo-500',
    pillClass: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40',
  },
  completed: {
    status: 'completed',
    label: 'Completed',
    hex: '#10b981',
    textClass: 'text-emerald-400',
    barClass: 'bg-emerald-500',
    pillClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  },
  planned: {
    status: 'planned',
    label: 'Planned',
    hex: '#38bdf8',
    textClass: 'text-sky-400',
    barClass: 'bg-sky-400',
    pillClass: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
  },
  paused: {
    status: 'paused',
    label: 'Paused',
    hex: '#f97316',
    textClass: 'text-orange-400',
    barClass: 'bg-orange-400',
    pillClass: 'bg-orange-500/20 text-orange-300 border-orange-500/40',
  },
  dropped: {
    status: 'dropped',
    label: 'Dropped',
    hex: '#ef4444',
    textClass: 'text-red-400',
    barClass: 'bg-red-500',
    pillClass: 'bg-red-500/20 text-red-300 border-red-500/40',
  },
};

export const POSTER_THEME_PALETTES: Readonly<
  Record<PosterTheme, { readonly label: string; readonly bg1: string; readonly bg2: string; readonly accent: string; readonly glow: string }>
> = {
  obsidian: { label: 'Obsidian', bg1: '#14171c', bg2: '#232a36', accent: '#818cf8', glow: '#4f46e5' },
  amber: { label: 'Dune Amber', bg1: '#23160d', bg2: '#422411', accent: '#fb923c', glow: '#f97316' },
  emerald: { label: 'Severance Teal', bg1: '#0b1f1a', bg2: '#153a30', accent: '#34d399', glow: '#10b981' },
  cobalt: { label: 'Starlight Blue', bg1: '#0e172a', bg2: '#1e3054', accent: '#60a5fa', glow: '#3b82f6' },
  crimson: { label: 'Ink Crimson', bg1: '#240f14', bg2: '#441a23', accent: '#f87171', glow: '#ef4444' },
  orchid: { label: 'Arcane Orchid', bg1: '#211028', bg2: '#3f1c4d', accent: '#e879f9', glow: '#d946ef' },
  gold: { label: 'Grace Gold', bg1: '#211c0c', bg2: '#3f3513', accent: '#facc15', glow: '#eab308' },
  teal: { label: 'Deep Cyan', bg1: '#0b1d24', bg2: '#163947', accent: '#22d3ee', glow: '#06b6d4' },
};
