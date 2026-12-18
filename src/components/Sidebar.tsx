import {
  BarChart3,
  BookOpen,
  Film,
  FolderHeart,
  Gamepad2,
  Layers,
  ListChecks,
  PlusCircle,
  Sparkles,
  Tv,
  Clapperboard,
  BookMarked,
  X,
} from 'lucide-react';
import { MEDIA_TYPE_META } from '../yamtrack/config';
import { MEDIA_TYPES, type MediaType, type ViewMode } from '../yamtrack/types';

export interface SidebarProps {
  readonly activeView: ViewMode;
  readonly activeMediaType: MediaType | 'all';
  readonly countsByType: Readonly<Record<MediaType, number>>;
  readonly totalEntries: number;
  readonly totalLists: number;
  readonly mobileOpen: boolean;
  readonly onCloseMobile: () => void;
  readonly onSelectMediaType: (type: MediaType | 'all') => void;
  readonly onSelectView: (view: ViewMode) => void;
  readonly onOpenAddEntry: () => void;
  readonly onOpenCurator: () => void;
}

function MediaTypeIcon({ type, className }: { readonly type: MediaType; readonly className?: string }) {
  switch (type) {
    case 'movie':
      return <Film className={className} />;
    case 'tv':
      return <Tv className={className} />;
    case 'anime':
      return <Clapperboard className={className} />;
    case 'manga':
      return <BookMarked className={className} />;
    case 'book':
      return <BookOpen className={className} />;
    case 'game':
      return <Gamepad2 className={className} />;
  }
}

