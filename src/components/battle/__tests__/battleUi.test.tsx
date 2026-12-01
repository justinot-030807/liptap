// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useGame } from '@/engine';
import { BattleHub, BattleStage } from '../index';
import { TournamentView } from '@/components/tournament';
import { BracketTree } from '@/components/tournament/BracketTree';
import { TOURNAMENTS_BY_ID } from '@/data';
import { useInterfaceSettings } from '@/i18n';

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

describe('Battle & Tournament UI integration', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    useInterfaceSettings.setState({ language: 'en' });
    HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    useGame.getState().actions.newGame({
      managerName: 'Kuya Test',
      labelName: 'Tondo Bars Records',
      starterMcId: 'mc-lodi-kalabaw',
      seed: 12345,
      difficulty: 'standard',
    });
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it('renders BattleHub matchmaker, books a showcase, plays 3 rounds in BattleStage, and shows Scorecard', async () => {
    act(() => {
      root.render(<BattleHub />);
    });

    expect(container.textContent).toContain('Showcase Matchmaking');
    expect(container.textContent).toContain('Lodi Kalabaw');
    expect(container.textContent).toContain('Barangay Court');

    // Book the bout, spend a prep day, and inspect the panel before Round 1.
    const bookBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Book & Prepare'),
    );
    expect(bookBtn).toBeDefined();

    await act(async () => {
      bookBtn!.click();
    });
    await act(async () => vi.dynamicImportSettled());

    expect(useGame.getState().state?.battles.live?.phase).toBe('prep');
    expect(container.textContent).toContain('Pen Game Prep');
    expect(container.querySelectorAll('section[aria-label="Judges"] li')).toHaveLength(3);
    act(() => container.querySelector<HTMLButtonElement>('button[aria-label="Spend 1 day: Research opponent"]')!.click());
    expect(container.textContent).toContain('2 / 3 prep days left');
    act(() => Array.from(container.querySelectorAll('button')).find((b) => b.textContent === 'Start Round 1')!.click());

    expect(useGame.getState().state?.battles.live?.phase).toBe('choose_tactic');
    expect(container.querySelector('h3')?.textContent).toContain('Choose your tactic · Round 1');
    expect(container.textContent).toContain('Wordplay Scheme');

    expect(container.textContent).not.toContain('Tag Team Haymaker');
    act(() => useGame.getState().actions.updateSettings({ reducedMotion: true }));
    while (useGame.getState().state?.battles.live?.phase === 'choose_tactic') {
      const tacticBtn = Array.from(container.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Haymaker'),
      );
      expect(tacticBtn).toBeDefined();
      act(() => {
        tacticBtn!.click();
      });

      expect(useGame.getState().state?.battles.live?.phase).toBe('round_playing');

      const live = useGame.getState().state!.battles.live!;
      if (live.currentRound === 1) {
        const cueIndex = live.log.findIndex((event) => event.timingCue === 'punchline');
        expect(cueIndex).toBeGreaterThanOrEqual(0);
        act(() => useGame.getState().actions.advancePlayback(cueIndex + 1));
        expect(container.textContent).toContain('The window stays open.');
        act(() => document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', bubbles: true })));
        expect(container.textContent).toContain('On beat. Punchline boosted.');
      }

      const skipBtn = Array.from(container.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Skip Round'),
      );
      expect(skipBtn).toBeDefined();
      act(() => {
        skipBtn!.click();
      });
    }

    // Should now be in judging phase with Reveal Official Verdict CTA
    expect(useGame.getState().state?.battles.live?.phase).toBe('judging');
    expect(container.textContent).toContain('Reveal Official Verdict');

    const verdictBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Reveal Official Verdict'),
    );
    expect(verdictBtn).toBeDefined();

    act(() => {
      verdictBtn!.click();
    });

    // Verdict scorecard should now be visible with judge breakdown and YouTube upload
    expect(useGame.getState().state?.battles.history.length).toBe(1);
    expect(container.textContent).toContain('Official 3-Judge Scorecard');
    const reveal = Array.from(container.querySelectorAll('button')).find(b => b.textContent === 'Reveal all votes');
    if (reveal) act(() => reveal.click());
    expect(container.textContent).toContain('Uploaded to YouTube');

    act(() => Array.from(container.querySelectorAll('button')).find((b) => b.textContent === 'Back to Matchmaker')!.click());
    const saved = structuredClone(useGame.getState().state!.battles.results);
    await act(async () => {
      await vi.dynamicImportSettled();
    });
    act(() => Array.from(container.querySelectorAll('button')).find((b) => b.textContent === 'Watch Replay')!.click());
    expect(container.querySelector('[aria-label="Battle Replay Stage"]')).toBeTruthy();
    act(() => container.querySelector<HTMLButtonElement>('button[aria-label="Playback speed 1x"]')!.click());
    expect(container.querySelector('button[aria-label="Playback speed 2x"]')).toBeTruthy();
    act(() => Array.from(container.querySelectorAll('button')).find((b) => b.textContent === 'Next')!.click());
    expect(container.textContent).toContain('Replay · Event 1/');
    expect(useGame.getState().state?.battles.live).toBeNull();
    expect(useGame.getState().state?.battles.results).toEqual(saved);
  }, 60_000);

  it('renders standalone BattleStage empty state safely when no battle is active', () => {
    act(() => {
      root.render(<BattleStage />);
    });
    expect(container.textContent).toContain('No Active Battle on Stage');
  });

  it('keeps a tag team slot empty when an MC is deselected', () => {
    act(() => {
      expect(useGame.getState().actions.signMc('mc-pluma-verde').ok).toBe(true);
      root.render(<BattleHub />);
    });
    const button = (text: string) => Array.from(container.querySelectorAll('button'))
      .find((element) => element.textContent?.includes(text))!;

    act(() => button('2v2 Dos Por Dos').click());
    expect(button('Book & Prepare').disabled).toBe(false);
    act(() => button('Lodi Kalabaw').click());
    expect(button('Lodi Kalabaw').getAttribute('aria-pressed')).toBe('false');
    expect(button('Book & Prepare').disabled).toBe(true);
    act(() => button('Lodi Kalabaw').click());
    expect(button('Book & Prepare').disabled).toBe(false);
  });

  it('renders TournamentView, registers into Rookie Cypher Open, renders BracketTree, and shows Trophy Room', () => {
    act(() => {
      root.render(<TournamentView />);
    });

    expect(container.textContent).toContain('Tournaments & Brackets');
    expect(container.textContent).toContain('Rookie Cypher Open');

    // Register via store action and verify Bracket tab + BracketTree rendering
    let reg!: ReturnType<ReturnType<typeof useGame.getState>['actions']['registerTournament']>;
    act(() => {
      reg = useGame
        .getState()
        .actions.registerTournament('tourney-rookie-cypher-open', ['mc-lodi-kalabaw']);
    });
    expect(reg.ok).toBe(true);
    if (!reg.ok) return;

    const state = useGame.getState().state!;
    const instance = state.tournaments.instances[reg.value]!;
    const def = TOURNAMENTS_BY_ID[instance.defId]!;

    act(() => {
      root.render(
        <BracketTree
          instance={instance}
          tournamentDef={def}
          mcs={state.mcs}
          nextPlayerMatchId={instance.matches[0]?.id}
        />,
      );
    });

    expect(container.textContent).toContain('Quarterfinals');
    expect(container.textContent).toContain('Semifinals');
    expect(container.textContent).toContain('Finals');
    expect(container.textContent).toContain('CHAMPION');
    expect(container.textContent).toContain('Lodi Kalabaw');
  });
});
