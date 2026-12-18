import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { NIMI_CONNECTION_REQUIRED_REASON_CODE } from '@nimiplatform/app-shell';
import { App } from '../../App';
import {
  setRequireRuntimeOverride,
  type NimiRequireRuntimeResult,
} from '../runtime';

function createMockCuratorScope(
  chunks: string[],
  options: {
    onCancel?: () => void;
    holdOpenUntilCancel?: boolean;
    capturedInputs?: unknown[];
  } = {},
) {
  const scopeController = new AbortController();
  const streamCancel = vi.fn(async () => {
    options.onCancel?.();
  });

  const streamTurn = vi.fn(async (input: unknown) => {
    options.capturedInputs?.push(input);
    let cancelled = false;
    let releaseHold: (() => void) | null = null;

    const cancel = async () => {
      cancelled = true;
      await streamCancel();
      releaseHold?.();
    };

    async function* gen() {
      for (const chunk of chunks) {
        if (cancelled) return;
        yield { type: 'delta', text: chunk };
      }
      if (options.holdOpenUntilCancel && !cancelled) {
        await new Promise<void>((resolve) => {
          releaseHold = resolve;
        });
        return;
      }
      if (!cancelled) {
        yield { type: 'completed' };
      }
    }

    const iterable = gen();
    return {
      cancel,
      [Symbol.asyncIterator]: () => iterable,
    };
  });

  const scope = {
    viewKey: 'test-account',
    signal: scopeController.signal,
    client: {
      ai: {
        text: { streamTurn },
      },
    },
  };

  return { scope, scopeController, streamTurn, streamCancel };
}

