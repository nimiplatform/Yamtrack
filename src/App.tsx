import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Calendar,
  Edit3,
  Film,
  List,
  Loader2,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import {
  addMediaToList,
  createCustomList,
  deleteCustomList,
  deleteMedia,
  getCalendarEvents,
  getStatistics,
  listCustomLists,
  listMedia,
  removeMediaFromList,
  resolvePosterImageUrl,
  trackMedia,
  updateMedia,
} from '@/core/yamtrack-api';
import {
  YAMTRACK_MEDIA_LABELS,
  YAMTRACK_MEDIA_TYPES,
  YAMTRACK_STATUS_LABELS,
  type PatchMediaInput,
  type TrackMediaInput,
  type YamtrackCalendarEvent,
  type YamtrackConnectionInfo,
  type YamtrackListSummary,
  type YamtrackMedia,
  type YamtrackMediaType,
  type YamtrackReconnectHint,
  type YamtrackStatistics,
  type YamtrackStatusCode,
} from '@/core/yamtrack-types';
import { attachPassiveNimiLifecycle } from '@/nimi/runtime';
import { AddMediaModal } from './components/AddMediaModal';
import { AiCuratorDrawer, type AiCuratorViewState } from './components/AiCuratorDrawer';
import { ConnectScreen } from './components/ConnectScreen';
import { EditMediaModal } from './components/EditMediaModal';

type MainTab = 'library' | 'lists' | 'stats';

const INITIAL_CURATOR_STATE: AiCuratorViewState = {
  mode: 'taste-picks',
  prompt: '',
  outputText: '',
  outputAccountEpoch: null,
  recapEntry: null,
  statusMessage: null,
};

const STATUS_STYLE: Record<YamtrackStatusCode, string> = {
  0: 'bg-sky-500/20 text-sky-300 border-sky-500/30',
  1: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30',
  2: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
  3: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  4: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
};

