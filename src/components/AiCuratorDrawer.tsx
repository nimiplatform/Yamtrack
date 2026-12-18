import { BookmarkPlus, Check, ShieldCheck, Sparkles, Square, Star, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  streamSpoilerFreeRecap,
  streamTasteRecommendations,
  type CuratedRecommendation,
  type ParsedSpoilerFreeRecap,
  type ParsedTasteCuration,
} from '../nimi/curator';
import { MEDIA_TYPE_META } from '../yamtrack/config';
import { formatProgressLabel } from '../yamtrack/library';
import { MEDIA_TYPES, type MediaEntry, type MediaType } from '../yamtrack/types';

export type CuratorDrawerTab = 'picks' | 'recap';

export interface CuratorDraftState {
  readonly targetMediaType: MediaType | 'all';
  readonly moodPrompt: string;
  readonly picksRawText: string;
  readonly picksResult: ParsedTasteCuration | null;
  readonly recapEntryId: string;
  readonly recapRawText: string;
  readonly recapResult: ParsedSpoilerFreeRecap | null;
}

export interface AiCuratorDrawerProps {
  readonly open: boolean;
  readonly tab: CuratorDrawerTab;
  readonly entries: readonly MediaEntry[];
  readonly draft: CuratorDraftState;
  readonly onChangeTab: (tab: CuratorDrawerTab) => void;
  readonly onUpdateDraft: (updater: (prev: CuratorDraftState) => CuratorDraftState) => void;
  readonly onAddRecommendedToPlanned: (rec: CuratedRecommendation) => void;
  readonly onAppendRecapToNotes: (entryId: string, recap: ParsedSpoilerFreeRecap) => void;
  readonly onClose: () => void;
}