export function Sidebar({
  activeView,
  activeMediaType,
  countsByType,
  totalEntries,
  totalLists,
  mobileOpen,
  onCloseMobile,
  onSelectMediaType,
  onSelectView,
  onOpenAddEntry,
  onOpenCurator,
}: SidebarProps) {
  const navContent = (
    <div className="flex flex-col h-full bg-[#1a1d20] border-r border-[#2c3136] w-64">
      <div className="h-16 flex items-center justify-between px-5 border-b border-[#2c3136]">
        <button
          type="button"
          onClick={() => {
            onSelectView('library');
            onSelectMediaType('all');
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 text-left cursor-pointer group"
        >
          <span className="w-8 h-8 rounded-lg bg-[#2a2f35] border border-[#39404b] flex items-center justify-center shadow-sm group-hover:border-indigo-500/60 transition-colors">
            <svg viewBox="0 0 32 32" className="w-5 h-5" fill="none" aria-hidden="true">
              <path
                d="M7 10.5C10.5 7 15 9.5 15 16.5C15 19.5 14 23.5 12.5 26C14.2 25.4 15.6 25.5 16.4 25.4C17.2 19.2 20.6 11.4 26 9.5"
                stroke="#ffffff"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span className="text-xl font-semibold tracking-tight text-gray-100">Yamtrack</span>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-md text-gray-400 hover:text-white hover:bg-[#23272b] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="p-3.5 flex-1 overflow-y-auto space-y-5" aria-label="Media library navigation">
        <div>
          <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-gray-500">
            Library
          </p>
          <ul className="space-y-1">
            <li>
              <button
                type="button"
                data-testid="yamtrack-nav-all"
                onClick={() => {
                  onSelectView('library');
                  onSelectMediaType('all');
                  onCloseMobile();
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-sm transition-colors cursor-pointer ${
                  activeView === 'library' && activeMediaType === 'all'
                    ? 'text-white bg-[#2c3136] font-medium'
                    : 'text-gray-400 hover:text-white hover:bg-[#23272b]'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Layers
                    className={`w-4 h-4 ${
                      activeView === 'library' && activeMediaType === 'all'
                        ? 'text-indigo-400'
                        : 'text-gray-400'
                    }`}
                  />
                  <span>All Media</span>
                </span>
                <span className="text-xs px-1.5 py-0.5 rounded bg-[#23272b] text-gray-400 tabular-nums">
                  {totalEntries}
                </span>
              </button>
            </li>

            {MEDIA_TYPES.map((type) => {
              const meta = MEDIA_TYPE_META[type];
              const isActive = activeView === 'library' && activeMediaType === type;
              return (
                <li key={type}>
                  <button
                    type="button"
                    data-testid={`yamtrack-nav-${type}`}
                    onClick={() => {
                      onSelectView('library');
                      onSelectMediaType(type);
                      onCloseMobile();
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-sm transition-colors cursor-pointer ${
                      isActive
                        ? 'text-white bg-[#2c3136] font-medium'
                        : 'text-gray-400 hover:text-white hover:bg-[#23272b]'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <MediaTypeIcon
                        type={type}
                        className={`w-4 h-4 ${isActive ? meta.textClass : 'text-gray-400'}`}
                      />
                      <span>{meta.pluralLabel}</span>
                    </span>
                    <span className="text-xs px-1.5 py-0.5 rounded bg-[#23272b] text-gray-400 tabular-nums">
                      {countsByType[type]}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="border-t border-[#2c3136] pt-4">
          <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-gray-500">
            Organize & Insights
          </p>
          <ul className="space-y-1">
            <li>
              <button
                type="button"
                data-testid="yamtrack-nav-lists"
                onClick={() => {
                  onSelectView('lists');
                  onCloseMobile();
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-sm transition-colors cursor-pointer ${
                  activeView === 'lists'
                    ? 'text-white bg-[#2c3136] font-medium'
                    : 'text-gray-400 hover:text-white hover:bg-[#23272b]'
                }`}
              >
                <span className="flex items-center gap-3">
                  <FolderHeart
                    className={`w-4 h-4 ${activeView === 'lists' ? 'text-indigo-400' : 'text-gray-400'}`}
                  />
                  <span>Custom Lists</span>
                </span>
                <span className="text-xs px-1.5 py-0.5 rounded bg-[#23272b] text-gray-400 tabular-nums">
                  {totalLists}
                </span>
              </button>
            </li>
            <li>
              <button
                type="button"
                data-testid="yamtrack-nav-analytics"
                onClick={() => {
                  onSelectView('analytics');
                  onCloseMobile();
                }}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors cursor-pointer ${
                  activeView === 'analytics'
                    ? 'text-white bg-[#2c3136] font-medium'
                    : 'text-gray-400 hover:text-white hover:bg-[#23272b]'
                }`}
              >
                <BarChart3
                  className={`w-4 h-4 ${activeView === 'analytics' ? 'text-indigo-400' : 'text-gray-400'}`}
                />
                <span>Taste Analytics</span>
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => {
                  onOpenAddEntry();
                  onCloseMobile();
                }}
                className="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm text-gray-400 hover:text-white hover:bg-[#23272b] transition-colors cursor-pointer"
              >
                <PlusCircle className="w-4 h-4 text-gray-400" />
                <span>Add Entry</span>
              </button>
            </li>
          </ul>
        </div>
      </nav>

      <div className="p-3.5 border-t border-[#2c3136]">
        <button
          type="button"
          onClick={() => {
            onOpenCurator();
            onCloseMobile();
          }}
          className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-md bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/35 text-indigo-200 text-sm font-medium transition-colors cursor-pointer"
        >
          <Sparkles className="w-4 h-4 text-indigo-400" />
          <span>AI Taste Curator</span>
        </button>
        <div className="mt-2.5 flex items-center justify-center gap-1.5 text-[11px] text-gray-500">
          <ListChecks className="w-3.5 h-3.5" />
          <span>Local-first library</span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-30 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}
      <aside
        data-testid="yamtrack-sidebar"
        className={`fixed top-0 left-0 z-40 h-screen transform transition-transform duration-200 ease-out lg:translate-x-0 lg:sticky ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {navContent}
      </aside>
    </>
  );
}
