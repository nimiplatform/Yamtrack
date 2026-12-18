import { describe, expect, it } from 'vitest';
import {
  buildSpoilerFreeRecapMessages,
  buildTasteCuratorMessages,
  normalizeMediaType,
  parseCuratorOutput,
  parseSpoilerFreeRecap,
} from '../curator';
import { createInitialYamtrackState } from '../../yamtrack/starterData';

describe('AI Taste Curator prompt builders & recommendation parsers', () => {
  it('parses structured labeled Taste Profile and multi-media RECOMMENDATION blocks', () => {
    const raw = [
      'ARCHETYPE: Atmospheric Worldbuilder',
      'PROFILE: You gravitate toward contemplative sci-fi and mythic fantasy with intricate craftsmanship and earned emotional payoff.',
      'TRAITS: Rich Worldbuilding, High Craft, Atmospheric Mystery, Character Growth',
      '',
      'RECOMMENDATION:',
      'TITLE: Arrival',
      'TYPE: movie',
      'YEAR: 2016',
      'CREATOR: Denis Villeneuve',
      'GENRES: Sci-Fi, Drama, Mystery',
      'TOTAL: 116',
      'REASON: Shares Dune: Part Two\'s austere direction with the emotional resonance of Frieren.',
      '',
      'RECOMMENDATION:',
      'TITLE: Outer Wilds',
      'TYPE: game',
      'YEAR: 2019',
      'CREATOR: Mobius Digital',
      'GENRES: Mystery, Adventure, Sci-Fi',
      'TOTAL: 22',
      'REASON: Pairs Elden Ring\'s pure discovery loop with Project Hail Mary\'s scientific curiosity.',
    ].join('\n');

    const parsed = parseCuratorOutput(raw);
    expect(parsed.archetype).toBe('Atmospheric Worldbuilder');
    expect(parsed.profileSummary).toContain('contemplative sci-fi');
    expect(parsed.signatureTraits).toEqual([
      'Rich Worldbuilding',
      'High Craft',
      'Atmospheric Mystery',
      'Character Growth',
    ]);
    expect(parsed.recommendations).toHaveLength(2);
    expect(parsed.recommendations[0]).toMatchObject({
      title: 'Arrival',
      mediaType: 'movie',
      year: 2016,
      creator: 'Denis Villeneuve',
      genres: ['Sci-Fi', 'Drama', 'Mystery'],
      totalProgress: 116,
    });
    expect(parsed.recommendations[1]).toMatchObject({
      title: 'Outer Wilds',
      mediaType: 'game',
      year: 2019,
      totalProgress: 22,
    });
  });

  it('parses markdown-fenced JSON fallback and deduplicates repeated titles', () => {
    const raw = [
      '```json',
      JSON.stringify({
        archetype: 'Labyrinth Seeker',
        profile: 'Loves puzzle-box narratives.',
        traits: ['Mystery', 'Noir'],
        recommendations: [
          {
            title: 'Dark',
            mediaType: 'tv show',
            year: 2017,
            creator: 'Baran bo Odar',
            genres: ['Sci-Fi', 'Mystery'],
            total: 26,
            reason: 'Matches Severance\'s intricate mystery box.',
          },
          {
            title: 'Dark',
            mediaType: 'tv',
            year: 2017,
            reason: 'Duplicate should be ignored.',
          },
        ],
      }),
      '```',
    ].join('\n');

    const parsed = parseCuratorOutput(raw);
    expect(parsed.archetype).toBe('Labyrinth Seeker');
    expect(parsed.recommendations).toHaveLength(1);
    expect(parsed.recommendations[0]?.mediaType).toBe('tv');
    expect(parsed.recommendations[0]?.totalProgress).toBe(26);
  });

  it('parses bullet fallback and normalizes media type aliases', () => {
    expect(normalizeMediaType('Film')).toBe('movie');
    expect(normalizeMediaType('TV Shows')).toBe('tv');
    expect(normalizeMediaType('Novel')).toBe('book');
    expect(normalizeMediaType('Video Game')).toBe('game');

    const bulletRaw = [
      '- **The Left Hand of Darkness** (1969) [book] — Classic literary sci-fi worldbuilding.',
      '- **Mushishi** (2005) [anime] — Contemplative, episodic folklore echoing Frieren.',
    ].join('\n');

    const parsed = parseCuratorOutput(bulletRaw);
    expect(parsed.recommendations).toHaveLength(2);
    expect(parsed.recommendations[0]).toMatchObject({
      title: 'The Left Hand of Darkness',
      mediaType: 'book',
      year: 1969,
    });
    expect(parsed.recommendations[1]).toMatchObject({
      title: 'Mushishi',
      mediaType: 'anime',
      year: 2005,
    });
  });

  it('builds grounded curator prompts from top-rated titles and spoiler-free recaps bounded by progress', () => {
    const state = createInitialYamtrackState();
    const curatorMsgs = buildTasteCuratorMessages(state.entries, {
      targetMediaType: 'anime',
      moodPrompt: 'Contemplative fantasy',
    });
    const userPrompt = curatorMsgs.find((m) => m.role === 'user')?.text ?? '';
    expect(userPrompt).toContain('Spirited Away');
    expect(userPrompt).toContain("Frieren: Beyond Journey's End");
    expect(userPrompt).toContain('Contemplative fantasy');
    expect(userPrompt).toContain('Already tracked');

    const severance = state.entries.find((e) => e.id === 'entry-severance')!;
    const recapMsgs = buildSpoilerFreeRecapMessages(severance);
    const recapUser = recapMsgs.find((m) => m.role === 'user')?.text ?? '';
    expect(recapUser).toContain('E14 / 19');
    expect(recapUser).toContain('DO NOT SPOIL BEYOND THIS POINT');

    const parsedRecap = parseSpoilerFreeRecap(
      [
        'HEADLINE: Severance up to Episode 14',
        'RECAP: Mark and the MDR team are grappling with the fallout of the Overtime Contingency while Lumon tightens security.',
        'THREADS:',
        '- Mark searching for answers about Gemma',
        '- Helly navigating her dual identity',
      ].join('\n'),
      severance,
    );
    expect(parsedRecap.headline).toBe('Severance up to Episode 14');
    expect(parsedRecap.recap).toContain('Overtime Contingency');
    expect(parsedRecap.keyThreads).toHaveLength(2);
  });
});