export function AiCuratorDrawer({
  open,
  tab,
  entries,
  draft,
  onChangeTab,
  onUpdateDraft,
  onAddRecommendedToPlanned,
  onAppendRecapToNotes,
  onClose,
}: AiCuratorDrawerProps) {
  const [picksBusy, setPicksBusy] = useState(false);
  const [picksError, setPicksError] = useState('');
  const picksAbortRef = useRef<AbortController | null>(null);

  const [recapBusy, setRecapBusy] = useState(false);
  const [recapError, setRecapError] = useState('');
  const [recapSaved, setRecapSaved] = useState(false);
  const recapAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (document.activeElement?.tagName.toUpperCase() === 'NIMI-SHELL') return;
      onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    setRecapSaved(false);
  }, [draft.recapEntryId]);

  if (!open) return null;

  const existingTitleSet = new Set(entries.map((e) => e.title.trim().toLowerCase()));
  const selectedRecapEntry =
    entries.find((e) => e.id === draft.recapEntryId) ??
    entries.find((e) => e.status === 'in_progress' || e.status === 'paused') ??
    entries[0] ??
    null;

  const topFavorites = [...entries]
    .filter((e) => e.score !== null)
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
    .slice(0, 6);

  const handleRunTastePicks = async () => {
    picksAbortRef.current?.abort();
    const controller = new AbortController();
    picksAbortRef.current = controller;
    setPicksBusy(true);
    setPicksError('');

    onUpdateDraft((prev) => ({
      ...prev,
      picksRawText: '',
      picksResult: null,
    }));

    const outcome = await streamTasteRecommendations({
      entries,
      targetMediaType: draft.targetMediaType,
      moodPrompt: draft.moodPrompt,
      signal: controller.signal,
      onDelta: (_delta, accumulated) => {
        onUpdateDraft((prev) => ({ ...prev, picksRawText: accumulated }));
      },
    });

    if (picksAbortRef.current === controller) {
      picksAbortRef.current = null;
    }
    setPicksBusy(false);

    if (outcome.status === 'connection-required') {
      // Nimi Center handles setup/connection guidance directly.
      return;
    }
    if (outcome.status === 'cancelled') {
      if (outcome.partialText) {
        onUpdateDraft((prev) => ({ ...prev, picksRawText: outcome.partialText }));
      }
      return;
    }
    if (outcome.status === 'failed') {
      setPicksError(outcome.message);
      return;
    }

    onUpdateDraft((prev) => ({
      ...prev,
      picksRawText: outcome.curation.rawText,
      picksResult: outcome.curation,
    }));
  };

  const handleStopTastePicks = () => {
    picksAbortRef.current?.abort();
    picksAbortRef.current = null;
    setPicksBusy(false);
  };

  const handleRunRecap = async () => {
    if (!selectedRecapEntry) return;
    recapAbortRef.current?.abort();
    const controller = new AbortController();
    recapAbortRef.current = controller;
    setRecapBusy(true);
    setRecapError('');
    setRecapSaved(false);

    onUpdateDraft((prev) => ({
      ...prev,
      recapEntryId: selectedRecapEntry.id,
      recapRawText: '',
      recapResult: null,
    }));

    const outcome = await streamSpoilerFreeRecap({
      entry: selectedRecapEntry,
      signal: controller.signal,
      onDelta: (_delta, accumulated) => {
        onUpdateDraft((prev) => ({ ...prev, recapRawText: accumulated }));
      },
    });

    if (recapAbortRef.current === controller) {
      recapAbortRef.current = null;
    }
    setRecapBusy(false);

    if (outcome.status === 'connection-required') {
      return;
    }
    if (outcome.status === 'cancelled') {
      if (outcome.partialText) {
        onUpdateDraft((prev) => ({ ...prev, recapRawText: outcome.partialText }));
      }
      return;
    }
    if (outcome.status === 'failed') {
      setRecapError(outcome.message);
      return;
    }

    onUpdateDraft((prev) => ({
      ...prev,
      recapEntryId: selectedRecapEntry.id,
      recapRawText: outcome.recap.rawText,
      recapResult: outcome.recap,
    }));
  };

  const handleStopRecap = () => {
    recapAbortRef.current?.abort();
    recapAbortRef.current = null;
    setRecapBusy(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[1px] flex justify-end"
      onClick={onClose}
    >
      <aside
        role="complementary"
        aria-label="AI Taste Curator"
        data-testid="yamtrack-curator-drawer"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg h-full bg-[#1a1d20] border-l border-[#2c3136] shadow-2xl flex flex-col"
      >
        <div className="px-5 py-4 border-b border-[#2c3136] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-indigo-400" />
            <h2 className="text-lg font-bold text-white">AI Taste Curator</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Taste Curator"
            className="p-1.5 rounded-md text-gray-400 hover:text-white hover:bg-[#2a2f35] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Dedicated slot pill ONLY mounted inside this on-demand drawer */}
        <div className="px-5 py-2.5 bg-[#212529] border-b border-[#2c3136] flex items-center justify-between text-xs text-gray-400">
          <span>Curator model</span>
          <nimi-model-pill slot-id="curator" />
        </div>

        <div className="grid grid-cols-2 gap-1.5 p-3 border-b border-[#2c3136] bg-[#1e2226]" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'picks'}
            data-testid="yamtrack-curator-tab-picks"
            onClick={() => onChangeTab('picks')}
            className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'picks'
                ? 'bg-indigo-600 text-white'
                : 'bg-[#2a2f35] text-gray-300 hover:bg-[#39404b]'
            }`}
          >
            Taste Profile & Picks
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'recap'}
            data-testid="yamtrack-curator-tab-recap"
            onClick={() => onChangeTab('recap')}
            className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'recap'
                ? 'bg-indigo-600 text-white'
                : 'bg-[#2a2f35] text-gray-300 hover:bg-[#39404b]'
            }`}
          >
            Spoiler-Free Recap
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {tab === 'picks' ? (
            <>
              <div className="bg-[#2a2f35] border border-[#343a40] rounded-xl p-4 space-y-3.5">
                <div>
                  <p className="text-xs font-semibold text-gray-200">Top Rated Signals</p>
                  <p className="text-[11px] text-gray-400 mt-0.5">
                    Synthesizes recommendations from your highest-rated entries across media types.
                  </p>
                  {topFavorites.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {topFavorites.map((fav) => (
                        <span
                          key={fav.id}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#39404b] text-[11px] text-gray-200"
                        >
                          <Star className="w-3 h-3 text-yellow-400 fill-yellow-400" />
                          <span>{fav.score}</span>
                          <span className="truncate max-w-[130px]">{fav.title}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="yt-curator-type" className="block text-xs font-medium text-gray-300 mb-1">
                      Recommend
                    </label>
                    <select
                      id="yt-curator-type"
                      data-testid="yamtrack-curator-type-select"
                      value={draft.targetMediaType}
                      onChange={(e) =>
                        onUpdateDraft((prev) => ({
                          ...prev,
                          targetMediaType: e.target.value as MediaType | 'all',
                        }))
                      }
                      className="w-full px-2.5 py-2 rounded-md bg-[#39404b] border border-gray-600 text-xs text-white focus:outline-none focus:ring-2 focus:ring-[#4a9eff]"
                    >
                      <option value="all">Cross-Media Mix</option>
                      {MEDIA_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {MEDIA_TYPE_META[type].pluralLabel} Only
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="yt-curator-mood" className="block text-xs font-medium text-gray-300 mb-1">
                      Mood or Focus (optional)
                    </label>
                    <input
                      id="yt-curator-mood"
                      data-testid="yamtrack-curator-mood-input"
                      type="text"
                      value={draft.moodPrompt}
                      onChange={(e) =>
                        onUpdateDraft((prev) => ({ ...prev, moodPrompt: e.target.value }))
                      }
                      placeholder="e.g. Cozy sci-fi, tight mystery..."
                      className="w-full px-2.5 py-2 rounded-md bg-[#39404b] border border-gray-600 text-xs text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-[#4a9eff]"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-testid="yamtrack-curator-run-picks-btn"
                    disabled={picksBusy}
                    onClick={() => void handleRunTastePicks()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{picksBusy ? 'Analyzing your taste...' : 'Analyze Taste & Recommend'}</span>
                  </button>
                  {picksBusy && (
                    <button
                      type="button"
                      data-testid="yamtrack-curator-stop-btn"
                      onClick={handleStopTastePicks}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#39404b] hover:bg-[#454d5a] text-gray-200 text-xs font-medium cursor-pointer"
                    >
                      <Square className="w-3 h-3" />
                      <span>Stop</span>
                    </button>
                  )}
                </div>
              </div>

              {picksError && (
                <div
                  data-testid="yamtrack-curator-error"
                  className="px-3.5 py-2.5 rounded-md bg-red-900/50 border border-red-600/60 text-red-200 text-xs"
                >
                  {picksError}
                </div>
              )}

              {draft.picksResult ? (
                <div className="space-y-4">
                  <div
                    data-testid="yamtrack-curator-profile-card"
                    className="bg-[#2a2f35] border border-indigo-500/35 rounded-xl p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] uppercase tracking-wider font-semibold text-indigo-400">
                        Taste Profile
                      </span>
                      <span className="text-xs font-bold text-white bg-indigo-600/30 border border-indigo-500/40 px-2.5 py-0.5 rounded-full">
                        {draft.picksResult.archetype}
                      </span>
                    </div>
                    <p className="text-sm text-gray-200 leading-relaxed">
                      {draft.picksResult.profileSummary}
                    </p>
                    {draft.picksResult.signatureTraits.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {draft.picksResult.signatureTraits.map((trait) => (
                          <span
                            key={trait}
                            className="text-[11px] px-2 py-0.5 rounded bg-[#39404b] text-gray-200"
                          >
                            {trait}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {draft.picksResult.recommendations.length > 0 && (
                    <div className="space-y-3">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                        Tailored Next Picks
                      </h3>
                      {draft.picksResult.recommendations.map((rec, index) => {
                        const typeMeta = MEDIA_TYPE_META[rec.mediaType];
                        const alreadyInLibrary = existingTitleSet.has(rec.title.trim().toLowerCase());
                        return (
                          <div
                            key={`${rec.title}-${index}`}
                            data-testid={`yamtrack-curator-rec-card-${index}`}
                            className="bg-[#2a2f35] border border-[#343a40] rounded-xl p-4 space-y-2.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <h4 className="text-sm font-bold text-white">{rec.title}</h4>
                                <p className="text-xs text-gray-400">
                                  {rec.creator ? `${rec.creator} · ` : ''}
                                  {rec.year ?? ''}
                                  {rec.totalProgress
                                    ? ` · ${rec.totalProgress} ${typeMeta.unitPlural.toLowerCase()}`
                                    : ''}
                                </p>
                              </div>
                              <span
                                className={`shrink-0 text-[11px] font-semibold px-2 py-0.5 rounded border ${typeMeta.badgeBgClass}`}
                              >
                                {typeMeta.label}
                              </span>
                            </div>

                            {rec.genres.length > 0 && (
                              <div className="flex flex-wrap gap-1">
                                {rec.genres.map((g) => (
                                  <span
                                    key={g}
                                    className="text-[10px] px-1.5 py-0.5 rounded bg-[#39404b] text-gray-300"
                                  >
                                    {g}
                                  </span>
                                ))}
                              </div>
                            )}

                            {rec.reason && (
                              <p className="text-xs text-gray-300 leading-relaxed">{rec.reason}</p>
                            )}

                            <div className="pt-1">
                              <button
                                type="button"
                                data-testid={`yamtrack-curator-add-planned-${index}`}
                                disabled={alreadyInLibrary}
                                onClick={() => onAddRecommendedToPlanned(rec)}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                                  alreadyInLibrary
                                    ? 'bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 cursor-default'
                                    : 'bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer'
                                }`}
                              >
                                {alreadyInLibrary ? (
                                  <>
                                    <Check className="w-3.5 h-3.5" />
                                    <span>In Library</span>
                                  </>
                                ) : (
                                  <>
                                    <BookmarkPlus className="w-3.5 h-3.5" />
                                    <span>Add to Planned</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : draft.picksRawText ? (
                <div
                  data-testid="yamtrack-curator-stream-preview"
                  className="bg-[#2a2f35] border border-[#343a40] rounded-xl p-4 text-xs text-gray-200 whitespace-pre-wrap leading-relaxed"
                >
                  {draft.picksRawText}
                </div>
              ) : null}
            </>
          ) : (
            <>
              <div className="bg-[#2a2f35] border border-[#343a40] rounded-xl p-4 space-y-3.5">
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <p className="text-xs text-gray-300 leading-relaxed">
                    Generates a concise recap strictly bounded to your logged episode, chapter, page,
                    or hour progress so nothing ahead is spoiled.
                  </p>
                </div>

                <div>
                  <label htmlFor="yt-recap-entry" className="block text-xs font-medium text-gray-300 mb-1">
                    Tracked Title
                  </label>
                  <select
                    id="yt-recap-entry"
                    data-testid="yamtrack-curator-recap-select"
                    value={selectedRecapEntry?.id ?? ''}
                    onChange={(e) =>
                      onUpdateDraft((prev) => ({ ...prev, recapEntryId: e.target.value }))
                    }
                    className="w-full px-2.5 py-2 rounded-md bg-[#39404b] border border-gray-600 text-xs text-white focus:outline-none focus:ring-2 focus:ring-[#4a9eff]"
                  >
                    {entries.map((entry) => (
                      <option key={entry.id} value={entry.id}>
                        {entry.title} ({MEDIA_TYPE_META[entry.mediaType].label} ·{' '}
                        {formatProgressLabel(entry)})
                      </option>
                    ))}
                  </select>
                </div>

                {selectedRecapEntry && (
                  <div className="flex items-center justify-between text-xs bg-[#212529] px-3 py-2 rounded-md border border-[#343a40]">
                    <span className="text-gray-400">Spoiler boundary</span>
                    <span className="font-semibold text-indigo-300">
                      {formatProgressLabel(selectedRecapEntry)}
                    </span>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-testid="yamtrack-curator-run-recap-btn"
                    disabled={recapBusy || !selectedRecapEntry}
                    onClick={() => void handleRunRecap()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{recapBusy ? 'Writing recap...' : 'Generate Spoiler-Free Recap'}</span>
                  </button>
                  {recapBusy && (
                    <button
                      type="button"
                      onClick={handleStopRecap}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#39404b] hover:bg-[#454d5a] text-gray-200 text-xs font-medium cursor-pointer"
                    >
                      <Square className="w-3 h-3" />
                      <span>Stop</span>
                    </button>
                  )}
                </div>
              </div>

              {recapError && (
                <div
                  data-testid="yamtrack-curator-error"
                  className="px-3.5 py-2.5 rounded-md bg-red-900/50 border border-red-600/60 text-red-200 text-xs"
                >
                  {recapError}
                </div>
              )}

              {draft.recapResult ? (
                <div
                  data-testid="yamtrack-curator-recap-result"
                  className="bg-[#2a2f35] border border-[#343a40] rounded-xl p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-white">{draft.recapResult.headline}</h3>
                    <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                      Spoiler-Free
                    </span>
                  </div>
                  <div className="text-xs text-gray-200 whitespace-pre-wrap leading-relaxed">
                    {draft.recapResult.recap}
                  </div>
                  {draft.recapResult.keyThreads.length > 0 && (
                    <div className="space-y-1.5 pt-1 border-t border-[#39404b]">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                        Key Threads to Remember
                      </p>
                      <ul className="list-disc pl-4 space-y-1 text-xs text-gray-300">
                        {draft.recapResult.keyThreads.map((thread, idx) => (
                          <li key={idx}>{thread}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {selectedRecapEntry && (
                    <div className="pt-1">
                      <button
                        type="button"
                        data-testid="yamtrack-curator-save-recap-btn"
                        onClick={() => {
                          onAppendRecapToNotes(selectedRecapEntry.id, draft.recapResult!);
                          setRecapSaved(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#39404b] hover:bg-indigo-600 text-xs font-medium text-white transition-colors cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{recapSaved ? 'Appended to Entry Notes' : 'Append Recap to Notes'}</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : draft.recapRawText ? (
                <div
                  data-testid="yamtrack-curator-recap-result"
                  className="bg-[#2a2f35] border border-[#343a40] rounded-xl p-4 text-xs text-gray-200 whitespace-pre-wrap leading-relaxed"
                >
                  {draft.recapRawText}
                </div>
              ) : null}
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
