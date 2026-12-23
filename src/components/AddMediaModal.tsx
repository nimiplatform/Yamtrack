import { useState } from 'react';
import { Loader2, Plus, Search, X } from 'lucide-react';
import { resolvePosterImageUrl, searchProviderMedia } from '@/core/yamtrack-api';
import {
  YAMTRACK_MEDIA_LABELS,
  YAMTRACK_MEDIA_TYPES,
  YAMTRACK_STATUS_LABELS,
  type TrackMediaInput,
  type YamtrackConnectionInfo,
  type YamtrackMediaType,
  type YamtrackSearchMedia,
  type YamtrackStatusCode,
} from '@/core/yamtrack-types';

interface AddMediaModalProps {
  readonly connection: YamtrackConnectionInfo;
  readonly defaultMediaType: YamtrackMediaType;
  readonly initialQuery?: string;
  readonly busy: boolean;
  readonly error: string | null;
  readonly onClose: () => void;
  readonly onTrack: (mediaType: YamtrackMediaType, input: TrackMediaInput) => Promise<void>;
}

export function AddMediaModal({
  connection,
  defaultMediaType,
  initialQuery = '',
  busy,
  error,
  onClose,
  onTrack,
}: AddMediaModalProps) {
  const [tab, setTab] = useState<'search' | 'manual'>('search');
  const [mediaType, setMediaType] = useState<YamtrackMediaType>(defaultMediaType);
  const [query, setQuery] = useState(initialQuery);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [results, setResults] = useState<readonly YamtrackSearchMedia[]>([]);

  const [manualTitle, setManualTitle] = useState('');
  const [status, setStatus] = useState<YamtrackStatusCode>(0);
  const [score, setScore] = useState('');
  const [progress, setProgress] = useState('0');
  const [notes, setNotes] = useState('');

  const handleSearch = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    setSearchError(null);
    try {
      const page = await searchProviderMedia(connection, mediaType, query.trim(), { limit: 15 });
      setResults(page.results);
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Provider search failed.');
    } finally {
      setSearching(false);
    }
  };

  const handleTrackManual = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!manualTitle.trim()) return;
    const parsedScore = score.trim() === '' ? null : Number(score);
    const parsedProgress = progress.trim() === '' ? 0 : Math.max(0, Math.trunc(Number(progress)));
    await onTrack(mediaType, {
      source: 'manual',
      title: manualTitle.trim(),
      status,
      score: parsedScore !== null && Number.isFinite(parsedScore) ? parsedScore : null,
      progress: Number.isFinite(parsedProgress) ? parsedProgress : 0,
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Track Media on Yamtrack"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-gray-700 bg-[#212529] p-6 text-gray-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-gray-700 pb-4">
          <h2 className="text-lg font-semibold text-white">Track New Media</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-700 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-xl bg-[#1a1d20] p-1">
            <button
              type="button"
              onClick={() => setTab('search')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                tab === 'search' ? 'bg-indigo-600 text-white' : 'text-gray-400'
              }`}
            >
              Search Providers
            </button>
            <button
              type="button"
              onClick={() => setTab('manual')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                tab === 'manual' ? 'bg-indigo-600 text-white' : 'text-gray-400'
              }`}
            >
              Manual Entry
            </button>
          </div>

          <select
            aria-label="Media type"
            value={mediaType}
            onChange={(e) => setMediaType(e.target.value as YamtrackMediaType)}
            className="rounded-xl border border-gray-600 bg-[#1a1d20] px-3 py-1.5 text-xs text-gray-100"
          >
            {YAMTRACK_MEDIA_TYPES.map((mt) => (
              <option key={mt} value={mt}>
                {YAMTRACK_MEDIA_LABELS[mt].label}
              </option>
            ))}
          </select>

          <select
            aria-label="Initial status"
            value={status}
            onChange={(e) => setStatus(Number(e.target.value) as YamtrackStatusCode)}
            className="rounded-xl border border-gray-600 bg-[#1a1d20] px-3 py-1.5 text-xs text-gray-100"
          >
            {([0, 1, 2, 3, 4] as const).map((code) => (
              <option key={code} value={code}>
                {YAMTRACK_STATUS_LABELS[code]}
              </option>
            ))}
          </select>
        </div>

        {error ? (
          <div role="alert" className="mt-4 rounded-xl border border-rose-500/50 bg-rose-950/50 px-3.5 py-2.5 text-sm text-rose-200">
            {error}
          </div>
        ) : null}

        {tab === 'search' ? (
          <div className="mt-4 space-y-4">
            <form onSubmit={handleSearch} className="flex gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  required
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={`Search ${YAMTRACK_MEDIA_LABELS[mediaType].label.toLowerCase()} via server providers...`}
                  className="w-full rounded-xl border border-gray-600 bg-[#1a1d20] py-2 pl-9 pr-3 text-sm text-gray-100 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={searching}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Search
              </button>
            </form>

            {searchError ? (
              <div role="alert" className="rounded-xl border border-rose-500/50 bg-rose-950/50 px-3.5 py-2 text-sm text-rose-200">
                {searchError}
              </div>
            ) : null}

            <div className="space-y-2">
              {results.map((item) => {
                const imgUrl = resolvePosterImageUrl(connection, item.image);
                return (
                  <div
                    key={`${item.source}:${item.media_id}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-gray-700 bg-[#1a1d20] p-3"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {imgUrl ? (
                        <img
                          src={imgUrl}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="h-14 w-10 shrink-0 rounded object-cover bg-gray-800"
                        />
                      ) : (
                        <div className="flex h-14 w-10 shrink-0 items-center justify-center rounded bg-gray-800 text-[10px] text-gray-400">
                          {item.media_type}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-white">{item.title}</p>
                        <p className="text-xs text-gray-400">
                          {item.source.toUpperCase()} &middot; ID: {item.media_id}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void onTrack(item.media_type, {
                          source: item.source,
                          media_id: item.media_id,
                          status,
                        })
                      }
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Track
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <form onSubmit={handleTrackManual} className="mt-4 space-y-4">
            <div>
              <label htmlFor="manual-title" className="block text-sm font-medium text-gray-200">
                Title
              </label>
              <input
                id="manual-title"
                required
                value={manualTitle}
                onChange={(e) => setManualTitle(e.target.value)}
                placeholder="Enter media title"
                className="mt-1 w-full rounded-xl border border-gray-600 bg-[#1a1d20] px-3 py-2 text-sm text-gray-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="manual-score" className="block text-sm font-medium text-gray-200">
                  Score (0–10, optional)
                </label>
                <input
                  id="manual-score"
                  type="number"
                  min={0}
                  max={10}
                  step="0.5"
                  value={score}
                  onChange={(e) => setScore(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-gray-600 bg-[#1a1d20] px-3 py-2 text-sm text-gray-100"
                />
              </div>
              <div>
                <label htmlFor="manual-progress" className="block text-sm font-medium text-gray-200">
                  Progress ({YAMTRACK_MEDIA_LABELS[mediaType].unit})
                </label>
                <input
                  id="manual-progress"
                  type="number"
                  min={0}
                  value={progress}
                  onChange={(e) => setProgress(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-gray-600 bg-[#1a1d20] px-3 py-2 text-sm text-gray-100"
                />
              </div>
            </div>
            <div>
              <label htmlFor="manual-notes" className="block text-sm font-medium text-gray-200">
                Notes (optional)
              </label>
              <textarea
                id="manual-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="mt-1 w-full rounded-xl border border-gray-600 bg-[#1a1d20] px-3 py-2 text-sm text-gray-100"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-gray-600 px-4 py-2 text-sm text-gray-300 hover:bg-gray-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {busy ? 'Saving...' : 'Save to Yamtrack'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
