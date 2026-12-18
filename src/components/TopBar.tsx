import { Menu, Plus, Search, Sparkles, X } from 'lucide-react';
import { MEDIA_TYPE_META } from '../yamtrack/config';
import { MEDIA_TYPES, type MediaType } from '../yamtrack/types';

export interface TopBarProps {
  readonly search: string;
  readonly activeMediaType: MediaType | 'all';
  readonly onSearchChange: (value: string) => void;
  readonly onMediaTypeChange: (type: MediaType | 'all') => void;
  readonly onOpenMobileMenu: () => void;
  readonly onOpenAddEntry: () => void;
  readonly onOpenCurator: () => void;
}

export function TopBar({
  search,
  activeMediaType,
  onSearchChange,
  onMediaTypeChange,
  onOpenMobileMenu,
  onOpenAddEntry,
  onOpenCurator,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-20 bg-[#1a1d20] border-b border-[#2c3136] shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0 flex-1 max-w-2xl">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="lg:hidden p-2 rounded-md text-gray-400 hover:text-white hover:bg-[#23272b] transition-colors cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="flex flex-1 min-w-0 rounded-md overflow-hidden bg-[#272c31] border border-[#343a40] focus-within:border-[#4a9eff] focus-within:ring-1 focus-within:ring-[#4a9eff]">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                data-testid="yamtrack-search-input"
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search titles, creators, genres, or notes..."
                aria-label="Search media library"
                className="w-full py-2 pl-9 pr-8 text-sm text-gray-100 bg-transparent placeholder-gray-500 focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-gray-400 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <select
              aria-label="Filter by media type"
              value={activeMediaType}
              onChange={(e) => onMediaTypeChange(e.target.value as MediaType | 'all')}
              className="hidden sm:block bg-[#2e343b] border-l border-[#3a4149] px-3 py-2 text-xs font-medium text-gray-200 focus:outline-none cursor-pointer"
            >
              <option value="all">All Types</option>
              {MEDIA_TYPES.map((type) => (
                <option key={type} value={type}>
                  {MEDIA_TYPE_META[type].pluralLabel}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="yamtrack-open-curator-btn"
            onClick={onOpenCurator}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#2a2f35] hover:bg-[#39404b] border border-[#39404b] text-gray-100 text-sm font-medium transition-colors cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-indigo-400" />
            <span className="hidden sm:inline">AI Curator</span>
          </button>

          <button
            type="button"
            data-testid="yamtrack-add-entry-btn"
            onClick={onOpenAddEntry}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Add Entry</span>
          </button>
        </div>
      </div>
    </header>
  );
}
