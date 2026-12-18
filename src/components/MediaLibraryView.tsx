import {
  ArrowUpDown,
  Download,
  Edit3,
  LayoutGrid,
  Plus,
  Repeat,
  Sparkles,
  Star,
  Table2,
  Upload,
} from 'lucide-react';
import { useRef } from 'react';
import { MEDIA_STATUS_META, MEDIA_TYPE_META } from '../yamtrack/config';
import { formatProgressLabel, getProgressPercent } from '../yamtrack/library';
import {
  MEDIA_STATUSES,
  type LayoutMode,
  type MediaEntry,
  type MediaStatus,
  type MediaType,
  type SortOption,
} from '../yamtrack/types';
import { MediaPoster } from './MediaPoster';

export interface MediaLibraryViewProps {
  readonly entries: readonly MediaEntry[];
  readonly totalUnfilteredCount: number;
  readonly activeMediaType: MediaType | 'all';
  readonly activeStatus: MediaStatus | 'all';
  readonly sort: SortOption;
  readonly layout: LayoutMode;
  readonly onChangeStatus: (status: MediaStatus | 'all') => void;
  readonly onChangeSort: (sort: SortOption) => void;
  readonly onChangeLayout: (layout: LayoutMode) => void;
  readonly onQuickIncrement: (entryId: string) => void;
  readonly onEditEntry: (entry: MediaEntry) => void;
  readonly onOpenRecap: (entry: MediaEntry) => void;
  readonly onOpenAddEntry: () => void;
  readonly onExportJson: () => void;
  readonly onImportJson: (text: string) => void;
}