describe('Yamtrack Nimi App UX & non-intrusive guarantees', () => {
  it('opens immediately offline with curated starter entries, zero startup runtime prompts, and zero model pills outside drawer', async () => {
    const requireSpy = vi.fn(async (): Promise<NimiRequireRuntimeResult> => ({
      ok: false,
      reason: 'disconnected',
      reasonCode: NIMI_CONNECTION_REQUIRED_REASON_CODE,
      prompted: true,
    }));
    setRequireRuntimeOverride(requireSpy);

    const user = userEvent.setup();
    render(<App />);

    // Cold visit renders curated media entries immediately with ZERO requireNimiRuntime calls
    expect(screen.getByTestId('yamtrack-library-view')).toBeInTheDocument();
    expect(screen.getByTestId('yamtrack-media-card-entry-severance')).toBeInTheDocument();
    expect(screen.getByTestId('yamtrack-media-card-entry-frieren')).toBeInTheDocument();
    expect(requireSpy).not.toHaveBeenCalled();

    // ZERO <nimi-model-pill> elements exist until AI Taste Curator drawer is opened
    expect(document.querySelectorAll('nimi-model-pill').length).toBe(0);

    // Quick +1 episode button increments Severance from E14 / 19 to E15 / 19
    expect(screen.getByTestId('yamtrack-card-progress-entry-severance')).toHaveTextContent('E14 / 19');
    await user.click(screen.getByTestId('yamtrack-quick-inc-entry-severance'));
    expect(screen.getByTestId('yamtrack-card-progress-entry-severance')).toHaveTextContent('E15 / 19');

    // Filter by Anime + Completed
    await user.click(screen.getByTestId('yamtrack-nav-anime'));
    await user.click(screen.getByTestId('yamtrack-status-pill-completed'));
    expect(screen.getByTestId('yamtrack-media-card-entry-frieren')).toBeInTheDocument();
    expect(screen.queryByTestId('yamtrack-media-card-entry-severance')).not.toBeInTheDocument();

    // Switch to Table View
    await user.click(screen.getByTestId('yamtrack-layout-table-btn'));
    expect(screen.getByTestId('yamtrack-media-table')).toBeInTheDocument();
    expect(screen.getByTestId('yamtrack-media-row-entry-frieren')).toBeInTheDocument();
  });

  it('supports adding an entry via modal, creating a custom list, and viewing Taste Analytics', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Open Add Entry Modal and log a new book
    await user.click(screen.getByTestId('yamtrack-add-entry-btn'));
    expect(screen.getByTestId('yamtrack-entry-modal')).toBeInTheDocument();
    await user.type(screen.getByTestId('yamtrack-entry-title-input'), 'Dune Messiah');
    await user.selectOptions(screen.getByTestId('yamtrack-entry-type-select'), 'book');
    await user.selectOptions(screen.getByTestId('yamtrack-entry-status-select'), 'in_progress');
    await user.click(screen.getByTestId('yamtrack-entry-score-9'));
    await user.type(screen.getByTestId('yamtrack-entry-genres-input'), 'Sci-Fi, Philosophy');
    await user.click(screen.getByTestId('yamtrack-entry-save-btn'));

    expect(screen.queryByTestId('yamtrack-entry-modal')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Dune Messiah' })).toBeInTheDocument();

    // Create a Custom List
    await user.click(screen.getByTestId('yamtrack-nav-lists'));
    expect(screen.getByTestId('yamtrack-lists-view')).toBeInTheDocument();
    await user.click(screen.getByTestId('yamtrack-new-list-btn'));
    await user.type(screen.getByTestId('yamtrack-list-name-input'), 'Weekend Marathon');
    await user.type(screen.getByTestId('yamtrack-list-desc-input'), 'Cozy rainy-day lineup');
    await user.click(screen.getByTestId('yamtrack-list-save-btn'));
    expect(screen.getByText('Weekend Marathon')).toBeInTheDocument();

    // Inspect Taste Analytics
    await user.click(screen.getByTestId('yamtrack-nav-analytics'));
    expect(screen.getByTestId('yamtrack-analytics-view')).toBeInTheDocument();
    expect(screen.getByTestId('yamtrack-stat-completed')).toHaveTextContent('6');
    expect(screen.getByTestId('yamtrack-consumption-hours')).toBeInTheDocument();
    expect(screen.getByTestId('yamtrack-avg-score-by-type')).toBeInTheDocument();
    expect(screen.getByTestId('yamtrack-genre-distribution')).toBeInTheDocument();
  });

  it('streams AI Taste Curator picks with 1-click Add to Planned and spoiler-free recaps', async () => {
    const capturedInputs: unknown[] = [];
    const { scope } = createMockCuratorScope(
      [
        'ARCHETYPE: Mythic Sci-Fi Tactician\n',
        'PROFILE: Drawn to high-craft worlds with emotional weight and mystery.\n',
        'TRAITS: Worldbuilding, Atmosphere, Discovery\n\n',
        'RECOMMENDATION:\n',
        'TITLE: Outer Wilds\n',
        'TYPE: game\n',
        'YEAR: 2019\n',
        'CREATOR: Mobius Digital\n',
        'GENRES: Sci-Fi, Mystery, Adventure\n',
        'TOTAL: 22\n',
        'REASON: Combines Elden Ring discovery with Project Hail Mary curiosity.\n',
      ],
      { capturedInputs },
    );

    const requireSpy = vi.fn(async (): Promise<NimiRequireRuntimeResult> => ({
      ok: true,
      scope: scope as never,
    }));
    setRequireRuntimeOverride(requireSpy);

    const user = userEvent.setup();
    render(<App />);

    // Open AI Taste Curator drawer -> <nimi-model-pill slot-id="curator"> mounts ONLY inside drawer
    await user.click(screen.getByTestId('yamtrack-open-curator-btn'));
    expect(screen.getByTestId('yamtrack-curator-drawer')).toBeInTheDocument();
    expect(document.querySelector('nimi-model-pill[slot-id="curator"]')).not.toBeNull();

    // Run Taste Profile & Picks
    await user.click(screen.getByTestId('yamtrack-curator-run-picks-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('yamtrack-curator-profile-card')).toBeInTheDocument();
    });

    expect(requireSpy).toHaveBeenCalledWith({
      feature: 'AI Taste Curator',
      action: 'ai',
      slotId: 'curator',
    });
    expect(capturedInputs).toHaveLength(1);
    expect(screen.getByTestId('yamtrack-curator-rec-card-0')).toHaveTextContent('Outer Wilds');

    // 1-click "Add to Planned" adds Outer Wilds straight to the library!
    await user.click(screen.getByTestId('yamtrack-curator-add-planned-0'));
    expect(screen.getByTestId('yamtrack-curator-add-planned-0')).toHaveTextContent('In Library');
    expect(screen.getByTestId('yamtrack-curator-add-planned-0')).toBeDisabled();

    // Close drawer and verify Outer Wilds is now in Planned library entries
    await user.keyboard('{Escape}');
    await user.click(screen.getByTestId('yamtrack-status-pill-planned'));
    expect(screen.getByRole('button', { name: 'Outer Wilds' })).toBeInTheDocument();
  });

  it('streams a spoiler-free recap from a card and appends it to entry notes', async () => {
    const { scope } = createMockCuratorScope([
      'HEADLINE: Severance up to Episode 14\n',
      'RECAP: Mark and the MDR team navigate the aftermath of the Overtime Contingency while uncovering clues about Lumon.\n',
      'THREADS:\n',
      '- Search for Gemma\n',
      '- Tension inside MDR\n',
    ]);
    setRequireRuntimeOverride(async () => ({ ok: true, scope: scope as never }));

    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByTestId('yamtrack-recap-btn-entry-severance'));
    expect(screen.getByTestId('yamtrack-curator-drawer')).toBeInTheDocument();
    await user.click(screen.getByTestId('yamtrack-curator-run-recap-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('yamtrack-curator-recap-result')).toHaveTextContent(
        'Severance up to Episode 14',
      );
    });

    await user.click(screen.getByTestId('yamtrack-curator-save-recap-btn'));
    expect(screen.getByTestId('yamtrack-curator-save-recap-btn')).toHaveTextContent(
      'Appended to Entry Notes',
    );
  });

  it('cancels cleanly without error banner when disconnected and preserves local library on transient scope-change', async () => {
    const fakeShell = document.createElement('nimi-shell');
    document.body.appendChild(fakeShell);

    const onCancel = vi.fn();
    const { scope } = createMockCuratorScope(['ARCHETYPE: Draft Explorer\nPROFILE: Streaming draft...'], {
      onCancel,
      holdOpenUntilCancel: true,
    });

    setRequireRuntimeOverride(async () => ({ ok: true, scope: scope as never }));

    const user = userEvent.setup();
    render(<App />);

    // Increment Severance progress locally BEFORE transient disconnect
    await user.click(screen.getByTestId('yamtrack-quick-inc-entry-severance'));
    expect(screen.getByTestId('yamtrack-card-progress-entry-severance')).toHaveTextContent('E15 / 19');

    // Start streaming inside AI Curator
    await user.click(screen.getByTestId('yamtrack-open-curator-btn'));
    await user.click(screen.getByTestId('yamtrack-curator-run-picks-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('yamtrack-curator-stream-preview')).toHaveTextContent('Draft Explorer');
    });

    // Emit transient disconnect: nimi:scope-change({ scope: null, retained: true })
    await act(async () => {
      fakeShell.dispatchEvent(
        new CustomEvent('nimi:scope-change', {
          detail: { scope: null, retained: true, reason: 'transient-disconnect' },
        }),
      );
    });

    // Active AI stream is aborted cleanly
    await waitFor(() => {
      expect(onCancel).toHaveBeenCalledTimes(1);
    });

    // Local media library edit (E15 / 19) AND partial AI draft remain completely intact!
    expect(screen.getByTestId('yamtrack-card-progress-entry-severance')).toHaveTextContent('E15 / 19');
    expect(screen.getByTestId('yamtrack-curator-stream-preview')).toHaveTextContent('Draft Explorer');

    // Now test clean disconnected handling (no error banner, button copy unchanged)
    setRequireRuntimeOverride(async () => ({
      ok: false,
      reason: 'disconnected',
      reasonCode: NIMI_CONNECTION_REQUIRED_REASON_CODE,
      prompted: true,
    }));

    await user.click(screen.getByTestId('yamtrack-curator-tab-recap'));
    await user.click(screen.getByTestId('yamtrack-curator-run-recap-btn'));
    expect(screen.queryByTestId('yamtrack-curator-error')).not.toBeInTheDocument();
    expect(screen.getByTestId('yamtrack-open-curator-btn')).toHaveTextContent('AI Curator');

    fakeShell.remove();
  });
});
