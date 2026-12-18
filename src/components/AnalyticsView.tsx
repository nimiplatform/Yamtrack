import {
  Award,
  BookMarked,
  BookOpen,
  CheckCircle2,
  Clock,
  Film,
  Gamepad2,
  PlayCircle,
  Sparkles,
  Star,
  Tv,
} from 'lucide-react';
import { MEDIA_STATUS_META, MEDIA_TYPE_META } from '../yamtrack/config';
import { MEDIA_STATUSES, type LibraryAnalytics, type MediaEntry } from '../yamtrack/types';
import { MediaPoster } from './MediaPoster';

export interface AnalyticsViewProps {
  readonly analytics: LibraryAnalytics;
  readonly onEditEntry: (entry: MediaEntry) => void;
  readonly onOpenCurator: () => void;
}

export function AnalyticsView({ analytics, onEditEntry, onOpenCurator }: AnalyticsViewProps) {
  const maxGenreCount = Math.max(1, ...analytics.genreDistribution.map((g) => g.count));
  const totalForStatus = Math.max(1, analytics.totalCount);

  return (
    <section data-testid="yamtrack-analytics-view" className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white">Taste Analytics</h1>
          <p className="text-sm text-gray-400 mt-1">
            Completion counts, scores by media type, total consumption logged, and genre distribution.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenCurator}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium transition-colors cursor-pointer self-start sm:self-auto"
        >
          <Sparkles className="w-4 h-4" />
          <span>Synthesize AI Taste Profile</span>
        </button>
      </div>

      {/* 4 Yamtrack KPI summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div
          data-testid="yamtrack-stat-completed"
          className="bg-[#2a2f35] border border-[#343a40] rounded-xl p-5 flex items-center gap-4"
        >
          <div className="p-3.5 rounded-full bg-emerald-600/20 text-emerald-400">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <div>
            <p className="text-xs font-medium text-gray-400">Completed Items</p>
            <p className="text-2xl font-bold text-white tabular-nums">
              {analytics.completedCount}{' '}
              <span className="text-base font-normal text-gray-500">/ {analytics.totalCount}</span>
            </p>
          </div>
        </div>

        <div
          data-testid="yamtrack-stat-in-progress"
          className="bg-[#2a2f35] border border-[#343a40] rounded-xl p-5 flex items-center gap-4"
        >
          <div className="p-3.5 rounded-full bg-indigo-600/20 text-indigo-400">
            <PlayCircle className="w-7 h-7" />
          </div>
          <div>
            <p className="text-xs font-medium text-gray-400">In Progress</p>
            <p className="text-2xl font-bold text-white tabular-nums">{analytics.inProgressCount}</p>
          </div>
        </div>

        <div
          data-testid="yamtrack-stat-avg-score"
          className="bg-[#2a2f35] border border-[#343a40] rounded-xl p-5 flex items-center gap-4"
        >
          <div className="p-3.5 rounded-full bg-yellow-600/20 text-yellow-400">
            <Award className="w-7 h-7" />
          </div>
          <div>
            <p className="text-xs font-medium text-gray-400">Average Rating</p>
            <p className="text-2xl font-bold text-white tabular-nums">
              {analytics.averageScore !== null ? (
                <>
                  {analytics.averageScore}{' '}
                  <span className="text-base font-normal text-gray-500">/ 10</span>
                </>
              ) : (
                <span className="text-gray-500">--</span>
              )}
            </p>
          </div>
        </div>

        <div
          data-testid="yamtrack-stat-rated-percent"
          className="bg-[#2a2f35] border border-[#343a40] rounded-xl p-5 flex items-center gap-4"
        >
          <div className="p-3.5 rounded-full bg-sky-600/20 text-sky-400">
            <Star className="w-7 h-7" />
          </div>
          <div>
            <p className="text-xs font-medium text-gray-400">% Rated</p>
            <p className="text-2xl font-bold text-white tabular-nums">
              {analytics.ratedPercent}
              <span className="text-base font-normal text-gray-500">%</span>
            </p>
          </div>
        </div>
      </div>

      {/* Consumption totals */}
      <div className="bg-[#2a2f35] border border-[#343a40] rounded-xl p-6">
        <h2 className="text-lg font-semibold text-white mb-4">Consumption Logged</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
          <div
            data-testid="yamtrack-consumption-hours"
            className="bg-[#39404b] rounded-lg p-4 flex items-center gap-3"
          >
            <Clock className="w-6 h-6 text-indigo-400 shrink-0" />
            <div className="min-w-0">
              <p className="text-xl font-bold text-white tabular-nums">
                {analytics.consumption.totalHoursLogged}h
              </p>
              <p className="text-[11px] text-gray-300 truncate">Total Hours Logged</p>
            </div>
          </div>

          <div
            data-testid="yamtrack-consumption-episodes"
            className="bg-[#39404b] rounded-lg p-4 flex items-center gap-3"
          >
            <Tv className="w-6 h-6 text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <p className="text-xl font-bold text-white tabular-nums">
                {analytics.consumption.totalEpisodes}
              </p>
              <p className="text-[11px] text-gray-300 truncate">Episodes Watched</p>
            </div>
          </div>

          <div
            data-testid="yamtrack-consumption-chapters"
            className="bg-[#39404b] rounded-lg p-4 flex items-center gap-3"
          >
            <BookMarked className="w-6 h-6 text-red-400 shrink-0" />
            <div className="min-w-0">
              <p className="text-xl font-bold text-white tabular-nums">
                {analytics.consumption.mangaChapters}
              </p>
              <p className="text-[11px] text-gray-300 truncate">Chapters Read</p>
            </div>
          </div>

          <div
            data-testid="yamtrack-consumption-pages"
            className="bg-[#39404b] rounded-lg p-4 flex items-center gap-3"
          >
            <BookOpen className="w-6 h-6 text-fuchsia-400 shrink-0" />
            <div className="min-w-0">
              <p className="text-xl font-bold text-white tabular-nums">
                {analytics.consumption.bookPages}
              </p>
              <p className="text-[11px] text-gray-300 truncate">Book Pages Read</p>
            </div>
          </div>

          <div className="bg-[#39404b] rounded-lg p-4 flex items-center gap-3">
            <Gamepad2 className="w-6 h-6 text-yellow-400 shrink-0" />
            <div className="min-w-0">
              <p className="text-xl font-bold text-white tabular-nums">
                {analytics.consumption.gameHours}h
              </p>
              <p className="text-[11px] text-gray-300 truncate">Game Hours Played</p>
            </div>
          </div>

          <div className="bg-[#39404b] rounded-lg p-4 flex items-center gap-3">
            <Film className="w-6 h-6 text-orange-400 shrink-0" />
            <div className="min-w-0">
              <p className="text-xl font-bold text-white tabular-nums">
                {analytics.consumption.moviesCompleted}
              </p>
              <p className="text-[11px] text-gray-300 truncate">Movies Completed</p>
            </div>
          </div>
        </div>
      </div>

      {/* Average Score by Media Type + Status Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div
          data-testid="yamtrack-avg-score-by-type"
          className="bg-[#2a2f35] border border-[#343a40] rounded-xl p-6 space-y-4"
        >
          <h2 className="text-lg font-semibold text-white">Average Score by Media Type</h2>
          <div className="space-y-3.5">
            {analytics.byMediaType.map((item) => {
              const meta = MEDIA_TYPE_META[item.mediaType];
              const widthPct = item.averageScore !== null ? (item.averageScore / 10) * 100 : 0;
              return (
                <div key={item.mediaType} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: meta.hex }}
                      />
                      <span className="font-medium text-gray-100">{meta.pluralLabel}</span>
                      <span className="text-xs text-gray-500">
                        ({item.count} tracked · {item.completedCount} done)
                      </span>
                    </span>
                    <span className="font-semibold text-white tabular-nums">
                      {item.averageScore !== null ? `${item.averageScore} / 10` : 'Unrated'}
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-[#1a1d20] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${widthPct}%`,
                        backgroundColor: meta.hex,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-[#2a2f35] border border-[#343a40] rounded-xl p-6 space-y-5">
          <h2 className="text-lg font-semibold text-white">Status Distribution</h2>

          {/* Segmented stacked bar */}
          <div className="h-4 rounded-full bg-[#1a1d20] overflow-hidden flex">
            {MEDIA_STATUSES.map((status) => {
              const count = analytics.byStatus[status];
              if (count === 0) return null;
              const pct = (count / totalForStatus) * 100;
              return (
                <div
                  key={status}
                  style={{ width: `${pct}%`, backgroundColor: MEDIA_STATUS_META[status].hex }}
                  title={`${MEDIA_STATUS_META[status].label}: ${count}`}
                />
              );
            })}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {MEDIA_STATUSES.map((status) => {
              const meta = MEDIA_STATUS_META[status];
              const count = analytics.byStatus[status];
              const pct = Math.round((count / totalForStatus) * 100);
              return (
                <div
                  key={status}
                  className="bg-[#212529] border border-[#343a40] rounded-lg p-3 flex items-center justify-between"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${meta.barClass}`} />
                    <span className="text-xs font-medium text-gray-300 truncate">{meta.label}</span>
                  </div>
                  <div className="text-right tabular-nums">
                    <span className="text-sm font-bold text-white">{count}</span>
                    <span className="text-[11px] text-gray-500 ml-1">{pct}%</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Genre Distribution */}
      <div
        data-testid="yamtrack-genre-distribution"
        className="bg-[#2a2f35] border border-[#343a40] rounded-xl p-6 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">Genre Distribution</h2>
          <span className="text-xs text-gray-400">
            {analytics.genreDistribution.length} genres tracked
          </span>
        </div>

        {analytics.genreDistribution.length === 0 ? (
          <p className="text-sm text-gray-400">Add genres to your entries to reveal your taste profile.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3">
            {analytics.genreDistribution.slice(0, 10).map((genreStat) => {
              const widthPct = Math.round((genreStat.count / maxGenreCount) * 100);
              return (
                <div key={genreStat.genre} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-gray-100">{genreStat.genre}</span>
                    <span className="text-gray-400 tabular-nums">
                      {genreStat.count} {genreStat.count === 1 ? 'title' : 'titles'}
                      {genreStat.averageScore !== null ? ` · ★ ${genreStat.averageScore}` : ''}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#1a1d20] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-indigo-500"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Top Rated Media Shelf */}
      <div className="bg-[#2a2f35] border border-[#343a40] rounded-xl p-6 space-y-4">
        <h2 className="text-lg font-semibold text-white">Top Rated Media</h2>
        {analytics.topRated.length === 0 ? (
          <p className="text-sm text-gray-400">Rate titles from 1 to 10 to build your Top Rated shelf.</p>
        ) : (
          <div data-testid="yamtrack-top-rated-grid" className="media-grid">
            {analytics.topRated.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => onEditEntry(entry)}
                className="bg-[#39404b] rounded-lg overflow-hidden text-left border border-transparent hover:border-indigo-400/70 transition-all cursor-pointer"
              >
                <div className="relative aspect-[2/3]">
                  <MediaPoster entry={entry} />
                  <div className="absolute top-2 right-2 bg-gray-950/90 text-white text-xs font-bold px-2 py-0.5 rounded-md flex items-center gap-1">
                    <Star className="w-3.5 h-3.5 text-yellow-400 fill-yellow-400" />
                    <span>{entry.score}</span>
                  </div>
                </div>
                <div className="p-2.5">
                  <p className="text-sm font-semibold text-white truncate">{entry.title}</p>
                  <p className={`text-[11px] mt-0.5 ${MEDIA_TYPE_META[entry.mediaType].textClass}`}>
                    {MEDIA_TYPE_META[entry.mediaType].label}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
