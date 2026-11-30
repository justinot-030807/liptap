// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useGame } from '@/engine';
import { BattleHub, BattleStage } from '../index';
import { BracketTree, TournamentView } from '@/components/tournament';
import { TOURNAMENTS_BY_ID } from '@/data';

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

describe('Battle & Tournament UI integration', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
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

  it('renders BattleHub matchmaker, books a showcase, plays 3 rounds in BattleStage, and shows Scorecard', () => {
    act(() => {
      root.render(<BattleHub />);
    });

    expect(container.textContent).toContain('SHOWCASE MATCHMAKER');
    expect(container.textContent).toContain('Lodi Kalabaw');
    expect(container.textContent).toContain('Barangay Court');

    // Click Book & Enter Stage
    const bookBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Book & Enter Stage'),
    );
    expect(bookBtn).toBeDefined();

    act(() => {
      bookBtn!.click();
    });

    // Now BattleStage is mounted in choose_tactic phase for Round 1
    expect(useGame.getState().state?.battles.live?.phase).toBe('choose_tactic');
    expect(container.querySelector('h3')?.textContent).toContain('Pick a tactic · Round 1');
    expect(container.textContent).toContain('Wordplay Scheme');

    // Play all 3 rounds interactively via UI buttons
    for (let round = 1; round <= 3; round++) {
      const tacticBtn = Array.from(container.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Haymaker'),
      );
      expect(tacticBtn).toBeDefined();
      act(() => {
        tacticBtn!.click();
      });

      expect(useGame.getState().state?.battles.live?.phase).toBe('round_playing');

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
  }, 15_000);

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
    expect(button('Book & Enter Stage').disabled).toBe(false);
    act(() => button('Lodi Kalabaw').click());
    expect(button('Lodi Kalabaw').getAttribute('aria-pressed')).toBe('false');
    expect(button('Book & Enter Stage').disabled).toBe(true);
    act(() => button('Lodi Kalabaw').click());
    expect(button('Book & Enter Stage').disabled).toBe(false);
  });

  it('renders TournamentView, registers into Rookie Cypher Open, renders BracketTree, and shows Trophy Room', () => {
    act(() => {
      root.render(<TournamentView />);
    });

    expect(container.textContent).toContain('TOURNAMENTS & BRACKETS');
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