export function MediaLibraryView({
  entries,
  totalUnfilteredCount,
  activeMediaType,
  activeStatus,
  sort,
  layout,
  onChangeStatus,
  onChangeSort,
  onChangeLayout,
  onQuickIncrement,
  onEditEntry,
  onOpenRecap,
  onOpenAddEntry,
  onExportJson,
  onImportJson,
}: MediaLibraryViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const heading =
    activeMediaType === 'all' ? 'Media Library' : MEDIA_TYPE_META[activeMediaType].pluralLabel;

  const handleFileSelected = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportJson(reader.result);
      }
    };
    reader.readAsText(file);
    event.target.value = '';
  };

  return (
    <section data-testid="yamtrack-library-view" className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white tracking-tight">{heading}</h1>
          <p className="text-sm text-gray-400 mt-1">
            Showing <span className="text-gray-200 font-medium">{entries.length}</span> of{' '}
            <span className="text-gray-200 font-medium">{totalUnfilteredCount}</span> tracked titles
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <ArrowUpDown className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              aria-label="Sort media"
              data-testid="yamtrack-sort-select"
              value={sort}
              onChange={(e) => onChangeSort(e.target.value as SortOption)}
              className="pl-8 pr-3 py-2 rounded-md bg-[#39404b] hover:bg-[#454d5a] border border-[#454d5a] text-sm text-gray-100 focus:outline-none focus:ring-2 focus:ring-[#4a9eff] cursor-pointer"
            >
              <option value="updated">Recently Updated</option>
              <option value="score">Highest Rated</option>
              <option value="title">Title (A–Z)</option>
              <option value="progress">Progress %</option>
              <option value="year">Release Year</option>
            </select>
          </div>

          <div className="flex rounded-md overflow-hidden border border-[#454d5a]">
            <button
              type="button"
              data-testid="yamtrack-layout-grid-btn"
              onClick={() => onChangeLayout('grid')}
              aria-label="Grid view"
              title="Poster Grid View"
              className={`p-2 transition-colors cursor-pointer ${
                layout === 'grid'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-[#39404b] text-gray-300 hover:bg-[#454d5a]'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              data-testid="yamtrack-layout-table-btn"
              onClick={() => onChangeLayout('table')}
              aria-label="Table view"
              title="Table View"
              className={`p-2 transition-colors cursor-pointer ${
                layout === 'table'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-[#39404b] text-gray-300 hover:bg-[#454d5a]'
              }`}
            >
              <Table2 className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            data-testid="yamtrack-export-btn"
            onClick={onExportJson}
            title="Export JSON backup"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#2a2f35] hover:bg-[#39404b] border border-[#39404b] text-xs font-medium text-gray-300 hover:text-white transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Import JSON backup"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#2a2f35] hover:bg-[#39404b] border border-[#39404b] text-xs font-medium text-gray-300 hover:text-white transition-colors cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import</span>
          </button>
          <input
            ref={fileInputRef}
            data-testid="yamtrack-import-input"
            type="file"
            accept="application/json,.json"
            onChange={handleFileSelected}
            className="hidden"
          />
        </div>
      </div>

      {/* Status filter pills */}
      <div
        data-testid="yamtrack-status-filter"
        className="flex items-center gap-2 overflow-x-auto scrollbar-hide pb-1"
        role="group"
        aria-label="Filter by tracking status"
      >
        <button
          type="button"
          data-testid="yamtrack-status-pill-all"
          onClick={() => onChangeStatus('all')}
          className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer border ${
            activeStatus === 'all'
              ? 'bg-indigo-600 border-indigo-500 text-white'
              : 'bg-[#2a2f35] border-[#39404b] text-gray-300 hover:bg-[#39404b] hover:text-white'
          }`}
        >
          All Statuses
        </button>
        {MEDIA_STATUSES.map((status) => {
          const stMeta = MEDIA_STATUS_META[status];
          const active = activeStatus === status;
          return (
            <button
              key={status}
              type="button"
              data-testid={`yamtrack-status-pill-${status}`}
              onClick={() => onChangeStatus(status)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer border ${
                active
                  ? 'bg-indigo-600 border-indigo-500 text-white'
                  : 'bg-[#2a2f35] border-[#39404b] text-gray-300 hover:bg-[#39404b] hover:text-white'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${stMeta.barClass}`} />
              <span>{stMeta.label}</span>
            </button>
          );
        })}
      </div>

      {/* Empty state */}
      {entries.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 px-6 bg-[#2a2f35] rounded-xl border border-[#343a40] text-center">
          <div className="w-14 h-14 rounded-full bg-[#39404b] flex items-center justify-center mb-4">
            <Plus className="w-7 h-7 text-gray-400" />
          </div>
          <h2 className="text-lg font-semibold text-white mb-1">No matching titles found</h2>
          <p className="text-sm text-gray-400 max-w-md mb-5">
            Adjust your media type, status, or search filter, or log a new title to your local Yamtrack library.
          </p>
          <button
            type="button"
            onClick={onOpenAddEntry}
            className="px-4 py-2 rounded-md bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium transition-colors cursor-pointer"
          >
            Add Media Entry
          </button>
        </div>
      ) : layout === 'grid' ? (
        <div className="media-grid">
          {entries.map((entry) => {
            const typeMeta = MEDIA_TYPE_META[entry.mediaType];
            const statusMeta = MEDIA_STATUS_META[entry.status];
            const pct = getProgressPercent(entry);

            return (
              <article
                key={entry.id}
                data-testid={`yamtrack-media-card-${entry.id}`}
                data-media-type={entry.mediaType}
                data-status={entry.status}
                className="bg-[#2a2f35] rounded-lg overflow-hidden shadow-lg border border-[#343a40]/80 hover:border-[#4b5563] transition-all flex flex-col group"
              >
                <div className="relative aspect-[2/3] bg-[#1a1d20] overflow-hidden">
                  <MediaPoster entry={entry} />

                  {/* Top-left Status pill */}
                  <div className="absolute top-2 left-2 bg-gray-950/88 text-white text-[11px] font-medium px-2 py-0.5 rounded-md flex items-center gap-1.5 shadow-md border border-white/10">
                    <span className={`w-2 h-2 rounded-full ${statusMeta.barClass}`} />
                    <span>{statusMeta.label}</span>
                  </div>

                  {/* Top-right Score pill */}
                  {entry.score !== null && (
                    <div className="absolute top-2 right-2 bg-gray-950/88 text-white text-xs font-semibold px-2 py-0.5 rounded-md flex items-center gap-1 shadow-md border border-white/10">
                      <Star className="w-3.5 h-3.5 text-yellow-400 fill-yellow-400" />
                      <span>{entry.score}</span>
                    </div>
                  )}

                  {/* Bottom-left Progress pill */}
                  <div
                    data-testid={`yamtrack-card-progress-${entry.id}`}
                    className="absolute bottom-2 left-2 bg-gray-950/88 text-gray-100 text-[11px] font-medium px-2 py-0.5 rounded-md shadow-md border border-white/10"
                  >
                    {formatProgressLabel(entry)}
                  </div>

                  {/* Bottom-right Repeats */}
                  {entry.repeats > 1 && (
                    <div className="absolute bottom-2 right-2 bg-gray-950/88 text-gray-200 text-[11px] font-medium px-1.5 py-0.5 rounded-md flex items-center gap-1 shadow-md border border-white/10">
                      <Repeat className="w-3 h-3 text-slate-300" />
                      <span>{entry.repeats}</span>
                    </div>
                  )}

                  {/* Hover actions overlay */}
                  <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity flex items-center justify-center gap-2.5">
                    <button
                      type="button"
                      data-testid={`yamtrack-edit-btn-${entry.id}`}
                      onClick={() => onEditEntry(entry)}
                      title={`Edit ${entry.title}`}
                      aria-label={`Edit ${entry.title}`}
                      className="p-2.5 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg transition-transform hover:scale-105 cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      data-testid={`yamtrack-recap-btn-${entry.id}`}
                      onClick={() => onOpenRecap(entry)}
                      title={`Spoiler-free AI recap for ${entry.title}`}
                      aria-label={`Spoiler-free AI recap for ${entry.title}`}
                      className="p-2.5 rounded-full bg-amber-600 hover:bg-amber-500 text-white shadow-lg transition-transform hover:scale-105 cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Card footer */}
                <div className="p-3 flex-1 flex flex-col justify-between gap-2.5">
                  <div>
                    <button
                      type="button"
                      onClick={() => onEditEntry(entry)}
                      className="text-left text-sm font-semibold text-white hover:text-indigo-400 transition-colors line-clamp-1 w-full cursor-pointer"
                      title={entry.title}
                    >
                      {entry.title}
                    </button>
                    <div className="flex items-center justify-between gap-2 mt-1">
                      <span className={`text-[11px] font-medium ${typeMeta.textClass}`}>
                        {typeMeta.label}
                        {entry.year ? ` · ${entry.year}` : ''}
                      </span>
                    </div>
                    {entry.genres.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {entry.genres.slice(0, 2).map((genre) => (
                          <span
                            key={genre}
                            className="text-[10px] px-1.5 py-0.5 rounded bg-[#39404b] text-gray-300"
                          >
                            {genre}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Quick +1 progress bar button */}
                  <button
                    type="button"
                    data-testid={`yamtrack-quick-inc-${entry.id}`}
                    onClick={() => onQuickIncrement(entry.id)}
                    className="w-full py-1.5 px-2.5 rounded-md bg-[#39404b] hover:bg-indigo-600 text-gray-100 hover:text-white text-xs font-semibold transition-colors flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <span>{typeMeta.quickIncrementLabel}</span>
                  </button>
                </div>

                {/* Signature Yamtrack bottom status progress bar */}
                <div className="h-1.5 w-full bg-[#1a1d20]">
                  <div
                    className={`h-full transition-all duration-300 ${statusMeta.barClass}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div
          data-testid="yamtrack-media-table"
          className="bg-[#2a2f35] rounded-xl border border-[#343a40] overflow-hidden"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#23272c] text-xs uppercase tracking-wider text-gray-400 border-b border-[#343a40]">
                <tr>
                  <th className="py-3 px-4">Title</th>
                  <th className="py-3 px-3">Type</th>
                  <th className="py-3 px-3 text-center">Score</th>
                  <th className="py-3 px-3 text-center">Progress</th>
                  <th className="py-3 px-3 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Quick Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#343a40]/70 text-sm">
                {entries.map((entry) => {
                  const typeMeta = MEDIA_TYPE_META[entry.mediaType];
                  const statusMeta = MEDIA_STATUS_META[entry.status];
                  return (
                    <tr
                      key={entry.id}
                      data-testid={`yamtrack-media-row-${entry.id}`}
                      className="hover:bg-[#323841] transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3 min-w-[200px]">
                          <div className="w-9 h-12 rounded overflow-hidden shrink-0 border border-[#39404b]">
                            <MediaPoster entry={entry} compact />
                          </div>
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => onEditEntry(entry)}
                              className="font-semibold text-white hover:text-indigo-400 transition-colors truncate block max-w-[260px] text-left cursor-pointer"
                            >
                              {entry.title}
                            </button>
                            <div className="text-xs text-gray-400 truncate max-w-[260px]">
                              {entry.creator || (entry.year ? String(entry.year) : '—')}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${typeMeta.badgeBgClass}`}
                        >
                          {typeMeta.label}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        {entry.score !== null ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-white">
                            <Star className="w-3.5 h-3.5 text-yellow-400 fill-yellow-400" />
                            {entry.score}
                          </span>
                        ) : (
                          <span className="text-gray-500">—</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-center whitespace-nowrap text-gray-200 tabular-nums">
                        {formatProgressLabel(entry)}
                      </td>
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${statusMeta.pillClass}`}
                        >
                          {statusMeta.label}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            data-testid={`yamtrack-quick-inc-${entry.id}`}
                            onClick={() => onQuickIncrement(entry.id)}
                            className="px-2.5 py-1 rounded bg-[#39404b] hover:bg-indigo-600 text-xs font-semibold text-gray-100 hover:text-white transition-colors cursor-pointer"
                          >
                            {typeMeta.quickIncrementLabel}
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditEntry(entry)}
                            aria-label={`Edit ${entry.title}`}
                            className="p-1.5 rounded bg-[#39404b] hover:bg-[#454d5a] text-gray-200 transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
