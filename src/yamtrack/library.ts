import { MEDIA_TYPE_META } from './config';
import {
  MEDIA_STATUSES,
  MEDIA_TYPES,
  type GenreAnalytics,
  type LibraryAnalytics,
  type LibraryFilter,
  type MediaEntry,
  type MediaStatus,
  type MediaTypeAnalytics,
} from './types';

export function getProgressPercent(entry: MediaEntry): number {
  if (entry.status === 'completed') return 100;
  if (entry.totalProgress && entry.totalProgress > 0) {
    return Math.min(100, Math.max(0, Math.round((entry.progress / entry.totalProgress) * 100)));
  }
  return entry.progress > 0 ? 50 : 0;
}

export function formatProgressLabel(entry: MediaEntry): string {
  const meta = MEDIA_TYPE_META[entry.mediaType];
  if (entry.mediaType === 'movie') {
    if (entry.totalProgress && entry.totalProgress > 0) {
      return entry.status === 'completed'
        ? `${entry.totalProgress} min`
        : `${entry.progress} / ${entry.totalProgress} min`;
    }
    return entry.status === 'completed' ? 'Watched' : 'Unwatched';
  }
  if (entry.mediaType === 'tv' || entry.mediaType === 'anime') {
    return entry.totalProgress
      ? `E${entry.progress} / ${entry.totalProgress}`
      : `E${entry.progress}`;
  }
  if (entry.mediaType === 'manga') {
    return entry.totalProgress
      ? `Ch ${entry.progress} / ${entry.totalProgress}`
      : `Ch ${entry.progress}`;
  }
  if (entry.mediaType === 'book') {
    return entry.totalProgress
      ? `p. ${entry.progress} / ${entry.totalProgress}`
      : `p. ${entry.progress}`;
  }
  return entry.totalProgress
    ? `${entry.progress} / ${entry.totalProgress} ${meta.unitShort}`
    : `${entry.progress} ${meta.unitShort}`;
}

export function incrementEntryProgress(
  entry: MediaEntry,
  delta = 1,
  todayIso: string = new Date().toISOString().slice(0, 10),
): MediaEntry {
  const nowIso = new Date().toISOString();

  if (entry.mediaType === 'movie') {
    if (entry.status !== 'completed') {
      const runtime = entry.totalProgress && entry.totalProgress > 0 ? entry.totalProgress : Math.max(entry.progress, 120);
      return {
        ...entry,
        status: 'completed',
        progress: runtime,
        totalProgress: entry.totalProgress ?? runtime,
        startDate: entry.startDate || todayIso,
        endDate: entry.endDate || todayIso,
        repeats: Math.max(1, entry.repeats),
        updatedAt: nowIso,
      };
    }
    return {
      ...entry,
      repeats: Math.max(1, entry.repeats) + Math.max(1, Math.trunc(delta)),
      updatedAt: nowIso,
    };
  }

  const rawNext = Math.max(0, entry.progress + delta);
  const nextProgress =
    entry.totalProgress && entry.totalProgress > 0
      ? Math.min(entry.totalProgress, rawNext)
      : rawNext;

  let nextStatus: MediaStatus = entry.status;
  let nextStartDate = entry.startDate;
  let nextEndDate = entry.endDate;
  let nextRepeats = entry.repeats;

  if (entry.totalProgress && entry.totalProgress > 0 && nextProgress >= entry.totalProgress) {
    nextStatus = 'completed';
    nextStartDate = nextStartDate || todayIso;
    nextEndDate = nextEndDate || todayIso;
    nextRepeats = Math.max(1, nextRepeats);
  } else if ((entry.status === 'planned' || entry.status === 'paused') && nextProgress > 0) {
    nextStatus = 'in_progress';
    nextStartDate = nextStartDate || todayIso;
  }

  return {
    ...entry,
    progress: Math.round(nextProgress * 10) / 10,
    status: nextStatus,
    startDate: nextStartDate,
    endDate: nextEndDate,
    repeats: nextRepeats,
    updatedAt: nowIso,
  };
}

export function filterAndSortEntries(
  entries: readonly MediaEntry[],
  filter: LibraryFilter,
): MediaEntry[] {
  const query = filter.search.trim().toLowerCase();

  const filtered = entries.filter((entry) => {
    if (filter.mediaType !== 'all' && entry.mediaType !== filter.mediaType) {
      return false;
    }
    if (filter.status !== 'all' && entry.status !== filter.status) {
      return false;
    }
    if (filter.listEntryIds && !filter.listEntryIds.has(entry.id)) {
      return false;
    }
    if (query) {
      const haystack = [
        entry.title,
        entry.creator,
        entry.notes,
        entry.genres.join(' '),
        entry.year ? String(entry.year) : '',
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) {
        return false;
      }
    }
    return true;
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    switch (filter.sort) {
      case 'score': {
        const sa = a.score ?? -1;
        const sb = b.score ?? -1;
        if (sb !== sa) return sb - sa;
        return a.title.localeCompare(b.title);
      }
      case 'title':
        return a.title.localeCompare(b.title);
      case 'progress': {
        const pa = getProgressPercent(a);
        const pb = getProgressPercent(b);
        if (pb !== pa) return pb - pa;
        return a.title.localeCompare(b.title);
      }
      case 'year': {
        const ya = a.year ?? 0;
        const yb = b.year ?? 0;
        if (yb !== ya) return yb - ya;
        return a.title.localeCompare(b.title);
      }
      case 'updated':
      default:
        return b.updatedAt.localeCompare(a.updatedAt);
    }
  });

  return sorted;
}

