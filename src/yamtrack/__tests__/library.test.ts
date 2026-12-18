import { describe, expect, it } from 'vitest';
import {
  computeLibraryAnalytics,
  filterAndSortEntries,
  formatProgressLabel,
  getProgressPercent,
  incrementEntryProgress,
} from '../library';
import { createInitialYamtrackState } from '../starterData';
import {
  exportYamtrackStateJson,
  importYamtrackStateJson,
  loadYamtrackState,
  saveYamtrackState,
} from '../storage';
import type { MediaEntry } from '../types';

describe('Yamtrack library filtering, sorting, progress & analytics', () => {
  it('filters entries by mediaType, status, and search query across title/creator/genres/notes', () => {
    const state = createInitialYamtrackState();

    const animeOnly = filterAndSortEntries(state.entries, {
      mediaType: 'anime',
      status: 'all',
      search: '',
      sort: 'score',
    });
    expect(animeOnly.length).toBe(3);
    expect(animeOnly.every((e) => e.mediaType === 'anime')).toBe(true);
    expect(animeOnly[0]?.title).toContain('Frieren');

    const completedSciFi = filterAndSortEntries(state.entries, {
      mediaType: 'all',
      status: 'completed',
      search: 'sci-fi',
      sort: 'title',
    });
    expect(completedSciFi.map((e) => e.title)).toEqual([
      'Andor',
      'Dune: Part Two',
      'Project Hail Mary',
    ]);

    const byCreator = filterAndSortEntries(state.entries, {
      mediaType: 'all',
      status: 'all',
      search: 'FromSoftware',
      sort: 'updated',
    });
    expect(byCreator).toHaveLength(1);
    expect(byCreator[0]?.title).toBe('Elden Ring');
  });

  it('increments progress +1 across episodes, chapters, pages, hours, and auto-completes at total', () => {
    const tvShow: MediaEntry = {
      id: 'tv-1',
      title: 'Test Show',
      mediaType: 'tv',
      status: 'planned',
      score: null,
      progress: 0,
      totalProgress: 2,
      genres: ['Drama'],
      year: 2025,
      creator: 'Test',
      startDate: '',
      endDate: '',
      repeats: 0,
      notes: '',
      posterTheme: 'emerald',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    };

    const ep1 = incrementEntryProgress(tvShow, 1, '2026-04-10');
    expect(ep1.progress).toBe(1);
    expect(ep1.status).toBe('in_progress');
    expect(ep1.startDate).toBe('2026-04-10');
    expect(formatProgressLabel(ep1)).toBe('E1 / 2');
    expect(getProgressPercent(ep1)).toBe(50);

    const ep2 = incrementEntryProgress(ep1, 1, '2026-04-11');
    expect(ep2.progress).toBe(2);
    expect(ep2.status).toBe('completed');
    expect(ep2.endDate).toBe('2026-04-11');
    expect(ep2.repeats).toBe(1);

    // Manga chapter +1
    const manga: MediaEntry = { ...tvShow, mediaType: 'manga', status: 'in_progress', progress: 56, totalProgress: 82 };
    const nextCh = incrementEntryProgress(manga, 1, '2026-04-11');
    expect(nextCh.progress).toBe(57);
    expect(formatProgressLabel(nextCh)).toBe('Ch 57 / 82');

    // Book page +1
    const book: MediaEntry = { ...tvShow, mediaType: 'book', status: 'in_progress', progress: 148, totalProgress: 272 };
    const nextPg = incrementEntryProgress(book, 1, '2026-04-11');
    expect(nextPg.progress).toBe(149);
    expect(formatProgressLabel(nextPg)).toBe('p. 149 / 272');

    // Game hour +1
    const game: MediaEntry = { ...tvShow, mediaType: 'game', status: 'in_progress', progress: 34, totalProgress: 60 };
    const nextHr = incrementEntryProgress(game, 1, '2026-04-11');
    expect(nextHr.progress).toBe(35);
    expect(formatProgressLabel(nextHr)).toBe('35 / 60 h');

    // Movie planned -> completed, then rewatch +1
    const movie: MediaEntry = { ...tvShow, mediaType: 'movie', status: 'planned', progress: 0, totalProgress: 164 };
    const watched = incrementEntryProgress(movie, 1, '2026-04-11');
    expect(watched.status).toBe('completed');
    expect(watched.progress).toBe(164);
    expect(watched.repeats).toBe(1);
    const rewatched = incrementEntryProgress(watched, 1, '2026-04-12');
    expect(rewatched.repeats).toBe(2);
  });

  it('computes accurate Taste Analytics (completion counts, avg score by type, consumption & genres)', () => {
    const state = createInitialYamtrackState();
    const analytics = computeLibraryAnalytics(state.entries);

    expect(analytics.totalCount).toBe(14);
    expect(analytics.completedCount).toBe(6);
    expect(analytics.inProgressCount).toBe(5);
    expect(analytics.plannedCount).toBe(2);
    expect(analytics.pausedCount).toBe(1);
    expect(analytics.ratedCount).toBe(12);
    expect(analytics.ratedPercent).toBe(86);
    expect(analytics.averageScore).toBeGreaterThanOrEqual(9);

    expect(analytics.consumption.tvEpisodes).toBe(26);
    expect(analytics.consumption.animeEpisodes).toBe(49);
    expect(analytics.consumption.totalEpisodes).toBe(75);
    expect(analytics.consumption.mangaChapters).toBe(240);
    expect(analytics.consumption.bookPages).toBe(644);
    expect(analytics.consumption.gameHours).toBe(130);
    expect(analytics.consumption.moviesCompleted).toBe(2);
    expect(analytics.consumption.totalHoursLogged).toBeGreaterThan(150);

    const movieStats = analytics.byMediaType.find((m) => m.mediaType === 'movie');
    expect(movieStats?.averageScore).toBe(9.5);

    const sciFiGenre = analytics.genreDistribution.find((g) => g.genre === 'Sci-Fi');
    expect(sciFiGenre?.count).toBeGreaterThanOrEqual(5);
    expect(analytics.topRated[0]?.score).toBe(10);
  });

  it('persists state in localStorage and round-trips JSON export/import safely', () => {
    const initial = createInitialYamtrackState();
    const modified = {
      ...initial,
      entries: initial.entries.slice(0, 3),
    };
    saveYamtrackState(modified);
    const loaded = loadYamtrackState();
    expect(loaded.entries).toHaveLength(3);

    const exported = exportYamtrackStateJson(loaded);
    const reimported = importYamtrackStateJson(exported);
    expect(reimported.entries.map((e) => e.id)).toEqual(loaded.entries.map((e) => e.id));

    expect(() => importYamtrackStateJson('not-json')).toThrow(/Invalid JSON/);
    expect(() => importYamtrackStateJson('{"lists": []}')).toThrow(/entries/);
  });
});
