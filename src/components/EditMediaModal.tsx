import { useState } from 'react';
import { Trash2, X } from 'lucide-react';
import {
  YAMTRACK_STATUS_LABELS,
  type PatchMediaInput,
  type YamtrackListSummary,
  type YamtrackMedia,
  type YamtrackStatusCode,
} from '@/core/yamtrack-types';

interface EditMediaModalProps {
  readonly entry: YamtrackMedia;
  readonly lists: readonly YamtrackListSummary[];
  readonly busy: boolean;
  readonly error: string | null;
  readonly onClose: () => void;
  readonly onSave: (
    entry: YamtrackMedia,
    patch: PatchMediaInput,
    nextListIds: readonly number[],
  ) => Promise<void>;
  readonly onDelete: (entry: YamtrackMedia) => Promise<void>;
}

export function EditMediaModal({
  entry,
  lists,
  busy,
  error,
  onClose,
  onSave,
  onDelete,
}: EditMediaModalProps) {
  const [status, setStatus] = useState<YamtrackStatusCode>(entry.status ?? 0);
  const [score, setScore] = useState(entry.score !== null ? String(entry.score) : '');
  const [progress, setProgress] = useState(entry.progress !== null ? String(entry.progress) : '0');
  const [notes, setNotes] = useState(entry.notes ?? '');
  const [selectedListIds, setSelectedListIds] = useState<number[]>(() =>
    entry.lists.map((l) => l.id),
  );
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const toggleList = (listId: number) => {
    setSelectedListIds((prev) =>
      prev.includes(listId) ? prev.filter((id) => id !== listId) : [...prev, listId],
    );
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const parsedScore = score.trim() === '' ? null : Number(score);
    const parsedProgress = progress.trim() === '' ? null : Math.max(0, Math.trunc(Number(progress)));
    await onSave(
      entry,
      {
        status,
        score: parsedScore !== null && Number.isFinite(parsedScore) ? parsedScore : null,
        progress: parsedProgress !== null && Number.isFinite(parsedProgress) ? parsedProgress : null,
        notes: notes.trim() ? notes.trim() : null,
      },
      selectedListIds,
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Edit ${entry.item.title}`}
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-gray-700 bg-[#212529] p-6 text-gray-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-gray-700 pb-4">
          <div>
            <h2 className="text-lg font-semibold text-white">{entry.item.title}</h2>
            <p className="text-xs text-gray-400">
              {entry.item.media_type} &middot; {entry.item.source} &middot; #{entry.item.media_id}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-700 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="edit-status" className="block text-xs font-medium text-gray-300">
                Status
              </label>
              <select
                id="edit-status"
                value={status}
                onChange={(e) => setStatus(Number(e.target.value) as YamtrackStatusCode)}
                className="mt-1 w-full rounded-xl border border-gray-600 bg-[#1a1d20] px-3 py-2 text-sm text-gray-100"
              >
                {([0, 1, 2, 3, 4] as const).map((code) => (
                  <option key={code} value={code}>
                    {YAMTRACK_STATUS_LABELS[code]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="edit-score" className="block text-xs font-medium text-gray-300">
                Score (0–10)
              </label>
              <input
                id="edit-score"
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
              <label htmlFor="edit-progress" className="block text-xs font-medium text-gray-300">
                Progress
              </label>
              <input
                id="edit-progress"
                type="number"
                min={0}
                value={progress}
                onChange={(e) => setProgress(e.target.value)}
                className="mt-1 w-full rounded-xl border border-gray-600 bg-[#1a1d20] px-3 py-2 text-sm text-gray-100"
              />
            </div>
          </div>

          <div>
            <label htmlFor="edit-notes" className="block text-xs font-medium text-gray-300">
              Personal Notes
            </label>
            <textarea
              id="edit-notes"
              rows={4}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="mt-1 w-full rounded-xl border border-gray-600 bg-[#1a1d20] px-3 py-2 text-sm text-gray-100"
            />
          </div>

          {lists.length > 0 ? (
            <div>
              <span className="block text-xs font-medium text-gray-300">Custom Lists</span>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {lists.map((list) => {
                  const active = selectedListIds.includes(list.id);
                  return (
                    <button
                      key={list.id}
                      type="button"
                      onClick={() => toggleList(list.id)}
                      className={`rounded-lg border px-2.5 py-1 text-xs ${
                        active
                          ? 'border-indigo-500 bg-indigo-600/30 text-indigo-200'
                          : 'border-gray-600 bg-[#1a1d20] text-gray-400'
                      }`}
                    >
                      {list.name}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {error ? (
            <div role="alert" className="rounded-xl border border-rose-500/50 bg-rose-950/50 px-3 py-2 text-sm text-rose-200">
              {error}
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-700 pt-4">
            {confirmingDelete ? (
              <div className="flex items-center gap-2">
                <span className="text-xs text-rose-300">Untrack from server?</span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void onDelete(entry)}
                  className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-500"
                >
                  Confirm Delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(false)}
                  className="rounded-lg border border-gray-600 px-2.5 py-1.5 text-xs text-gray-300"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmingDelete(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs font-medium text-rose-300 hover:bg-rose-950/60"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Untrack
              </button>
            )}

            <div className="flex items-center gap-2">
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
                {busy ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
