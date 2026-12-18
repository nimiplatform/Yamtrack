import { Star, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { MEDIA_STATUS_META, MEDIA_TYPE_META, POSTER_THEME_PALETTES } from '../yamtrack/config';
import {
  MEDIA_STATUSES,
  MEDIA_TYPES,
  POSTER_THEMES,
  type CustomList,
  type MediaEntry,
  type MediaStatus,
  type MediaType,
  type PosterTheme,
} from '../yamtrack/types';

export interface EntryModalSavePayload {
  readonly id?: string;
  readonly title: string;
  readonly mediaType: MediaType;
  readonly status: MediaStatus;
  readonly score: number | null;
  readonly progress: number;
  readonly totalProgress: number | null;
  readonly genres: string[];
  readonly year: number | null;
  readonly creator: string;
  readonly startDate: string;
  readonly endDate: string;
  readonly repeats: number;
  readonly notes: string;
  readonly posterTheme: PosterTheme;
  readonly selectedListIds: string[];
}

export interface EntryModalProps {
  readonly open: boolean;
  readonly editingEntry: MediaEntry | null;
  readonly defaultMediaType: MediaType;
  readonly lists: readonly CustomList[];
  readonly onClose: () => void;
  readonly onSave: (payload: EntryModalSavePayload) => void;
  readonly onDelete: (entryId: string) => void;
}

export function EntryModal({
  open,
  editingEntry,
  defaultMediaType,
  lists,
  onClose,
  onSave,
  onDelete,
}: EntryModalProps) {
  const [title, setTitle] = useState('');
  const [mediaType, setMediaType] = useState<MediaType>(defaultMediaType);
  const [status, setStatus] = useState<MediaStatus>('in_progress');
  const [score, setScore] = useState<number | null>(null);
  const [progress, setProgress] = useState('0');
  const [totalProgress, setTotalProgress] = useState('');
  const [year, setYear] = useState('');
  const [creator, setCreator] = useState('');
  const [genresText, setGenresText] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [repeats, setRepeats] = useState('0');
  const [notes, setNotes] = useState('');
  const [posterTheme, setPosterTheme] = useState<PosterTheme>('obsidian');
  const [selectedListIds, setSelectedListIds] = useState<string[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingEntry) {
      setTitle(editingEntry.title);
      setMediaType(editingEntry.mediaType);
      setStatus(editingEntry.status);
      setScore(editingEntry.score);
      setProgress(String(editingEntry.progress));
      setTotalProgress(editingEntry.totalProgress !== null ? String(editingEntry.totalProgress) : '');
      setYear(editingEntry.year !== null ? String(editingEntry.year) : '');
      setCreator(editingEntry.creator);
      setGenresText(editingEntry.genres.join(', '));
      setStartDate(editingEntry.startDate);
      setEndDate(editingEntry.endDate);
      setRepeats(String(editingEntry.repeats));
      setNotes(editingEntry.notes);
      setPosterTheme(editingEntry.posterTheme);
      setSelectedListIds(
        lists.filter((list) => list.entryIds.includes(editingEntry.id)).map((list) => list.id),
      );
    } else {
      setTitle('');
      setMediaType(defaultMediaType);
      setStatus('planned');
      setScore(null);
      setProgress('0');
      setTotalProgress('');
      setYear(String(new Date().getFullYear()));
      setCreator('');
      setGenresText('');
      setStartDate('');
      setEndDate('');
      setRepeats('0');
      setNotes('');
      setPosterTheme(MEDIA_TYPE_META[defaultMediaType].defaultPosterTheme);
      setSelectedListIds([]);
    }
  }, [open, editingEntry, defaultMediaType, lists]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const meta = MEDIA_TYPE_META[mediaType];

  const handleToggleList = (listId: string) => {
    setSelectedListIds((prev) =>
      prev.includes(listId) ? prev.filter((id) => id !== listId) : [...prev, listId],
    );
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const cleanedTitle = title.trim();
    if (!cleanedTitle) {
      setError('Please enter a title.');
      return;
    }

    const parsedProgress = Math.max(0, Number.parseFloat(progress) || 0);
    const parsedTotalRaw = totalProgress.trim() ? Number.parseFloat(totalProgress) : NaN;
    const parsedTotal =
      Number.isFinite(parsedTotalRaw) && parsedTotalRaw > 0
        ? Math.round(parsedTotalRaw * 10) / 10
        : null;

    const parsedYearRaw = year.trim() ? Number.parseInt(year, 10) : NaN;
    const parsedYear =
      Number.isInteger(parsedYearRaw) && parsedYearRaw >= 1880 && parsedYearRaw <= 2100
        ? parsedYearRaw
        : null;

    const parsedRepeats = Math.max(0, Number.parseInt(repeats, 10) || 0);

    const genres = Array.from(
      new Set(
        genresText
          .split(',')
          .map((g) => g.trim())
          .filter(Boolean),
      ),
    ).slice(0, 8);

    const effectiveProgress =
      status === 'completed' && parsedTotal && parsedProgress < parsedTotal
        ? parsedTotal
        : Math.round(parsedProgress * 10) / 10;

    onSave({
      ...(editingEntry ? { id: editingEntry.id } : {}),
      title: cleanedTitle,
      mediaType,
      status,
      score,
      progress: effectiveProgress,
      totalProgress: parsedTotal,
      genres,
      year: parsedYear,
      creator: creator.trim(),
      startDate: startDate.trim(),
      endDate: endDate.trim(),
      repeats: status === 'completed' ? Math.max(1, parsedRepeats) : parsedRepeats,
      notes: notes.trim(),
      posterTheme,
      selectedListIds,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={editingEntry ? `Edit ${editingEntry.title}` : 'Add Media Entry'}
        data-testid="yamtrack-entry-modal"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-[#2a2f35] border border-[#39404b] rounded-xl shadow-2xl max-h-[90vh] flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#39404b]">
          <h2 className="text-xl font-bold text-white truncate">
            {editingEntry ? `Track · ${editingEntry.title}` : 'Add Media Entry'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-md text-gray-400 hover:text-white hover:bg-[#39404b] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5">
          {error && (
            <div className="px-3.5 py-2.5 rounded-md bg-red-900/50 border border-red-600/60 text-red-200 text-sm">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="yt-title" className="block text-xs font-medium text-gray-300 mb-1.5">
                Title *
              </label>
              <input
                id="yt-title"
                data-testid="yamtrack-entry-title-input"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Arrival, Vinland Saga, Outer Wilds..."
                className="w-full px-3 py-2 bg-[#39404b] border border-gray-600 rounded-md text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#4a9eff]"
              />
            </div>

            <div>
              <label htmlFor="yt-type" className="block text-xs font-medium text-gray-300 mb-1.5">
                Media Type
              </label>
              <select
                id="yt-type"
                data-testid="yamtrack-entry-type-select"
                value={mediaType}
                onChange={(e) => {
                  const next = e.target.value as MediaType;
                  setMediaType(next);
                  if (!editingEntry) {
                    setPosterTheme(MEDIA_TYPE_META[next].defaultPosterTheme);
                  }
                }}
                className="w-full px-3 py-2 bg-[#39404b] border border-gray-600 rounded-md text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#4a9eff]"
              >
                {MEDIA_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {MEDIA_TYPE_META[type].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="yt-status" className="block text-xs font-medium text-gray-300 mb-1.5">
                Status
              </label>
              <select
                id="yt-status"
                data-testid="yamtrack-entry-status-select"
                value={status}
                onChange={(e) => setStatus(e.target.value as MediaStatus)}
                className="w-full px-3 py-2 bg-[#39404b] border border-gray-600 rounded-md text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#4a9eff]"
              >
                {MEDIA_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {MEDIA_STATUS_META[st].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="yt-progress" className="block text-xs font-medium text-gray-300 mb-1.5">
                Progress ({meta.unitPlural})
              </label>
              <input
                id="yt-progress"
                data-testid="yamtrack-entry-progress-input"
                type="number"
                min="0"
                step={mediaType === 'game' ? '0.5' : '1'}
                value={progress}
                onChange={(e) => setProgress(e.target.value)}
                className="w-full px-3 py-2 bg-[#39404b] border border-gray-600 rounded-md text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#4a9eff]"
              />
            </div>

            <div>
              <label htmlFor="yt-total" className="block text-xs font-medium text-gray-300 mb-1.5">
                Total ({meta.unitPlural})
              </label>
              <input
                id="yt-total"
                data-testid="yamtrack-entry-total-input"
                type="number"
                min="1"
                step="1"
                value={totalProgress}
                onChange={(e) => setTotalProgress(e.target.value)}
                placeholder="Optional"
                className="w-full px-3 py-2 bg-[#39404b] border border-gray-600 rounded-md text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#4a9eff]"
              />
            </div>
          </div>

          {/* 1-10 Score selector */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-medium text-gray-300 flex items-center gap-1.5">
                <Star className="w-3.5 h-3.5 text-yellow-400 fill-yellow-400" />
                <span>Score (1–10)</span>
              </span>
              {score !== null && (
                <button
                  type="button"
                  data-testid="yamtrack-entry-score-clear"
                  onClick={() => setScore(null)}
                  className="text-xs text-gray-400 hover:text-white cursor-pointer"
                >
                  Clear rating
                </button>
              )}
            </div>
            <div className="grid grid-cols-10 gap-1.5">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((val) => {
                const active = score === val;
                return (
                  <button
                    key={val}
                    type="button"
                    data-testid={`yamtrack-entry-score-${val}`}
                    onClick={() => setScore(val)}
                    className={`py-2 rounded-md text-sm font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-indigo-600 text-white ring-2 ring-indigo-400/70'
                        : 'bg-[#39404b] text-gray-300 hover:bg-[#454d5a] hover:text-white'
                    }`}
                  >
                    {val}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="yt-year" className="block text-xs font-medium text-gray-300 mb-1.5">
                Release Year
              </label>
              <input
                id="yt-year"
                data-testid="yamtrack-entry-year-input"
                type="number"
                min="1880"
                max="2100"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                placeholder="2024"
                className="w-full px-3 py-2 bg-[#39404b] border border-gray-600 rounded-md text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#4a9eff]"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="yt-creator" className="block text-xs font-medium text-gray-300 mb-1.5">
                Creator / Studio / Author
              </label>
              <input
                id="yt-creator"
                data-testid="yamtrack-entry-creator-input"
                type="text"
                value={creator}
                onChange={(e) => setCreator(e.target.value)}
                placeholder={meta.creatorPlaceholder}
                className="w-full px-3 py-2 bg-[#39404b] border border-gray-600 rounded-md text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#4a9eff]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="yt-genres" className="block text-xs font-medium text-gray-300 mb-1.5">
                Genres (comma-separated)
              </label>
              <input
                id="yt-genres"
                data-testid="yamtrack-entry-genres-input"
                type="text"
                value={genresText}
                onChange={(e) => setGenresText(e.target.value)}
                placeholder="Sci-Fi, Mystery, Drama"
                className="w-full px-3 py-2 bg-[#39404b] border border-gray-600 rounded-md text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#4a9eff]"
              />
            </div>

            <div>
              <label htmlFor="yt-repeats" className="block text-xs font-medium text-gray-300 mb-1.5">
                Repeats
              </label>
              <input
                id="yt-repeats"
                type="number"
                min="0"
                value={repeats}
                onChange={(e) => setRepeats(e.target.value)}
                className="w-full px-3 py-2 bg-[#39404b] border border-gray-600 rounded-md text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#4a9eff]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="yt-start-date" className="block text-xs font-medium text-gray-300 mb-1.5">
                Start Date
              </label>
              <input
                id="yt-start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 bg-[#39404b] border border-gray-600 rounded-md text-white text-sm scheme-dark focus:outline-none focus:ring-2 focus:ring-[#4a9eff]"
              />
            </div>
            <div>
              <label htmlFor="yt-end-date" className="block text-xs font-medium text-gray-300 mb-1.5">
                End Date
              </label>
              <input
                id="yt-end-date"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 bg-[#39404b] border border-gray-600 rounded-md text-white text-sm scheme-dark focus:outline-none focus:ring-2 focus:ring-[#4a9eff]"
              />
            </div>
          </div>

          {/* Poster theme palette */}
          <div>
            <span className="block text-xs font-medium text-gray-300 mb-2">Poster Palette</span>
            <div className="flex flex-wrap gap-2">
              {POSTER_THEMES.map((themeKey) => {
                const palette = POSTER_THEME_PALETTES[themeKey];
                const selected = posterTheme === themeKey;
                return (
                  <button
                    key={themeKey}
                    type="button"
                    onClick={() => setPosterTheme(themeKey)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs transition-all cursor-pointer border ${
                      selected
                        ? 'bg-[#39404b] border-indigo-400 text-white font-medium'
                        : 'bg-[#212529] border-[#39404b] text-gray-400 hover:text-white'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: palette.accent }}
                    />
                    <span>{palette.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom lists membership */}
          {lists.length > 0 && (
            <div>
              <span className="block text-xs font-medium text-gray-300 mb-2">Custom Lists</span>
              <div className="flex flex-wrap gap-2">
                {lists.map((list) => {
                  const checked = selectedListIds.includes(list.id);
                  return (
                    <button
                      key={list.id}
                      type="button"
                      onClick={() => handleToggleList(list.id)}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                        checked
                          ? 'bg-indigo-600/25 border-indigo-500 text-indigo-200'
                          : 'bg-[#212529] border-[#39404b] text-gray-400 hover:text-white'
                      }`}
                    >
                      {checked ? '✓ ' : '+ '}
                      {list.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <label htmlFor="yt-notes" className="block text-xs font-medium text-gray-300 mb-1.5">
              Personal Notes
            </label>
            <textarea
              id="yt-notes"
              data-testid="yamtrack-entry-notes-input"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Favorite scenes, bookmark notes, impressions..."
              className="w-full px-3 py-2 bg-[#39404b] border border-gray-600 rounded-md text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#4a9eff]"
            />
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-[#39404b]">
            {editingEntry ? (
              <button
                type="button"
                data-testid="yamtrack-entry-delete-btn"
                onClick={() => onDelete(editingEntry.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-red-700/80 hover:bg-red-700 text-white text-sm font-medium transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete</span>
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-md bg-[#39404b] hover:bg-[#454d5a] text-gray-200 text-sm font-medium transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                data-testid="yamtrack-entry-save-btn"
                className="px-4 py-2 rounded-md bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium transition-colors cursor-pointer"
              >
                {editingEntry ? 'Update Entry' : 'Add Entry'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