export function computeLibraryAnalytics(entries: readonly MediaEntry[]): LibraryAnalytics {
  const byStatus: Record<MediaStatus, number> = {
    in_progress: 0,
    completed: 0,
    planned: 0,
    paused: 0,
    dropped: 0,
  };

  let ratedCount = 0;
  let scoreSum = 0;

  let moviesCompleted = 0;
  let tvEpisodes = 0;
  let animeEpisodes = 0;
  let mangaChapters = 0;
  let bookPages = 0;
  let gameHours = 0;
  let movieHours = 0;

  const typeBuckets = new Map<
    string,
    { count: number; completedCount: number; ratedCount: number; scoreSum: number }
  >();
  for (const type of MEDIA_TYPES) {
    typeBuckets.set(type, { count: 0, completedCount: 0, ratedCount: 0, scoreSum: 0 });
  }

  const genreBuckets = new Map<string, { count: number; ratedCount: number; scoreSum: number }>();

  for (const entry of entries) {
    byStatus[entry.status] += 1;

    const bucket = typeBuckets.get(entry.mediaType)!;
    bucket.count += 1;
    if (entry.status === 'completed') {
      bucket.completedCount += 1;
    }

    if (entry.score !== null) {
      ratedCount += 1;
      scoreSum += entry.score;
      bucket.ratedCount += 1;
      bucket.scoreSum += entry.score;
    }

    switch (entry.mediaType) {
      case 'movie': {
        if (entry.status === 'completed') {
          moviesCompleted += 1;
        }
        const mins = entry.progress > 0 ? entry.progress : entry.status === 'completed' ? entry.totalProgress ?? 120 : 0;
        if (mins > 0) {
          movieHours += (mins * Math.max(1, entry.repeats)) / 60;
        }
        break;
      }
      case 'tv':
        tvEpisodes += entry.progress;
        break;
      case 'anime':
        animeEpisodes += entry.progress;
        break;
      case 'manga':
        mangaChapters += entry.progress;
        break;
      case 'book':
        bookPages += entry.progress;
        break;
      case 'game':
        gameHours += entry.progress;
        break;
    }

    for (const rawGenre of entry.genres) {
      const genre = rawGenre.trim();
      if (!genre) continue;
      const g = genreBuckets.get(genre) ?? { count: 0, ratedCount: 0, scoreSum: 0 };
      g.count += 1;
      if (entry.score !== null) {
        g.ratedCount += 1;
        g.scoreSum += entry.score;
      }
      genreBuckets.set(genre, g);
    }
  }

  const byMediaType: MediaTypeAnalytics[] = MEDIA_TYPES.map((mediaType) => {
    const bucket = typeBuckets.get(mediaType)!;
    return {
      mediaType,
      count: bucket.count,
      completedCount: bucket.completedCount,
      ratedCount: bucket.ratedCount,
      averageScore:
        bucket.ratedCount > 0 ? Math.round((bucket.scoreSum / bucket.ratedCount) * 10) / 10 : null,
    };
  });

  const genreDistribution: GenreAnalytics[] = Array.from(genreBuckets.entries())
    .map(([genre, bucket]) => ({
      genre,
      count: bucket.count,
      averageScore:
        bucket.ratedCount > 0 ? Math.round((bucket.scoreSum / bucket.ratedCount) * 10) / 10 : null,
    }))
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return (b.averageScore ?? 0) - (a.averageScore ?? 0);
    });

  const totalHoursLogged =
    Math.round((movieHours + tvEpisodes * 0.75 + animeEpisodes * 0.4 + gameHours) * 10) / 10;

  const topRated = entries
    .filter((entry) => entry.score !== null)
    .sort((a, b) => {
      const diff = (b.score ?? 0) - (a.score ?? 0);
      if (diff !== 0) return diff;
      return b.updatedAt.localeCompare(a.updatedAt);
    })
    .slice(0, 8);

  const totalCount = entries.length;
  const averageScore = ratedCount > 0 ? Math.round((scoreSum / ratedCount) * 10) / 10 : null;
  const ratedPercent = totalCount > 0 ? Math.round((ratedCount / totalCount) * 100) : 0;

  // Ensure every status key exists cleanly
  for (const status of MEDIA_STATUSES) {
    if (byStatus[status] === undefined) {
      byStatus[status] = 0;
    }
  }

  return {
    totalCount,
    completedCount: byStatus.completed,
    inProgressCount: byStatus.in_progress,
    plannedCount: byStatus.planned,
    pausedCount: byStatus.paused,
    droppedCount: byStatus.dropped,
    ratedCount,
    ratedPercent,
    averageScore,
    byMediaType,
    byStatus,
    consumption: {
      totalHoursLogged,
      moviesCompleted,
      tvEpisodes,
      animeEpisodes,
      totalEpisodes: tvEpisodes + animeEpisodes,
      mangaChapters,
      bookPages,
      gameHours: Math.round(gameHours * 10) / 10,
    },
    genreDistribution,
    topRated,
  };
}
