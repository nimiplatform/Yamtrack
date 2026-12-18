import { ArrowLeft, FolderPlus, Plus, SlidersHorizontal, Star, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { MEDIA_STATUS_META, MEDIA_TYPE_META } from '../yamtrack/config';
import { formatProgressLabel } from '../yamtrack/library';
import type { CustomList, MediaEntry } from '../yamtrack/types';
import { MediaPoster } from './MediaPoster';

export interface CustomListsViewProps {
  readonly lists: readonly CustomList[];
  readonly entries: readonly MediaEntry[];
  readonly onCreateList: (input: { name: string; description: string; entryIds: string[] }) => void;
  readonly onUpdateList: (
    listId: string,
    input: { name: string; description: string; entryIds: string[] },
  ) => void;
  readonly onDeleteList: (listId: string) => void;
  readonly onToggleEntryInList: (listId: string, entryId: string) => void;
  readonly onEditEntry: (entry: MediaEntry) => void;
}

export function CustomListsView({
  lists,
  entries,
  onCreateList,
  onUpdateList,
  onDeleteList,
  onToggleEntryInList,
  onEditEntry,
}: CustomListsViewProps) {
  const [selectedListId, setSelectedListId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingList, setEditingList] = useState<CustomList | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedEntryIds, setSelectedEntryIds] = useState<string[]>([]);
  const [error, setError] = useState('');

  const entriesById = useMemo(() => {
    const map = new Map<string, MediaEntry>();
    for (const entry of entries) map.set(entry.id, entry);
    return map;
  }, [entries]);

  const activeList = useMemo(
    () => lists.find((list) => list.id === selectedListId) ?? null,
    [lists, selectedListId],
  );

  const openCreateModal = () => {
    setEditingList(null);
    setName('');
    setDescription('');
    setSelectedEntryIds([]);
    setError('');
    setModalOpen(true);
  };

  const openEditModal = (list: CustomList) => {
    setEditingList(list);
    setName(list.name);
    setDescription(list.description);
    setSelectedEntryIds([...list.entryIds]);
    setError('');
    setModalOpen(true);
  };

  const handleSaveList = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Please enter a list name.');
      return;
    }
    if (editingList) {
      onUpdateList(editingList.id, {
        name: trimmedName,
        description: description.trim(),
        entryIds: selectedEntryIds,
      });
    } else {
      onCreateList({
        name: trimmedName,
        description: description.trim(),
        entryIds: selectedEntryIds,
      });
    }
    setModalOpen(false);
  };

  const toggleDraftEntry = (entryId: string) => {
    setSelectedEntryIds((prev) =>
      prev.includes(entryId) ? prev.filter((id) => id !== entryId) : [...prev, entryId],
    );
  };

  if (activeList) {
    const listEntries = activeList.entryIds
      .map((id) => entriesById.get(id))
      .filter((item): item is MediaEntry => Boolean(item));
    const availableToAdd = entries.filter((entry) => !activeList.entryIds.includes(entry.id));
    const scored = listEntries.filter((e) => e.score !== null);
    const avgScore =
      scored.length > 0
        ? Math.round((scored.reduce((acc, e) => acc + (e.score ?? 0), 0) / scored.length) * 10) / 10
        : null;

    return (
      <section data-testid="yamtrack-list-detail" className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => setSelectedListId(null)}
              className="inline-flex items-center gap-1.5 text-sm text-indigo-400 hover:text-indigo-300 mb-1 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>All Custom Lists</span>
            </button>
            <h1 className="text-3xl font-bold text-white">{activeList.name}</h1>
            {activeList.description && <p className="text-sm text-gray-400">{activeList.description}</p>}
            <div className="flex items-center gap-3 text-xs text-gray-400 pt-1">
              <span>{listEntries.length} items</span>
              {avgScore !== null && (
                <span className="inline-flex items-center gap-1 text-yellow-300 font-medium">
                  <Star className="w-3.5 h-3.5 fill-yellow-400 text-yellow-400" />
                  Avg {avgScore} / 10
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => openEditModal(activeList)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#39404b] hover:bg-[#454d5a] text-sm font-medium text-white transition-colors cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>Edit List</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onDeleteList(activeList.id);
                setSelectedListId(null);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-red-700/80 hover:bg-red-700 text-sm font-medium text-white transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Delete</span>
            </button>
          </div>
        </div>

        {listEntries.length === 0 ? (
          <div className="bg-[#2a2f35] border border-[#343a40] rounded-xl p-10 text-center text-gray-400">
            This list has no titles yet. Pick titles below or click Edit List to curate it.
          </div>
        ) : (
          <div className="media-grid">
            {listEntries.map((entry) => {
              const statusMeta = MEDIA_STATUS_META[entry.status];
              return (
                <div
                  key={entry.id}
                  className="bg-[#2a2f35] rounded-lg overflow-hidden border border-[#343a40] flex flex-col"
                >
                  <div className="relative aspect-[2/3]">
                    <MediaPoster entry={entry} />
                    {entry.score !== null && (
                      <div className="absolute top-2 right-2 bg-gray-950/88 text-white text-xs font-semibold px-2 py-0.5 rounded-md flex items-center gap-1">
                        <Star className="w-3.5 h-3.5 text-yellow-400 fill-yellow-400" />
                        <span>{entry.score}</span>
                      </div>
                    )}
                    <div className="absolute bottom-2 left-2 bg-gray-950/88 text-gray-100 text-[11px] px-2 py-0.5 rounded-md">
                      {formatProgressLabel(entry)}
                    </div>
                  </div>
                  <div className="p-3 flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => onEditEntry(entry)}
                      className="text-sm font-semibold text-white hover:text-indigo-400 truncate text-left cursor-pointer"
                    >
                      {entry.title}
                    </button>
                    <div className="flex items-center justify-between text-xs">
                      <span className={statusMeta.textClass}>{statusMeta.label}</span>
                      <button
                        type="button"
                        onClick={() => onToggleEntryInList(activeList.id, entry.id)}
                        className="text-gray-400 hover:text-red-400 transition-colors cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {availableToAdd.length > 0 && (
          <div className="bg-[#2a2f35] border border-[#343a40] rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-semibold text-gray-200">Quick-Add from Your Library</h2>
            <div className="flex flex-wrap gap-2">
              {availableToAdd.slice(0, 12).map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => onToggleEntryInList(activeList.id, entry.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#39404b] hover:bg-indigo-600 text-xs text-gray-200 hover:text-white transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{entry.title}</span>
                  <span className="opacity-70">({MEDIA_TYPE_META[entry.mediaType].label})</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>
    );
  }

  return (
    <section data-testid="yamtrack-lists-view" className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white">Custom Lists</h1>
          <p className="text-sm text-gray-400 mt-1">
            Organize cross-media collections, watchlists, and personal rankings.
          </p>
        </div>

        <button
          type="button"
          data-testid="yamtrack-new-list-btn"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium transition-colors cursor-pointer self-start sm:self-auto"
        >
          <FolderPlus className="w-4 h-4" />
          <span>New List</span>
        </button>
      </div>

      {lists.length === 0 ? (
        <div className="bg-[#2a2f35] rounded-xl border border-[#343a40] py-16 px-6 text-center">
          <h2 className="text-lg font-semibold text-white mb-2">No Lists Created Yet</h2>
          <p className="text-sm text-gray-400 mb-5">
            Create custom lists to group favorites, seasonal queues, or themed marathons.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="px-4 py-2 rounded-md bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium cursor-pointer"
          >
            Create Your First List
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
          {lists.map((list) => {
            const members = list.entryIds
              .map((id) => entriesById.get(id))
              .filter((e): e is MediaEntry => Boolean(e));
            const preview = members.slice(0, 4);

            return (
              <article
                key={list.id}
                data-testid={`yamtrack-list-card-${list.id}`}
                className="bg-[#2a2f35] rounded-xl overflow-hidden border border-[#343a40] hover:border-indigo-500/60 transition-all shadow-lg group flex flex-col"
              >
                <div
                  onClick={() => setSelectedListId(list.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedListId(list.id);
                    }
                  }}
                  className="relative h-44 bg-[#1a1d20] overflow-hidden cursor-pointer"
                >
                  {preview.length > 0 ? (
                    <div className="grid grid-cols-4 h-full">
                      {preview.map((item) => (
                        <div key={item.id} className="h-full overflow-hidden border-r border-black/30 last:border-r-0">
                          <MediaPoster entry={item} compact />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-gray-500 text-xs">
                      Empty collection
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-black/15" />

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openEditModal(list);
                    }}
                    title="Edit list"
                    aria-label={`Edit ${list.name}`}
                    className="absolute top-2.5 right-2.5 p-2 rounded-full bg-black/60 hover:bg-indigo-600 text-white transition-colors cursor-pointer"
                  >
                    <SlidersHorizontal className="w-4 h-4" />
                  </button>

                  <div className="absolute bottom-3.5 left-4 right-4">
                    <h2 className="text-lg font-bold text-white line-clamp-1">{list.name}</h2>
                    {list.description && (
                      <p className="text-xs text-gray-300 line-clamp-2 mt-0.5">{list.description}</p>
                    )}
                  </div>
                </div>

                <div className="px-4 py-3 flex items-center justify-between text-xs text-gray-400">
                  <span>
                    {members.length} {members.length === 1 ? 'item' : 'items'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedListId(list.id)}
                    className="text-indigo-400 hover:text-indigo-300 font-medium cursor-pointer"
                  >
                    Open Collection →
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={editingList ? `Edit ${editingList.name}` : 'Create Custom List'}
            data-testid="yamtrack-list-modal"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-[#2a2f35] border border-[#39404b] rounded-xl shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#39404b]">
              <h2 className="text-lg font-bold text-white">
                {editingList ? 'Edit Custom List' : 'Create Custom List'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close list modal"
                className="p-1.5 rounded-md text-gray-400 hover:text-white hover:bg-[#39404b] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveList} className="p-6 space-y-4">
              {error && (
                <div className="px-3 py-2 rounded-md bg-red-900/50 border border-red-600/60 text-red-200 text-sm">
                  {error}
                </div>
              )}

              <div>
                <label htmlFor="yt-list-name" className="block text-xs font-medium text-gray-300 mb-1.5">
                  List Name *
                </label>
                <input
                  id="yt-list-name"
                  data-testid="yamtrack-list-name-input"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Autumn Watchlist, Top 10 RPGs..."
                  className="w-full px-3 py-2 bg-[#39404b] border border-gray-600 rounded-md text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#4a9eff]"
                />
              </div>

              <div>
                <label htmlFor="yt-list-desc" className="block text-xs font-medium text-gray-300 mb-1.5">
                  Description
                </label>
                <textarea
                  id="yt-list-desc"
                  data-testid="yamtrack-list-desc-input"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="What ties these titles together?"
                  className="w-full px-3 py-2 bg-[#39404b] border border-gray-600 rounded-md text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#4a9eff]"
                />
              </div>

              <div>
                <span className="block text-xs font-medium text-gray-300 mb-2">
                  Select Titles ({selectedEntryIds.length} selected)
                </span>
                <div className="max-h-48 overflow-y-auto bg-[#212529] border border-[#39404b] rounded-md p-2 space-y-1">
                  {entries.map((entry) => {
                    const checked = selectedEntryIds.includes(entry.id);
                    return (
                      <label
                        key={entry.id}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded hover:bg-[#2a2f35] text-sm cursor-pointer"
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleDraftEntry(entry.id)}
                            className="accent-indigo-500 rounded"
                          />
                          <span className="text-gray-200 truncate">{entry.title}</span>
                        </span>
                        <span className={`text-xs shrink-0 ${MEDIA_TYPE_META[entry.mediaType].textClass}`}>
                          {MEDIA_TYPE_META[entry.mediaType].label}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-md bg-[#39404b] hover:bg-[#454d5a] text-gray-200 text-sm font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  data-testid="yamtrack-list-save-btn"
                  className="px-4 py-2 rounded-md bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium cursor-pointer"
                >
                  {editingList ? 'Save Changes' : 'Create List'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