export function App() {
  const host = typeof window !== 'undefined' ? window.yamtrackNimiHost : undefined;

  const [booting, setBooting] = useState(true);
  const [connection, setConnection] = useState<YamtrackConnectionInfo | null>(null);
  const [reconnectHint, setReconnectHint] = useState<YamtrackReconnectHint | null>(null);

  const [activeTab, setActiveTab] = useState<MainTab>('library');
  const [mediaType, setMediaType] = useState<YamtrackMediaType | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<YamtrackStatusCode | 'all'>('all');
  const [search, setSearch] = useState('');

  const [entries, setEntries] = useState<readonly YamtrackMedia[]>([]);
  const [totalEntries, setTotalEntries] = useState(0);
  const [loadingMedia, setLoadingMedia] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);

  const [lists, setLists] = useState<readonly YamtrackListSummary[]>([]);
  const [newListName, setNewListName] = useState('');
  const [newListDesc, setNewListDesc] = useState('');
  const [creatingList, setCreatingList] = useState(false);

  const [stats, setStats] = useState<YamtrackStatistics | null>(null);
  const [calendarEvents, setCalendarEvents] = useState<readonly YamtrackCalendarEvent[]>([]);

  const [addOpen, setAddOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<YamtrackMedia | null>(null);
  const [modalBusy, setModalBusy] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const [curatorOpen, setCuratorOpen] = useState(false);
  const [curatorState, setCuratorState] = useState<AiCuratorViewState>(INITIAL_CURATOR_STATE);

  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => setToast(message), []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Hard-cut App Shell 0.28.0 lifecycle observer:
  // Clears AI curator drafts/outputs on true sign-out, revocation, or account switch;
  // preserves connected Yamtrack workspace across same-view transient disconnects.
  useEffect(() => {
    return attachPassiveNimiLifecycle({
      onAccountSessionCleared: () => {
        setCuratorState(INITIAL_CURATOR_STATE);
      },
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function boot() {
      if (!host) {
        setBooting(false);
        return;
      }
      try {
        const [conn, hint] = await Promise.all([
          host.getConnection(),
          host.getReconnectHint(),
        ]);
        if (cancelled) return;
        setConnection(conn);
        setReconnectHint(hint);
      } finally {
        if (!cancelled) setBooting(false);
      }
    }
    void boot();
    return () => {
      cancelled = true;
    };
  }, [host]);

  const loadLibrary = useCallback(
    async (
      conn: YamtrackConnectionInfo,
      opts: {
        mediaType: YamtrackMediaType | 'all';
        status: YamtrackStatusCode | 'all';
        search: string;
        offset?: number;
      },
    ) => {
      setLoadingMedia(true);
      setMediaError(null);
      try {
        const page = await listMedia(conn, {
          mediaType: opts.mediaType,
          status: opts.status,
          search: opts.search,
          limit: 30,
          offset: opts.offset ?? 0,
        });
        setEntries((prev) => (opts.offset && opts.offset > 0 ? [...prev, ...page.results] : page.results));
        setTotalEntries(page.pagination.total);
      } catch (err) {
        setMediaError(err instanceof Error ? err.message : 'Failed to load media from Yamtrack.');
      } finally {
        setLoadingMedia(false);
      }
    },
    [],
  );

  const loadAuxData = useCallback(async (conn: YamtrackConnectionInfo) => {
    const [listsRes, statsRes, calRes] = await Promise.all([
      listCustomLists(conn, { limit: 50 }).catch(() => null),
      getStatistics(conn).catch(() => null),
      getCalendarEvents(conn, { limit: 15 }).catch(() => null),
    ]);
    if (listsRes) setLists(listsRes.results);
    if (statsRes) setStats(statsRes);
    if (calRes) setCalendarEvents(calRes.results);
  }, []);

  useEffect(() => {
    if (!connection) {
      setEntries([]);
      setTotalEntries(0);
      setLists([]);
      setStats(null);
      setCalendarEvents([]);
      return;
    }
    void loadLibrary(connection, { mediaType, status: statusFilter, search });
  }, [connection, mediaType, statusFilter, search, loadLibrary]);

  useEffect(() => {
    if (!connection) return;
    void loadAuxData(connection);
  }, [connection, loadAuxData]);

  const handleDisconnect = async () => {
    if (!host) return;
    await host.disconnect();
    setConnection(null);
    setReconnectHint(null);
    setCuratorOpen(false);
    setCuratorState(INITIAL_CURATOR_STATE);
  };

  const handleQuickIncrement = async (entry: YamtrackMedia) => {
    if (!connection) return;
    const nextProgress = (entry.progress ?? 0) + 1;
    try {
      const updated = await updateMedia(
        connection,
        {
          mediaType: entry.item.media_type,
          source: entry.item.source,
          mediaId: entry.item.media_id,
        },
        {
          progress: nextProgress,
          ...(entry.status === 0 ? { status: 1 } : {}),
        },
      );
      setEntries((prev) =>
        prev.map((item) =>
          item.item.media_id === entry.item.media_id && item.item.source === entry.item.source
            ? updated
            : item,
        ),
      );
      showToast(`${entry.item.title} · progress updated to ${nextProgress}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to increment progress.');
    }
  };

  const handleTrackNew = async (targetType: YamtrackMediaType, input: TrackMediaInput) => {
    if (!connection) return;
    setModalBusy(true);
    setModalError(null);
    try {
      await trackMedia(connection, targetType, input);
      setAddOpen(false);
      showToast('Added title to Yamtrack server.');
      await loadLibrary(connection, { mediaType, status: statusFilter, search });
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to track media.');
    } finally {
      setModalBusy(false);
    }
  };

  const handleSaveEdit = async (
    entry: YamtrackMedia,
    patch: PatchMediaInput,
    nextListIds: readonly number[],
  ) => {
    if (!connection) return;
    setModalBusy(true);
    setModalError(null);
    try {
      const identity = {
        mediaType: entry.item.media_type,
        source: entry.item.source,
        mediaId: entry.item.media_id,
      };
      await updateMedia(connection, identity, patch);

      const currentIds = new Set(entry.lists.map((l) => l.id));
      const desiredIds = new Set(nextListIds);
      for (const id of desiredIds) {
        if (!currentIds.has(id)) {
          await addMediaToList(connection, identity, id);
        }
      }
      for (const id of currentIds) {
        if (!desiredIds.has(id)) {
          await removeMediaFromList(connection, identity, id);
        }
      }

      setEditingEntry(null);
      showToast(`Saved "${entry.item.title}" to Yamtrack server.`);
      await Promise.all([
        loadLibrary(connection, { mediaType, status: statusFilter, search }),
        loadAuxData(connection),
      ]);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to update media.');
    } finally {
      setModalBusy(false);
    }
  };

  const handleDeleteEntry = async (entry: YamtrackMedia) => {
    if (!connection) return;
    setModalBusy(true);
    setModalError(null);
    try {
      await deleteMedia(connection, {
        mediaType: entry.item.media_type,
        source: entry.item.source,
        mediaId: entry.item.media_id,
      });
      setEditingEntry(null);
      showToast(`Removed "${entry.item.title}" from Yamtrack.`);
      await loadLibrary(connection, { mediaType, status: statusFilter, search });
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to untrack media.');
    } finally {
      setModalBusy(false);
    }
  };

  const handleCreateList = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!connection || !newListName.trim()) return;
    setCreatingList(true);
    try {
      await createCustomList(connection, {
        name: newListName.trim(),
        description: newListDesc.trim() || undefined,
      });
      setNewListName('');
      setNewListDesc('');
      showToast('Created custom list on Yamtrack.');
      await loadAuxData(connection);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create list.');
    } finally {
      setCreatingList(false);
    }
  };

  const handleDeleteList = async (listId: number, name: string) => {
    if (!connection) return;
    try {
      await deleteCustomList(connection, listId);
      showToast(`Deleted list "${name}"`);
      await loadAuxData(connection);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete list.');
    }
  };

  const handleAppendRecapToEntry = async (entry: YamtrackMedia, recapText: string) => {
    if (!connection) return;
    const combined = entry.notes?.trim()
      ? `${entry.notes.trim()}\n\n[AI Recap]\n${recapText}`
      : `[AI Recap]\n${recapText}`;
    await updateMedia(
      connection,
      {
        mediaType: entry.item.media_type,
        source: entry.item.source,
        mediaId: entry.item.media_id,
      },
      { notes: combined },
    );
    showToast(`Saved recap to "${entry.item.title}" notes.`);
    await loadLibrary(connection, { mediaType, status: statusFilter, search });
  };

  if (booting) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#1a1d20] text-gray-300">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-400" />
        Loading Yamtrack Companion...
      </div>
    );
  }

  if (!connection) {
    return (
      <ConnectScreen
        host={host}
        reconnectHint={reconnectHint}
        onConnected={(conn) => {
          setConnection(conn);
          setReconnectHint(null);
        }}
      />
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#1a1d20] text-gray-100">
      <header className="sticky top-0 z-30 border-b border-gray-800 bg-[#212529]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <Film className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-semibold text-white">Yamtrack Companion</h1>
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                  {connection.serverLabel}
                </span>
                {connection.sessionOnly ? (
                  <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-300">
                    Session-only token
                  </span>
                ) : null}
              </div>
              <p className="text-xs text-gray-400">
                Server v{connection.serverVersion} &middot; {totalEntries} matching item(s)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl bg-[#1a1d20] p-1 text-xs">
              <button
                type="button"
                onClick={() => setActiveTab('library')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium ${
                  activeTab === 'library' ? 'bg-indigo-600 text-white' : 'text-gray-400'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" />
                Library
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('lists')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium ${
                  activeTab === 'lists' ? 'bg-indigo-600 text-white' : 'text-gray-400'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                Lists ({lists.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('stats')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium ${
                  activeTab === 'stats' ? 'bg-indigo-600 text-white' : 'text-gray-400'
                }`}
              >
                <BarChart3 className="h-3.5 w-3.5" />
                Stats &amp; Calendar
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setModalError(null);
                setAddOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-500"
            >
              <Plus className="h-4 w-4" />
              Track Media
            </button>
            <button
              type="button"
              onClick={() => {
                void loadLibrary(connection, { mediaType, status: statusFilter, search });
                void loadAuxData(connection);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-gray-700 bg-[#2a2f35] px-3 py-2 text-sm text-gray-200 hover:bg-[#343a40]"
            >
              <RefreshCw className={`h-4 w-4 ${loadingMedia ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => setCuratorOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/40 bg-indigo-500/15 px-3 py-2 text-sm font-medium text-indigo-200 hover:bg-indigo-500/25"
            >
              <Sparkles className="h-4 w-4" />
              AI Curator
            </button>
            <button
              type="button"
              onClick={() => void handleDisconnect()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-gray-700 bg-[#2a2f35] px-3 py-2 text-sm text-gray-300 hover:bg-rose-950/60 hover:text-rose-200"
            >
              <LogOut className="h-4 w-4" />
              Disconnect
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        {activeTab === 'library' ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setMediaType('all')}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                    mediaType === 'all'
                      ? 'bg-indigo-600 text-white'
                      : 'border border-gray-700 bg-[#212529] text-gray-300'
                  }`}
                >
                  All
                </button>
                {YAMTRACK_MEDIA_TYPES.map((mt) => (
                  <button
                    key={mt}
                    type="button"
                    onClick={() => setMediaType(mt)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                      mediaType === mt
                        ? 'bg-indigo-600 text-white'
                        : 'border border-gray-700 bg-[#212529] text-gray-300'
                    }`}
                  >
                    {YAMTRACK_MEDIA_LABELS[mt].label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filter by status"
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(
                      e.target.value === 'all' ? 'all' : (Number(e.target.value) as YamtrackStatusCode),
                    )
                  }
                  className="rounded-xl border border-gray-700 bg-[#212529] px-3 py-1.5 text-xs text-gray-100"
                >
                  <option value="all">All Statuses</option>
                  {([0, 1, 2, 3, 4] as const).map((code) => (
                    <option key={code} value={code}>
                      {YAMTRACK_STATUS_LABELS[code]}
                    </option>
                  ))}
                </select>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter title..."
                    className="w-48 rounded-xl border border-gray-700 bg-[#212529] py-1.5 pl-8 pr-3 text-xs text-gray-100 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {mediaError ? (
              <div role="alert" className="rounded-xl border border-rose-500/50 bg-rose-950/50 p-4 text-sm text-rose-200">
                {mediaError}
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {entries.map((entry) => {
                const poster = resolvePosterImageUrl(connection, entry.item.image);
                const statusCode = entry.status ?? 0;
                return (
                  <article
                    key={`${entry.item.media_type}:${entry.item.source}:${entry.item.media_id}`}
                    className="flex gap-3.5 rounded-2xl border border-gray-800 bg-[#212529] p-3.5 shadow-sm"
                  >
                    {poster ? (
                      <img
                        src={poster}
                        alt={entry.item.title}
                        referrerPolicy="no-referrer"
                        className="h-32 w-22 shrink-0 rounded-xl object-cover bg-gray-800"
                      />
                    ) : (
                      <div className="flex h-32 w-22 shrink-0 items-center justify-center rounded-xl bg-gray-800 text-xs uppercase text-gray-400">
                        {entry.item.media_type}
                      </div>
                    )}

                    <div className="flex min-w-0 flex-1 flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h2 className="line-clamp-2 text-sm font-semibold text-white">
                            {entry.item.title}
                          </h2>
                          {entry.score !== null ? (
                            <span className="inline-flex shrink-0 items-center gap-0.5 rounded-md bg-amber-500/15 px-1.5 py-0.5 text-xs font-semibold text-amber-300">
                              <Star className="h-3 w-3 fill-current" />
                              {entry.score}
                            </span>
                          ) : null}
                        </div>

                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${STATUS_STYLE[statusCode]}`}
                          >
                            {YAMTRACK_STATUS_LABELS[statusCode]}
                          </span>
                          <span className="rounded-md bg-gray-800 px-2 py-0.5 text-[11px] uppercase text-gray-400">
                            {entry.item.media_type}
                          </span>
                          <span className="text-[11px] text-gray-400">
                            Progress: {entry.progress ?? 0}
                          </span>
                        </div>

                        {entry.notes ? (
                          <p className="mt-1.5 line-clamp-2 text-xs text-gray-400">{entry.notes}</p>
                        ) : null}
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleQuickIncrement(entry)}
                          className="rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-indigo-500"
                        >
                          +1 Progress
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setModalError(null);
                            setEditingEntry(entry);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-gray-700 bg-[#2a2f35] px-2.5 py-1 text-xs text-gray-200 hover:bg-gray-700"
                        >
                          <Edit3 className="h-3 w-3" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCuratorState((prev) => ({
                              ...prev,
                              mode: 'spoiler-free-recap',
                              recapEntry: entry,
                              outputText: '',
                              outputAccountEpoch: null,
                            }));
                            setCuratorOpen(true);
                          }}
                          className="rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1 text-xs text-indigo-300 hover:bg-indigo-500/20"
                        >
                          Recap
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {!loadingMedia && entries.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-gray-700 bg-[#212529] p-10 text-center text-sm text-gray-400">
                No tracked entries match this filter on {connection.serverLabel}. Click{' '}
                <strong>Track Media</strong> to search providers or add a title.
              </div>
            ) : null}

            {entries.length < totalEntries ? (
              <div className="flex justify-center">
                <button
                  type="button"
                  disabled={loadingMedia}
                  onClick={() =>
                    void loadLibrary(connection, {
                      mediaType,
                      status: statusFilter,
                      search,
                      offset: entries.length,
                    })
                  }
                  className="rounded-xl border border-gray-700 bg-[#212529] px-4 py-2 text-xs font-medium text-gray-200 hover:bg-gray-800"
                >
                  Load More ({entries.length} / {totalEntries})
                </button>
              </div>
            ) : null}
          </div>
        ) : activeTab === 'lists' ? (
          <div className="space-y-5">
            <form
              onSubmit={handleCreateList}
              className="flex flex-wrap gap-2 rounded-2xl border border-gray-800 bg-[#212529] p-4"
            >
              <input
                type="text"
                required
                placeholder="New custom list name"
                value={newListName}
                onChange={(e) => setNewListName(e.target.value)}
                className="min-w-[200px] flex-1 rounded-xl border border-gray-700 bg-[#1a1d20] px-3 py-2 text-sm text-gray-100"
              />
              <input
                type="text"
                placeholder="Description (optional)"
                value={newListDesc}
                onChange={(e) => setNewListDesc(e.target.value)}
                className="min-w-[200px] flex-1 rounded-xl border border-gray-700 bg-[#1a1d20] px-3 py-2 text-sm text-gray-100"
              />
              <button
                type="submit"
                disabled={creatingList}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {creatingList ? 'Creating...' : 'Create List'}
              </button>
            </form>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {lists.map((list) => (
                <div
                  key={list.id}
                  className="flex flex-col justify-between rounded-2xl border border-gray-800 bg-[#212529] p-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-semibold text-white">{list.name}</h3>
                      <span className="rounded-md bg-gray-800 px-2 py-0.5 text-xs text-gray-300">
                        {list.items_count} item(s)
                      </span>
                    </div>
                    {list.description ? (
                      <p className="mt-1 text-xs text-gray-400">{list.description}</p>
                    ) : null}
                  </div>
                  <div className="mt-4 flex items-center justify-between text-xs text-gray-500">
                    <span>Owner: {list.owner.username}</span>
                    <button
                      type="button"
                      onClick={() => void handleDeleteList(list.id, list.name)}
                      className="inline-flex items-center gap-1 text-rose-400 hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <section className="rounded-2xl border border-gray-800 bg-[#212529] p-5">
              <h2 className="mb-3 text-sm font-semibold text-white">Server Media Statistics</h2>
              {stats ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {Object.entries(stats.media_count ?? {}).map(([key, count]) => (
                    <div key={key} className="rounded-xl border border-gray-700 bg-[#1a1d20] p-3">
                      <p className="text-xs uppercase text-gray-400">{key}</p>
                      <p className="mt-1 text-xl font-semibold text-white">{String(count)}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-gray-400">No statistics returned by server.</p>
              )}
            </section>

            <section className="rounded-2xl border border-gray-800 bg-[#212529] p-5">
              <div className="mb-3 flex items-center gap-2">
                <Calendar className="h-4 w-4 text-indigo-400" />
                <h2 className="text-sm font-semibold text-white">Upcoming Release Calendar</h2>
              </div>
              {calendarEvents.length === 0 ? (
                <p className="text-sm text-gray-400">No upcoming release events.</p>
              ) : (
                <ul className="divide-y divide-gray-800 text-xs">
                  {calendarEvents.map((ev) => (
                    <li key={ev.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div>
                        <p className="font-medium text-white">{ev.item.title}</p>
                        <p className="text-gray-400">
                          {ev.item.media_type}
                          {ev.item.season_number ? ` · S${ev.item.season_number}` : ''}
                          {ev.item.episode_number ? `E${ev.item.episode_number}` : ''}
                        </p>
                      </div>
                      <span className="font-mono text-gray-300">{ev.datetime.slice(0, 10)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </main>

      {addOpen ? (
        <AddMediaModal
          connection={connection}
          defaultMediaType={mediaType === 'all' ? 'movie' : mediaType}
          busy={modalBusy}
          error={modalError}
          onClose={() => {
            setAddOpen(false);
            setModalError(null);
          }}
          onTrack={handleTrackNew}
        />
      ) : null}

      {editingEntry ? (
        <EditMediaModal
          entry={editingEntry}
          lists={lists}
          busy={modalBusy}
          error={modalError}
          onClose={() => {
            setEditingEntry(null);
            setModalError(null);
          }}
          onSave={handleSaveEdit}
          onDelete={handleDeleteEntry}
        />
      ) : null}

      <AiCuratorDrawer
        open={curatorOpen}
        serverLabel={connection.serverLabel}
        entries={entries}
        activeMediaType={mediaType}
        state={curatorState}
        onStateChange={setCuratorState}
        onAppendRecapToEntry={handleAppendRecapToEntry}
        onClose={() => setCuratorOpen(false)}
      />

      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 rounded-xl border border-indigo-500/50 bg-[#2a2f35] px-4 py-2.5 text-sm font-medium text-white shadow-xl"
        >
          {toast}
        </div>
      ) : null}
    </div>
  );
}

export default App;
