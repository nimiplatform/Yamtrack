import { useEffect, useMemo, useState } from 'react';
import {
  AiCuratorDrawer,
  type CuratorDraftState,
  type CuratorDrawerTab,
} from './components/AiCuratorDrawer';
import { AnalyticsView } from './components/AnalyticsView';
import { CustomListsView } from './components/CustomListsView';
import { EntryModal, type EntryModalSavePayload } from './components/EntryModal';
import { MediaLibraryView } from './components/MediaLibraryView';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import type { CuratedRecommendation, ParsedSpoilerFreeRecap } from './nimi/curator';
import { startPassiveNimiLifecycleObserver } from './nimi/runtime';
import { MEDIA_TYPE_META } from './yamtrack/config';
import {
  computeLibraryAnalytics,
  filterAndSortEntries,
  formatProgressLabel,
  incrementEntryProgress,
} from './yamtrack/library';
import {
  exportYamtrackStateJson,
  importYamtrackStateJson,
  loadYamtrackState,
  saveYamtrackState,
} from './yamtrack/storage';
import {
  MEDIA_TYPES,
  type LayoutMode,
  type MediaEntry,
  type MediaStatus,
  type MediaType,
  type SortOption,
  type ViewMode,
  type YamtrackState,
} from './yamtrack/types';

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function App() {
  const [state, setState] = useState<YamtrackState>(() => loadYamtrackState());
  const [activeView, setActiveView] = useState<ViewMode>('library');
  const [activeMediaType, setActiveMediaType] = useState<MediaType | 'all'>('all');
  const [activeStatus, setActiveStatus] = useState<MediaStatus | 'all'>('all');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SortOption>('updated');
  const [layout, setLayout] = useState<LayoutMode>('grid');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<MediaEntry | null>(null);

  const [curatorOpen, setCuratorOpen] = useState(false);
  const [curatorTab, setCuratorTab] = useState<CuratorDrawerTab>('picks');
  const [curatorDraft, setCuratorDraft] = useState<CuratorDraftState>(() => ({
    targetMediaType: 'all',
    moodPrompt: '',
    picksRawText: '',
    picksResult: null,
    recapEntryId: '',
    recapRawText: '',
    recapResult: null,
  }));

  const [toast, setToast] = useState<{ readonly message: string; readonly tone: 'info' | 'error' } | null>(null);

  useEffect(() => {
    saveYamtrackState(state);
  }, [state]);

  useEffect(() => {
    // Passive disconnect/revocation cancellation only — never wipes local library or drafts.
    return startPassiveNimiLifecycleObserver();
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = (message: string, tone: 'info' | 'error' = 'info') => {
    setToast({ message, tone });
  };

  const countsByType = useMemo(() => {
    const counts: Record<MediaType, number> = {
      movie: 0,
      tv: 0,
      anime: 0,
      manga: 0,
      book: 0,
      game: 0,
    };
    for (const entry of state.entries) {
      counts[entry.mediaType] += 1;
    }
    return counts;
  }, [state.entries]);

  const filteredEntries = useMemo(
    () =>
      filterAndSortEntries(state.entries, {
        mediaType: activeMediaType,
        status: activeStatus,
        search,
        sort,
      }),
    [state.entries, activeMediaType, activeStatus, search, sort],
  );

  const analytics = useMemo(() => computeLibraryAnalytics(state.entries), [state.entries]);

  const handleQuickIncrement = (entryId: string) => {
    let feedback = '';
    setState((prev) => ({
      ...prev,
      entries: prev.entries.map((entry) => {
        if (entry.id !== entryId) return entry;
        const updated = incrementEntryProgress(entry, 1);
        feedback = `${updated.title} · ${formatProgressLabel(updated)}`;
        return updated;
      }),
    }));
    if (feedback) {
      showToast(feedback);
    }
  };

  const handleOpenAddEntry = () => {
    setEditingEntry(null);
    setEntryModalOpen(true);
  };

  const handleEditEntry = (entry: MediaEntry) => {
    setEditingEntry(entry);
    setEntryModalOpen(true);
  };

  const handleSaveEntry = (payload: EntryModalSavePayload) => {
    const now = new Date().toISOString();
    const targetId = payload.id ?? createId('entry');
    const selectedSet = new Set(payload.selectedListIds);

    setState((prev) => {
      const existing = prev.entries.find((e) => e.id === targetId);
      const nextEntry: MediaEntry = {
        id: targetId,
        title: payload.title,
        mediaType: payload.mediaType,
        status: payload.status,
        score: payload.score,
        progress: payload.progress,
        totalProgress: payload.totalProgress,
        genres: payload.genres,
        year: payload.year,
        creator: payload.creator,
        startDate: payload.startDate,
        endDate: payload.endDate,
        repeats: payload.repeats,
        notes: payload.notes,
        posterTheme: payload.posterTheme,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };

      const nextEntries = existing
        ? prev.entries.map((e) => (e.id === targetId ? nextEntry : e))
        : [nextEntry, ...prev.entries];

      const nextLists = prev.lists.map((list) => {
        const hasItem = list.entryIds.includes(targetId);
        const shouldHave = selectedSet.has(list.id);
        if (hasItem === shouldHave) return list;
        return {
          ...list,
          entryIds: shouldHave
            ? [...list.entryIds, targetId]
            : list.entryIds.filter((id) => id !== targetId),
          updatedAt: now,
        };
      });

      return {
        ...prev,
        entries: nextEntries,
        lists: nextLists,
      };
    });

    setEntryModalOpen(false);
    setEditingEntry(null);
    showToast(payload.id ? `Updated "${payload.title}"` : `Added "${payload.title}" to library`);
  };

  const handleDeleteEntry = (entryId: string) => {
    const removed = state.entries.find((e) => e.id === entryId);
    setState((prev) => ({
      ...prev,
      entries: prev.entries.filter((e) => e.id !== entryId),
      lists: prev.lists.map((list) => ({
        ...list,
        entryIds: list.entryIds.filter((id) => id !== entryId),
      })),
    }));
    setEntryModalOpen(false);
    setEditingEntry(null);
    if (removed) {
      showToast(`Removed "${removed.title}"`);
    }
  };

  const handleCreateList = (input: { name: string; description: string; entryIds: string[] }) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      lists: [
        {
          id: createId('list'),
          name: input.name,
          description: input.description,
          entryIds: input.entryIds,
          createdAt: now,
          updatedAt: now,
        },
        ...prev.lists,
      ],
    }));
    showToast(`Created list "${input.name}"`);
  };

  const handleUpdateList = (
    listId: string,
    input: { name: string; description: string; entryIds: string[] },
  ) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      lists: prev.lists.map((list) =>
        list.id === listId
          ? {
              ...list,
              name: input.name,
              description: input.description,
              entryIds: input.entryIds,
              updatedAt: now,
            }
          : list,
      ),
    }));
    showToast(`Updated list "${input.name}"`);
  };

  const handleDeleteList = (listId: string) => {
    const removed = state.lists.find((l) => l.id === listId);
    setState((prev) => ({
      ...prev,
      lists: prev.lists.filter((l) => l.id !== listId),
    }));
    if (removed) {
      showToast(`Deleted list "${removed.name}"`);
    }
  };

  const handleToggleEntryInList = (listId: string, entryId: string) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      lists: prev.lists.map((list) => {
        if (list.id !== listId) return list;
        const exists = list.entryIds.includes(entryId);
        return {
          ...list,
          entryIds: exists
            ? list.entryIds.filter((id) => id !== entryId)
            : [...list.entryIds, entryId],
          updatedAt: now,
        };
      }),
    }));
  };

  const handleAddRecommendedToPlanned = (rec: CuratedRecommendation) => {
    const now = new Date().toISOString();
    const exists = state.entries.some(
      (entry) => entry.title.trim().toLowerCase() === rec.title.trim().toLowerCase(),
    );
    if (exists) return;

    const newEntry: MediaEntry = {
      id: createId('entry'),
      title: rec.title,
      mediaType: rec.mediaType,
      status: 'planned',
      score: null,
      progress: 0,
      totalProgress: rec.totalProgress,
      genres: [...rec.genres],
      year: rec.year,
      creator: rec.creator,
      startDate: '',
      endDate: '',
      repeats: 0,
      notes: rec.reason ? `AI Curator pick: ${rec.reason}` : '',
      posterTheme: MEDIA_TYPE_META[rec.mediaType].defaultPosterTheme,
      createdAt: now,
      updatedAt: now,
    };

    setState((prev) => ({
      ...prev,
      entries: [newEntry, ...prev.entries],
    }));
    showToast(`Added "${rec.title}" to Planned`);
  };

  const handleAppendRecapToNotes = (entryId: string, recap: ParsedSpoilerFreeRecap) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      entries: prev.entries.map((entry) => {
        if (entry.id !== entryId) return entry;
        const snippet = `[Recap · ${recap.headline}]\n${recap.recap}`;
        const combined = entry.notes.trim() ? `${entry.notes.trim()}\n\n${snippet}` : snippet;
        return {
          ...entry,
          notes: combined,
          updatedAt: now,
        };
      }),
    }));
    showToast('Appended spoiler-free recap to notes');
  };

  const handleOpenRecapForEntry = (entry: MediaEntry) => {
    setCuratorTab('recap');
    setCuratorDraft((prev) => ({
      ...prev,
      recapEntryId: entry.id,
      recapRawText: '',
      recapResult: null,
    }));
    setCuratorOpen(true);
  };

  const handleExportJson = () => {
    const json = exportYamtrackStateJson(state);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `yamtrack-library-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('Exported Yamtrack library JSON');
  };

  const handleImportJson = (text: string) => {
    try {
      const imported = importYamtrackStateJson(text);
      setState(imported);
      showToast(`Imported ${imported.entries.length} entries & ${imported.lists.length} lists`);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Failed to import JSON backup.', 'error');
    }
  };

  const defaultModalMediaType: MediaType =
    activeMediaType === 'all' ? MEDIA_TYPES[0] : activeMediaType;

  return (
    <div className="flex min-h-screen bg-[#212529] text-gray-100">
      <Sidebar
        activeView={activeView}
        activeMediaType={activeMediaType}
        countsByType={countsByType}
        totalEntries={state.entries.length}
        totalLists={state.lists.length}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onSelectMediaType={(type) => {
          setActiveMediaType(type);
          setActiveView('library');
        }}
        onSelectView={setActiveView}
        onOpenAddEntry={handleOpenAddEntry}
        onOpenCurator={() => {
          setCuratorTab('picks');
          setCuratorOpen(true);
        }}
      />

      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        <TopBar
          search={search}
          activeMediaType={activeMediaType}
          onSearchChange={(value) => {
            setSearch(value);
            if (activeView !== 'library' && value.trim()) {
              setActiveView('library');
            }
          }}
          onMediaTypeChange={(type) => {
            setActiveMediaType(type);
            setActiveView('library');
          }}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenAddEntry={handleOpenAddEntry}
          onOpenCurator={() => {
            setCuratorTab('picks');
            setCuratorOpen(true);
          }}
        />

        <main className="flex-1">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            {activeView === 'library' && (
              <MediaLibraryView
                entries={filteredEntries}
                totalUnfilteredCount={state.entries.length}
                activeMediaType={activeMediaType}
                activeStatus={activeStatus}
                sort={sort}
                layout={layout}
                onChangeStatus={setActiveStatus}
                onChangeSort={setSort}
                onChangeLayout={setLayout}
                onQuickIncrement={handleQuickIncrement}
                onEditEntry={handleEditEntry}
                onOpenRecap={handleOpenRecapForEntry}
                onOpenAddEntry={handleOpenAddEntry}
                onExportJson={handleExportJson}
                onImportJson={handleImportJson}
              />
            )}

            {activeView === 'lists' && (
              <CustomListsView
                lists={state.lists}
                entries={state.entries}
                onCreateList={handleCreateList}
                onUpdateList={handleUpdateList}
                onDeleteList={handleDeleteList}
                onToggleEntryInList={handleToggleEntryInList}
                onEditEntry={handleEditEntry}
              />
            )}

            {activeView === 'analytics' && (
              <AnalyticsView
                analytics={analytics}
                onEditEntry={handleEditEntry}
                onOpenCurator={() => {
                  setCuratorTab('picks');
                  setCuratorOpen(true);
                }}
              />
            )}
          </div>
        </main>
      </div>

      <EntryModal
        open={entryModalOpen}
        editingEntry={editingEntry}
        defaultMediaType={defaultModalMediaType}
        lists={state.lists}
        onClose={() => {
          setEntryModalOpen(false);
          setEditingEntry(null);
        }}
        onSave={handleSaveEntry}
        onDelete={handleDeleteEntry}
      />

      <AiCuratorDrawer
        open={curatorOpen}
        tab={curatorTab}
        entries={state.entries}
        draft={curatorDraft}
        onChangeTab={setCuratorTab}
        onUpdateDraft={setCuratorDraft}
        onAddRecommendedToPlanned={handleAddRecommendedToPlanned}
        onAppendRecapToNotes={handleAppendRecapToNotes}
        onClose={() => setCuratorOpen(false)}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          data-testid="yamtrack-toast"
          className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg border shadow-xl text-sm font-medium ${
            toast.tone === 'error'
              ? 'bg-red-800/95 border-red-600 text-white'
              : 'bg-[#2a2f35] border-indigo-500/60 text-gray-100'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
