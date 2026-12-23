import { useRef, useState } from 'react';
import { Loader2, Save, Sparkles, Square, Wand2, X } from 'lucide-react';
import type { YamtrackMedia, YamtrackMediaType } from '@/core/yamtrack-types';
import { runCuratorStream, type CuratorMode } from '@/nimi/curator';
import { getNimiAccountEpoch } from '@/nimi/runtime';

export interface AiCuratorViewState {
  readonly mode: CuratorMode;
  readonly prompt: string;
  readonly outputText: string;
  readonly outputAccountEpoch: number | null;
  readonly recapEntry: YamtrackMedia | null;
  readonly statusMessage: string | null;
}

interface AiCuratorDrawerProps {
  readonly open: boolean;
  readonly serverLabel: string;
  readonly entries: readonly YamtrackMedia[];
  readonly activeMediaType: YamtrackMediaType | 'all';
  readonly state: AiCuratorViewState;
  readonly onStateChange: (updater: (prev: AiCuratorViewState) => AiCuratorViewState) => void;
  readonly onAppendRecapToEntry: (entry: YamtrackMedia, recapText: string) => Promise<void>;
  readonly onClose: () => void;
}

export function AiCuratorDrawer({
  open,
  serverLabel,
  entries,
  activeMediaType,
  state,
  onStateChange,
  onAppendRecapToEntry,
  onClose,
}: AiCuratorDrawerProps) {
  const [running, setRunning] = useState(false);
  const [savingRecap, setSavingRecap] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  if (!open) return null;

  const handleRun = async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setRunning(true);
    onStateChange((prev) => ({
      ...prev,
      outputText: '',
      outputAccountEpoch: null,
      statusMessage: null,
    }));

    try {
      const outcome = await runCuratorStream({
        mode: state.mode,
        prompt: state.prompt,
        context: {
          serverLabel,
          entries,
          targetMediaType: activeMediaType,
          recapEntry: state.recapEntry,
        },
        signal: controller.signal,
        onDelta: (_delta, accumulated) => {
          onStateChange((prev) => ({ ...prev, outputText: accumulated }));
        },
      });

      if (outcome.status === 'completed') {
        onStateChange((prev) => ({
          ...prev,
          outputText: outcome.text,
          outputAccountEpoch: outcome.accountEpoch,
          statusMessage: null,
        }));
      } else if (outcome.status === 'connection-required') {
        onStateChange((prev) => ({
          ...prev,
          statusMessage:
            'Connect Nimi and select a text generation model for the AI Taste Curator slot in Nimi Center.',
        }));
      } else if (outcome.status === 'cancelled') {
        onStateChange((prev) => ({
          ...prev,
          statusMessage: 'Generation cancelled.',
        }));
      } else {
        onStateChange((prev) => ({
          ...prev,
          statusMessage: outcome.message,
        }));
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setRunning(false);
    }
  };

  const handleSaveRecap = async () => {
    if (!state.recapEntry || !state.outputText.trim()) return;
    // Fail-closed: refuse to write back stale AI output if accountEpoch advanced.
    if (
      state.outputAccountEpoch === null
      || state.outputAccountEpoch !== getNimiAccountEpoch()
    ) {
      onStateChange((prev) => ({
        ...prev,
        statusMessage: 'Session changed since generation. Re-run curator before saving.',
      }));
      return;
    }
    setSavingRecap(true);
    try {
      await onAppendRecapToEntry(state.recapEntry, state.outputText.trim());
    } finally {
      setSavingRecap(false);
    }
  };

  return (
    <aside
      aria-label="AI Taste Curator"
      className="fixed inset-y-0 right-0 z-40 flex w-full max-w-md flex-col border-l border-gray-700 bg-[#212529] text-gray-100 shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-gray-700 px-5 py-4">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-indigo-400" />
          <div>
            <h2 className="text-sm font-semibold text-white">AI Taste Curator</h2>
            <p className="text-xs text-gray-400">Powered by Nimi Runtime (curator slot)</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close AI Curator"
          className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-700 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-5">
        <div className="rounded-xl border border-indigo-500/30 bg-indigo-950/40 px-3.5 py-2.5 text-xs text-indigo-200">
          AI-generated curation runs on demand over your live Yamtrack library. Nothing is written
          back to your server unless you explicitly click save.
        </div>

        <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#1a1d20] p-1">
          <button
            type="button"
            onClick={() => onStateChange((prev) => ({ ...prev, mode: 'taste-picks' }))}
            className={`rounded-lg py-1.5 text-xs font-medium ${
              state.mode === 'taste-picks' ? 'bg-indigo-600 text-white' : 'text-gray-400'
            }`}
          >
            Taste &amp; Next Picks
          </button>
          <button
            type="button"
            onClick={() => onStateChange((prev) => ({ ...prev, mode: 'spoiler-free-recap' }))}
            className={`rounded-lg py-1.5 text-xs font-medium ${
              state.mode === 'spoiler-free-recap' ? 'bg-indigo-600 text-white' : 'text-gray-400'
            }`}
          >
            Spoiler-Free Recap
          </button>
        </div>

        {state.mode === 'spoiler-free-recap' ? (
          <div className="rounded-xl border border-gray-700 bg-[#1a1d20] px-3 py-2 text-xs text-gray-300">
            Target:{' '}
            {state.recapEntry ? (
              <strong className="text-white">
                {state.recapEntry.item.title} (progress {state.recapEntry.progress ?? 0})
              </strong>
            ) : (
              'Pick a title from your library using the Recap button.'
            )}
          </div>
        ) : null}

        <div>
          <label htmlFor="ai-curator-prompt" className="block text-xs font-medium text-gray-300">
            Prompt (optional)
          </label>
          <textarea
            id="ai-curator-prompt"
            rows={3}
            value={state.prompt}
            onChange={(e) => onStateChange((prev) => ({ ...prev, prompt: e.target.value }))}
            placeholder={
              state.mode === 'taste-picks'
                ? 'Mood, genre preference, or length constraint...'
                : 'Ask for characters, plot threads, or key twists up to your current progress...'
            }
            className="mt-1.5 w-full rounded-xl border border-gray-600 bg-[#1a1d20] px-3 py-2 text-sm text-gray-100 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={running || (state.mode === 'spoiler-free-recap' && !state.recapEntry)}
            onClick={() => void handleRun()}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
            {running ? 'Generating...' : 'Run Curator'}
          </button>
          {running ? (
            <button
              type="button"
              onClick={() => abortRef.current?.abort()}
              className="inline-flex items-center gap-1 rounded-xl border border-gray-600 px-3 py-2 text-sm text-gray-200 hover:bg-gray-700"
            >
              <Square className="h-3.5 w-3.5" />
              Stop
            </button>
          ) : null}
        </div>

        {state.statusMessage ? (
          <div className="rounded-xl border border-amber-500/40 bg-amber-950/40 px-3.5 py-2.5 text-xs text-amber-200">
            {state.statusMessage}
          </div>
        ) : null}

        {state.outputText ? (
          <div className="space-y-3">
            <span className="inline-flex rounded-full bg-indigo-500/20 px-2.5 py-0.5 text-[11px] font-medium text-indigo-300">
              AI-generated output
            </span>
            <pre className="whitespace-pre-wrap rounded-xl border border-gray-700 bg-[#1a1d20] p-3.5 font-sans text-sm text-gray-200">
              {state.outputText}
            </pre>
            {state.mode === 'spoiler-free-recap' && state.recapEntry ? (
              <button
                type="button"
                disabled={savingRecap}
                onClick={() => void handleSaveRecap()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                {savingRecap ? 'Saving to Server...' : 'Append Recap to Yamtrack Notes'}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </aside>
  );
}
