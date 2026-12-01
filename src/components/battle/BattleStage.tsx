import { hostArt, useRoomImage } from '@/sprites/roomArt';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePageVisible } from '@/lib/pageActivity';
import {
  AlertTriangle,
  FastForward,
  Flame,
  Mic,
  Pause,
  Play,
  Shield,
  SkipForward,
  Sparkles,
  StepForward,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { BEATS, JUDGES, TACTICS, TACTIC_LIST, VENUES_BY_ID, beatsTactic } from '@/data';
import { getBeatById, getMcById, getVenueById, useGame } from '@/engine';
import { getBattleTimingCue } from '@/engine/battle';
import { getTeamChemistry } from '@/engine/battleSim';
import { audioEngine } from '@/audio';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import { EmoteSprite, McPortrait, McSprite, VenueBackdrop } from '@/sprites';
import type { EmoteKind, McAnimState } from '@/types/media';
import type {
  BattleEvent,
  BattlePrepChoice,
  BattleResult,
  BattleState,
  BattleTactic,
  BattleTimingInput,
  CoreStatKey,
  ID,
  MC,
  Side,
} from '@/types/game';
import { ScorecardDetails } from './ScorecardModal';
import { JudgePanel, PenGamePrep } from './PenGamePrep';
import { RhythmWindow } from './RhythmWindow';
import { ContextTip } from '@/components/ui/ContextTip';
import { useInterfaceSettings, useText } from '@/i18n';
import { BAR_LINES } from '@/data/bars';

export interface BattleStageProps {
  onClose?: () => void;
  onComplete?: (result: BattleResult) => void;
  replayResult?: BattleResult;
  className?: string;
}

const STAT_LABELS: Record<CoreStatKey, string> = {
  bars: 'Bars',
  delivery: 'Delivery',
  flow: 'Flow',
  freestyle: 'Freestyle',
  presence: 'Presence',
  stamina: 'Stamina',
};
const barLanguages = new Map(BAR_LINES.map((bar) => [bar.id, bar.language]));
const barLanguageTag = { english: 'en', tagalog: 'tl', taglish: 'fil', bisaya: 'ceb', ilonggo: 'hil' };

function barLang(event: BattleEvent) {
  const language = event.barId ? barLanguages.get(event.barId) : undefined;
  return language ? barLanguageTag[language] : undefined;
}

function resolveEmoteForEvent(
  ev: BattleEvent | undefined,
  tactic?: BattleTactic,
): EmoteKind | null {
  if (!ev) return null;
  switch (ev.kind) {
    case 'choke':
      return 'drop';
    case 'rebuttal':
      return 'idea';
    case 'punchline':
      return 'star';
    case 'recover':
      return 'music';
    case 'crowd':
      return ev.hypeDelta >= 0 ? 'star' : 'question';
    case 'bar':
    case 'handoff':
      if (tactic === 'comedy_angle') return 'laugh';
      if (tactic === 'personals' || tactic === 'haymaker') return 'anger';
      return 'bars';
    default:
      return null;
  }
}

function getMcAnimForStage(
  mcId: ID,
  side: Side,
  phase: string,
  latestEvent: BattleEvent | undefined,
  winnerSide?: Side,
): McAnimState {
  if (phase === 'done' || phase === 'verdict') {
    if (winnerSide) return winnerSide === side ? 'hype' : 'idle';
  }
  if (!latestEvent) return 'idle';
  const isThisMc =
    latestEvent.mcId === mcId ||
    (!latestEvent.mcId && latestEvent.side === side);

  if (latestEvent.kind === 'punchline' && latestEvent.side && latestEvent.side !== side) return 'choke';
  if (latestEvent.kind === 'choke' && isThisMc) return 'choke';
  if (
    isThisMc &&
    (latestEvent.kind === 'bar' ||
      latestEvent.kind === 'handoff' ||
      latestEvent.kind === 'punchline' ||
      latestEvent.kind === 'rebuttal' ||
      latestEvent.kind === 'recover')
  ) {
    return 'rap';
  }
  if (
    latestEvent.kind === 'crowd' &&
    ((side === 'A' && latestEvent.hypeDelta > 0) ||
      (side === 'B' && latestEvent.hypeDelta < 0))
  ) {
    return 'hype';
  }
  return 'idle';
}

function getCalloutTone(ev: BattleEvent | undefined) {
  if (!ev) return 'border-gold bg-background text-gold';
  if (ev.kind === 'choke') return 'border-crimson bg-card text-crimson';
  if (ev.kind === 'rebuttal') return 'border-teal bg-card text-teal';
  if (ev.kind === 'punchline' || ev.kind === 'verdict') {
    return 'border-gold bg-primary text-primary-foreground';
  }
  if (ev.kind === 'time_call') return 'border-warning bg-card text-warning';
  return 'border-gold bg-background text-gold';
}

function getEventLogTone(ev: BattleEvent) {
  if (ev.kind === 'choke') return 'border-crimson/40 bg-crimson/10 text-crimson';
  if (ev.kind === 'rebuttal') return 'border-teal/40 bg-teal/10 text-teal';
  if (ev.kind === 'punchline') return 'border-gold/50 bg-gold/10 text-gold';
  if (ev.side === 'A') return 'border-teal/25 bg-card text-foreground';
  if (ev.side === 'B') return 'border-crimson/25 bg-card text-foreground';
  return 'border-border bg-secondary/40 text-muted-foreground';
}

function SignedHypeMeter({
  hype,
  sideAName,
  sideBName,
}: {
  hype: number;
  sideAName: string;
  sideBName: string;
}) {
  const clamped = Math.max(-100, Math.min(100, Math.round(hype)));
  const aWidth = clamped > 0 ? clamped / 2 : 0;
  const bWidth = clamped < 0 ? Math.abs(clamped) / 2 : 0;

  return (
    <div className="rounded-md border border-border bg-card px-3 py-2.5 space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
        <span className="font-[family-name:var(--font-game)] font-semibold text-teal truncate max-w-[38%]">
          <span className="side-shape" data-side="A" aria-hidden="true" />
          {sideAName}
        </span>
        <span className="font-[family-name:var(--font-pixel)] text-[11px] text-foreground">
          CROWD HYPE:{' '}
          <span
            className={cn(
              clamped > 0
                ? 'text-teal'
                : clamped < 0
                  ? 'text-crimson'
                  : 'text-gold',
            )}
          >
            {clamped > 0 ? `+${clamped} A` : clamped < 0 ? `${clamped} B` : 'EVEN (0)'}
          </span>
        </span>
        <span className="font-[family-name:var(--font-game)] font-semibold text-crimson truncate max-w-[38%] text-right">
          <span className="side-shape" data-side="B" aria-hidden="true" />
          {sideBName}
        </span>
      </div>

      <div
        className="relative h-3.5 w-full overflow-hidden rounded-sm border border-border bg-secondary"
        role="meter"
        aria-label="Crowd Hype Balance"
        aria-valuemin={-100}
        aria-valuemax={100}
        aria-valuenow={clamped}
      >
        {/* Side A fill from center to left */}
        <div
          className="absolute top-0 bottom-0 right-1/2 bg-hype-a transition-[width] duration-300"
          style={{ width: `${aWidth}%` }}
        />
        {/* Side B fill from center to right */}
        <div
          className="absolute top-0 bottom-0 left-1/2 bg-hype-b transition-[width] duration-300"
          style={{ width: `${bWidth}%` }}
        />
        <span aria-hidden="true" className={"hype-needle absolute inset-y-0 w-1 -translate-x-1/2 border-x border-ink bg-primary transition-[left]" + (Math.abs(clamped) > 55 ? " hot" : "")} style={{left: (50 - clamped / 2) + '%'}} />
        {/* Center zero marker */}
        <div className="absolute top-0 bottom-0 left-1/2 w-0.5 -translate-x-1/2 bg-foreground/80" />
      </div>
    </div>
  );
}

function replayEvents(result: BattleResult): BattleEvent[] {
  const events = result.rounds.flatMap((round) => round.events);
  const last = events.at(-1);
  if (!last) return events;
  return [...events, {
    id: `${result.id}-verdict`,
    kind: 'verdict',
    round: last.round,
    seq: last.seq + 1,
    beat: last.beat + 4,
    text: result.verdict.callout,
    popup: result.verdict.overtime ? 'Overtime verdict' : `${result.verdict.split} Verdict`,
    side: result.verdict.winner,
    hypeDelta: 0,
    impact: 0.85,
  }];
}

function replayState(result: BattleResult, log: BattleEvent[], cursor: number): BattleState {
  const currentRound = log[cursor - 1]?.round ?? 1;
  const round = result.rounds[currentRound - 1];
  const atEnd = log[cursor - 1]?.kind === 'verdict';
  const stamina = Object.fromEntries(
    round ? Object.values(round.performances).flatMap((performance) =>
      performance.mcIds.map((id) => [id, atEnd ? performance.staminaAfter : performance.staminaBefore]),
    ) : [],
  );
  return {
    setup: result.setup,
    phase: cursor < log.length ? 'round_playing' : 'done',
    currentRound,
    crowdHype: result.replay.openingHype + log.reduce((hype, event) => hype + event.hypeDelta, 0),
    stamina,
    pendingTactics: {},
    rounds: result.rounds,
    log,
    playbackCursor: cursor,
  };
}

/** Shared arena for live battles and saved replays. */
export function BattleStage({
  onClose,
  onComplete,
  replayResult,
  className,
}: BattleStageProps) {
  const visible = usePageVisible();
  const t = useText();
  const reduceFlashing = useInterfaceSettings((settings) => settings.reduceFlashing);
  const state = useGame((s) => s.state);
  const actions = useGame((s) => s.actions);
  const [replayCursor, setReplayCursor] = useState(0);
  const replayLog = useMemo(() => replayResult ? replayEvents(replayResult) : [], [replayResult]);
  const replay = useMemo(() => replayResult ? replayState(replayResult, replayLog, replayCursor) : null,
    [replayResult, replayLog, replayCursor]);
  const battle = replay ?? state?.battles.live ?? null;

  const host = useRoomImage(hostArt());
  const [beatPhase, setBeatPhase] = useState(0);
  const beatStartedAt = useRef(0);
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [playbackPaused, setPlaybackPaused] = useState(false);
  const [manualTiming, setManualTiming] = useState(true);
  const [timingFeedback, setTimingFeedback] = useState('');
  const [systemReducedMotion, setSystemReducedMotion] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [completedResult, setCompletedResult] = useState<BattleResult | null>(
    null,
  );

  const prevCursorRef = useRef<number>(0);
  const prevBattleIdRef = useRef<string | null>(null);
  const logRef = useRef<HTMLDivElement | null>(null);
  const tacticHeading = useRef<HTMLHeadingElement>(null);

  const reducedMotion = systemReducedMotion || Boolean(state?.settings.reducedMotion);
  const muted = state?.settings.muted ?? false;
  const textSpeed = state?.settings.textSpeed ?? 'normal';

  const currentRoundIdx = battle ? Math.max(0, battle.currentRound - 1) : 0;
  const currentBeatId = battle?.setup.beatIds[currentRoundIdx];
  const cue = manualTiming && !replayResult ? getBattleTimingCue(battle) : undefined;
  const timingActive = Boolean(cue);
  const recordedBeat = battle?.rounds.find(({ number }) => number === battle.currentRound)?.beat;
  const currentBeat = useMemo(() => {
    if (recordedBeat) return recordedBeat;
    if (!currentBeatId) return BEATS[0];
    return (
      getBeatById(currentBeatId) ??
      BEATS.find((b) => b.id === currentBeatId) ??
      BEATS[0]
    );
  }, [currentBeatId, recordedBeat]);

  useEffect(() => {
    const preference = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!preference) return;
    const sync = () => setSystemReducedMotion(preference.matches);
    sync();
    preference.addEventListener('change', sync);
    return () => preference.removeEventListener('change', sync);
  }, []);

  const venue = useMemo(() => {
    if (!battle) return undefined;
    return (
      getVenueById(battle.setup.venueId) ?? VENUES_BY_ID[battle.setup.venueId]
    );
  }, [battle]);
  const venueBackdrop = venue?.backdrop ?? 'court';
  const unrevealedHype = battle?.log
    .slice(battle.playbackCursor)
    .reduce((sum, ev) => sum + ev.hypeDelta, 0) ?? 0;
  const displayedCrowdHype = Math.max(
    -100,
    Math.min(100, Math.round((battle?.crowdHype ?? 0) - unrevealedHype)),
  );

  // Reset tracking when a new battle starts
  useEffect(() => {
    const id = battle?.setup.id ?? null;
    if (id !== prevBattleIdRef.current) {
      prevBattleIdRef.current = id;
      prevCursorRef.current = battle?.playbackCursor ?? 0;
      setErrorMsg(null);
      setPlaybackPaused(false);
      if (id !== null) {
        setCompletedResult(null);
      }
    }
  }, [battle?.setup.id, battle?.playbackCursor]);

  const battleId = battle?.setup.id;
  const round = battle?.currentRound;
  const phase = battle?.phase;
  useEffect(() => {
    if (phase === 'choose_tactic' && document.activeElement === document.body) {
      tacticHeading.current?.focus();
    }
  }, [phase]);
  const { style: beatStyle, bpm: beatBpm } = currentBeat;
  const onBeat = useCallback((index: number) => {
    beatStartedAt.current = performance.now();
    setBeatPhase(index);
  }, []);

  useEffect(() => {
    audioEngine.setCrowdHype(displayedCrowdHype);
  }, [displayedCrowdHype]);

  useEffect(() => {
    if (!battleId) {
      audioEngine.setBattleScene(null);
      return;
    }
    const music = phase === 'prep' || phase === 'choose_tactic' ? 'prebattle'
      : phase === 'round_playing' && !playbackPaused ? 'battle'
      : 'quiet';
    audioEngine.setBattleScene({
      venue: venueBackdrop,
      music,
      roundKey: `${battleId}:${round}:${beatStyle}:${beatBpm}:${venueBackdrop}`,
      beat: { style: beatStyle, bpm: beatBpm, venue: venueBackdrop },
      onBeat,
    });
  }, [battleId, round, phase, venueBackdrop, beatStyle, beatBpm, playbackPaused, onBeat]);
  useEffect(() => () => audioEngine.setBattleScene(null), []);

  const advance = useCallback(() => {
    if (replayResult) setReplayCursor((cursor) => Math.min(replayLog.length, cursor + 1));
    else actions.advancePlayback(1);
  }, [actions, replayLog.length, replayResult]);

  // Auto-advance playback during `round_playing`
  useEffect(() => {
    if (!visible || !battle || battle.phase !== 'round_playing' || playbackPaused || timingActive) return;
    const baseMs =
      currentBeat.bpm > 0
        ? Math.max(450, Math.round((60000 / currentBeat.bpm) * 2))
        : 1150;
    const readingMultiplier = textSpeed === 'slow' ? 1.4 : textSpeed === 'fast' ? 0.7 : 1;
    const intervalMs = Math.max(260, Math.round(baseMs * readingMultiplier / speed));

    const timer = window.setInterval(() => {
      if (!document.hidden) advance();
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [visible, battle?.phase, battle?.currentRound, currentBeat.bpm, playbackPaused, speed, textSpeed, timingActive, advance]);

  // Trigger SFX on newly revealed battle events
  useEffect(() => {
    if (!battle) return;
    const cursor = battle.playbackCursor;
    const prev = prevCursorRef.current;
    if (cursor <= prev) {
      prevCursorRef.current = cursor;
      return;
    }

    const newlyRevealed = battle.log.slice(prev, cursor);
    prevCursorRef.current = cursor;

    for (const ev of newlyRevealed) {
      switch (ev.kind) {
        case 'host_call':
        case 'round_start':
        case 'time_call':
        case 'choke':
        case 'punchline':
        case 'verdict':
          audioEngine.playBattleCue(ev.kind, ev.impact);
          break;
        case 'rebuttal':
          audioEngine.playSfx('scratch');
          break;
        case 'crowd': {
          const isBoo =
            /boo|sablay/i.test(`${ev.text} ${ev.popup ?? ''}`) ||
            (battle.setup.sides.A.isPlayer && ev.hypeDelta < -6);
          if (isBoo) {
            audioEngine.playSfx('crowd_boo');
          } else {
            audioEngine.playSfx(
              Math.abs(ev.hypeDelta) >= 12 ? 'crowd_roar' : 'crowd_pop',
            );
          }
          break;
        }
        default:
          break;
      }
    }

    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [battle, battle?.playbackCursor]);

  const handleChooseTactic = useCallback(
    (tactic: BattleTactic) => {
      setErrorMsg(null);
      setTimingFeedback('');
      void audioEngine.unlock();
      const res = actions.chooseTactic(tactic);
      if (!res.ok) {
        setErrorMsg(res.message);
        return;
      }
      audioEngine.playSfx('round_bell');
    },
    [actions],
  );

  const handleTiming = (input: BattleTimingInput) => {
    const result = actions.submitBattleTiming(input);
    if (!result.ok) {
      setErrorMsg(result.message);
      return;
    }
    setTimingFeedback(input === 'hit' ? (cue?.kind === 'rebuttal' ? 'Live flip landed.' : 'On beat. Punchline boosted.')
      : input === 'miss' ? (cue?.kind === 'rebuttal' ? 'Rebuttal window missed.' : 'Off beat. Choke risk increased.')
      : 'Auto timing used.');
  };

  const runPrepAction = (choice?: BattlePrepChoice) => {
    const result = choice ? actions.spendBattlePrep(choice) : actions.enterBattle();
    setErrorMsg(result.ok ? null : result.message);
  };

  const handleFinishBattle = useCallback(() => {
    setErrorMsg(null);
    void audioEngine.unlock();
    const res = actions.finishBattle();
    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }
    const result = res.value;
    const playerWon = result.setup.sides[result.verdict.winner].isPlayer;
    audioEngine.playBattleCue('verdict', 0);
    audioEngine.playSfx(playerWon ? 'trophy' : 'crowd_boo');
    if (playerWon) audioEngine.playWinHaptic();
    setCompletedResult(result);
    onComplete?.(result);
  }, [actions, onComplete]);

  const toggleMute = useCallback(() => {
    if (!state) return;
    actions.updateSettings({ muted: !state.settings.muted });
    audioEngine.applySettings({
      ...state.settings,
      muted: !state.settings.muted,
    });
  }, [state, actions]);

  if (!state) return null;

  // Fallback / post-verdict state if `finishBattle()` cleared `state.battles.live`
  if (!battle) {
    if (completedResult) {
      return (
        <div className={cn('space-y-4', className)}>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-card p-4">
            <h2 className="font-[family-name:var(--font-pixel)] text-lg text-gold">
              OFFICIAL BATTLE RESULT
            </h2>
            <button
              type="button"
              onClick={() => {
                setCompletedResult(null);
                onClose?.();
              }}
              className="rounded border border-gold/50 bg-primary px-4 py-2 font-[family-name:var(--font-game)] text-sm font-semibold text-primary-foreground hover:opacity-90"
            >
              Return to Hub
            </button>
          </div>
          <ScorecardDetails result={completedResult} state={state} />
        </div>
      );
    }

    return (
      <div
        className={cn(
          'rounded-md border border-border bg-card p-6 text-center space-y-3',
          className,
        )}
      >
        <Mic className="mx-auto h-8 w-8 text-muted-foreground" />
        <h2 className="font-[family-name:var(--font-pixel)] text-base text-foreground">
          No Active Battle on Stage
        </h2>
        <p className="text-sm text-muted-foreground">
          Book a showcase matchup or launch your next tournament bout to open the stage.
        </p>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-border bg-secondary px-4 py-2 font-[family-name:var(--font-game)] text-sm text-foreground hover:bg-accent"
          >
            {t('backMatchmaking')}
          </button>
        )}
      </div>
    );
  }

  const sideA = battle.setup.sides.A;
  const sideB = battle.setup.sides.B;
  const player = sideB.isPlayer && !sideA.isPlayer ? sideB : sideA;
  const availableTactics = TACTIC_LIST.filter((tactic) => !tactic.teamOnly || battle.setup.format === '2v2');

  if (battle.phase === 'prep') {
    return (
      <section className={cn('min-w-0 space-y-4', className)} aria-label="Battle preparation">
        <header className="game-case px-3 py-2.5 sm:px-4">
          <h2 className="game-page-title">{venue?.name ?? 'Battle Stage'}</h2>
          <p className="mt-1 wrap-break-word font-game text-lg">
            <strong className="text-teal"><span className="side-shape" data-side="A" aria-hidden="true" />{sideA.displayName}</strong>
            {' vs '}
            <strong className="text-crimson"><span className="side-shape" data-side="B" aria-hidden="true" />{sideB.displayName}</strong>
          </p>
        </header>
        {errorMsg && <p role="alert" className="game-case p-3 text-crimson">{errorMsg}</p>}
        <PenGamePrep setup={battle.setup} onSpend={runPrepAction} onEnter={() => runPrepAction()} />
      </section>
    );
  }

  const sideAMcs: MC[] = sideA.mcIds
    .map((id) => getMcById(state, id))
    .filter((m): m is MC => Boolean(m));
  const sideBMcs: MC[] = sideB.mcIds
    .map((id) => getMcById(state, id))
    .filter((m): m is MC => Boolean(m));
  const playerMcs = player.side === 'A' ? sideAMcs : sideBMcs;

  const revealedEvents = battle.log.slice(0, battle.playbackCursor);
  const latestEvent = revealedEvents[revealedEvents.length - 1];
  const currentRoundObj = battle.rounds.find(
    (r) => r.number === (latestEvent?.round ?? battle.currentRound),
  );
  const hostCall = ['host_call','round_start','time_call','verdict'].includes(latestEvent?.kind ?? '');
  const speaker = hostCall ? undefined : latestEvent?.mcId
    ? getMcById(state, latestEvent.mcId)
    : latestEvent?.side === 'A' ? sideAMcs[0] : latestEvent?.side === 'B' ? sideBMcs[0] : undefined;
  const speakerSide = latestEvent?.side;
  const speakerTactic =
    speakerSide && currentRoundObj
      ? currentRoundObj.performances[speakerSide]?.tactic
      : undefined;
  const activeEmote = resolveEmoteForEvent(latestEvent, speakerTactic);
  const overlayCallout =
    latestEvent?.popup ??
    (latestEvent?.kind === 'punchline'
      ? (latestEvent.impact >= 0.7 ? 'OHHHHH!' : 'BARS!')
      : latestEvent?.kind === 'rebuttal'
        ? 'REBUTTAL!'
        : latestEvent?.kind === 'choke'
          ? 'CHOKE?!'
          : latestEvent?.kind === 'time_call'
            ? 'TIME!'
            : null);

  const isBeatPulse = currentBeat.bpm > 0 && beatPhase % 2 === 0;
  const winnerFromResult = replayResult && battle.phase === 'done' ? replayResult.verdict.winner : completedResult?.verdict.winner;

  const showStrategyPanel =
    battle.phase === 'choose_tactic' ||
    battle.phase === 'intro' ||
    battle.phase === 'face_off';

  const latestCompletedResult =
    completedResult ?? state.battles.results[battle.setup.id] ?? null;

  return (
    <section
      aria-label={replayResult ? 'Battle Replay Stage' : 'Live Battle Stage'}
      className={cn('min-w-0 space-y-4', className)}
    >
      {/* Top Arena Header Bar */}
      <header className="game-case flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-4">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="game-page-title">
              {venue?.name ?? 'FLIPTOP STAGE'}
            </h2>
            <span className="rounded border border-border bg-secondary px-2 py-0.5 font-[family-name:var(--font-game)] text-xs text-foreground tabular-nums">
              {battle.currentRound === 4 ? t('overTime') : t('round', { number: battle.currentRound }) + '/3'}
            </span>
            <span className="rounded border border-border bg-secondary px-2 py-0.5 font-[family-name:var(--font-game)] text-xs text-muted-foreground">
              {battle.setup.format}
            </span>
            {battle.setup.isTitleMatch && (
              <span className="inline-flex items-center gap-1 rounded border border-gold/60 bg-gold/15 px-2 py-0.5 font-[family-name:var(--font-game)] text-xs text-gold">
                <Trophy className="h-3 w-3" />
                Title Bout
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            {venue ? `${venue.city} • Cap ${venue.capacity.toLocaleString()}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {replayResult && <Button variant="outline" onClick={onClose}>{t('backHistory')}</Button>}
          {/* Beat / BPM badge */}
          <div
            className={cn(
              'inline-flex items-center gap-2 rounded border px-2.5 py-1.5 text-xs tabular-nums transition-colors',
              currentBeat.style === 'acapella'
                ? 'border-border bg-secondary text-muted-foreground'
                : isBeatPulse && battle.phase === 'round_playing' && !reducedMotion
                  ? 'border-gold bg-gold/15 text-gold'
                  : 'border-border bg-secondary text-foreground',
            )}
          >
            <span className="beat-eq" aria-hidden="true">{[1,4,2,5,3].map(n =>
              <i key={n} style={{height: currentBeat.bpm && !reducedMotion && !playbackPaused && battle.phase === 'round_playing' ? 3 + (beatPhase * n + n) % 12 : 3}} />)}</span>
            <span className="font-[family-name:var(--font-game)]">
              {currentBeat.name}
            </span>
            <span className="rounded bg-background/60 px-1.5 py-0.5 font-[family-name:var(--font-pixel)] text-[10px]">
              {currentBeat.bpm > 0 ? `${currentBeat.bpm} BPM` : 'ACAPELLA'}
            </span>
          </div>

          <button
            type="button"
            onClick={toggleMute}
            className="inline-flex size-11 items-center justify-center rounded border border-border bg-secondary text-foreground hover:bg-accent"
            aria-label={t(muted ? 'unmuteAudio' : 'muteAudio')}
            title={muted ? 'Unmute audio' : 'Mute audio'}
          >
            {muted ? <VolumeX className="h-4 w-4 text-crimson" /> : <Volume2 className="h-4 w-4 text-teal" />}
          </button>
        </div>
      </header>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-md border border-crimson/60 bg-crimson/15 px-3 py-2 text-xs text-crimson"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Pixel Arena Canvas */}
      <div className="game-case battle-floor relative overflow-hidden">
        {/* Venue Backdrop */}
        <div className="relative flex min-h-[196px] w-full flex-col justify-between sm:min-h-[300px]">
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <VenueBackdrop
              backdrop={venue?.backdrop ?? 'court'}
              hype={displayedCrowdHype}
              beatPhase={beatPhase}
              reducedMotion={reducedMotion}
              paused={playbackPaused}
              impact={!reduceFlashing && latestEvent && (latestEvent.impact >= 0.7 || latestEvent.kind === 'choke') ? latestEvent.id : undefined}
              className="h-full w-full"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-ink/45 via-transparent to-ink/15" />
          </div>

          {/* Top Host Badge & Big Impact Callout */}
          <div className="relative z-10 flex flex-col items-center gap-2 px-3 pt-3 text-center">
            <div className="inline-flex items-center gap-2 rounded border border-border bg-card/90 px-3 py-1 text-xs">
              <span className="font-[family-name:var(--font-pixel)] text-[10px] text-gold">
                HOST
              </span>
              <span className="text-foreground">
                {hostCall && latestEvent
                  ? latestEvent.text
                  : 'Mga kasama! Make some noise!'}
              </span>
            </div>

            {overlayCallout && (
              <div
                key={battle.playbackCursor}
                className={cn(
                  'arena-stamp px-3 py-1 font-pixel text-sm sm:text-base',
                  getCalloutTone(latestEvent),
                  !reducedMotion && !reduceFlashing && latestEvent && latestEvent.impact >= 0.7 && 'battle-impact',
                )}
              >
                {overlayCallout}
              </div>
            )}
          </div>

          {/* Stage Battlers: Side A (Left) vs Side B (Right) */}
          <div className="relative z-10 grid grid-cols-2 items-end gap-2 px-[5%] pb-2 pt-3 sm:px-[17%]">
            {host && <div className="stage-host" aria-label="Battle host">
              <img key={latestEvent?.id} alt="Host" src={host.src} className={cn('pixel', !reducedMotion &&
                hostCall && 'host-call')} />
            </div>}
            {!reducedMotion && !reduceFlashing && ['On beat!', 'Live flip!'].includes(latestEvent?.popup ?? '') && <div aria-hidden="true" className="crowd-confetti">{Array.from({length: 12}, (_, i) =>
              <i key={i} style={{left: (8 + i * 7) + '%', top: (12 + i % 3 * 8) + '%'}} />)}</div>}
            {/* Side A Corner */}
            <div className="flex min-w-0 flex-col items-start gap-2">
              <div className="flex w-full items-end gap-1 sm:gap-3">
                {sideAMcs.map((mc) => {
                  const isActiveSpeaker = speaker?.id === mc.id;
                  const anim = getMcAnimForStage(
                    mc.id,
                    'A',
                    battle.phase,
                    latestEvent,
                    winnerFromResult,
                  );
                  const stm = Math.max(0, Math.min(100, Math.round(battle.stamina[mc.id] ?? 100)));

                  return (
                    <div key={mc.id} className="relative flex min-w-0 max-w-28 flex-1 flex-col items-center">
                      {isActiveSpeaker && latestEvent && (
                        <div key={latestEvent.id} className="spitter-bubble" data-pulse={isBeatPulse && !reducedMotion}>
                          <EmoteSprite kind={activeEmote ?? 'bars'} scale={1} />
                          <span lang={barLang(latestEvent)}>{latestEvent.text}</span>
                        </div>
                      )}
                      <div
                        className={cn(
                          'stage-rapper px-1',
                          isActiveSpeaker
                            ? 'stage-speaking'
                            : 'border-transparent',
                        )}
                      >
                        <McSprite shadow
                          appearance={mc.appearance}
                          anim={anim}
                          facing="right"
                          scale={sideAMcs.length > 1 ? 2 : 3}
                        />
                      </div>
                      <div className="mt-1.5 w-full rounded border border-border bg-card px-1.5 py-1 sm:px-2">
                        <div className="truncate font-[family-name:var(--font-game)] text-xs font-semibold text-teal">
                          <span className="side-shape" data-side="A" aria-hidden="true" />
                          {mc.stageName}
                        </div>
                        <div className="mt-0.5 flex items-center justify-between text-[10px] text-muted-foreground tabular-nums">
                          <span>STM</span>
                          <span>{stm}%</span>
                        </div>
                        <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                          <div
                            className={cn(
                              'h-full transition-[width]',
                              stm < 25 ? 'bg-crimson' : stm < 50 ? 'bg-warning' : 'bg-teal',
                            )}
                            style={{ width: `${stm}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Side B Corner */}
            <div className="flex min-w-0 flex-col items-end gap-2">
              <div className="flex w-full items-end justify-end gap-1 sm:gap-3">
                {sideBMcs.map((mc) => {
                  const isActiveSpeaker = speaker?.id === mc.id;
                  const anim = getMcAnimForStage(
                    mc.id,
                    'B',
                    battle.phase,
                    latestEvent,
                    winnerFromResult,
                  );
                  const stm = Math.max(0, Math.min(100, Math.round(battle.stamina[mc.id] ?? 100)));

                  return (
                    <div key={mc.id} className="relative flex min-w-0 max-w-28 flex-1 flex-col items-center">
                      {isActiveSpeaker && latestEvent && (
                        <div key={latestEvent.id} className="spitter-bubble" data-pulse={isBeatPulse && !reducedMotion}>
                          <EmoteSprite kind={activeEmote ?? 'bars'} scale={1} />
                          <span lang={barLang(latestEvent)}>{latestEvent.text}</span>
                        </div>
                      )}
                      <div
                        className={cn(
                          'stage-rapper px-1',
                          isActiveSpeaker
                            ? 'stage-speaking'
                            : 'border-transparent',
                        )}
                      >
                        <McSprite shadow
                          appearance={mc.appearance}
                          anim={anim}
                          facing="left"
                          scale={sideBMcs.length > 1 ? 2 : 3}
                        />
                      </div>
                      <div className="mt-1.5 w-full rounded border border-border bg-card px-1.5 py-1 sm:px-2">
                        <div className="truncate font-[family-name:var(--font-game)] text-xs font-semibold text-crimson text-right">
                          <span className="side-shape" data-side="B" aria-hidden="true" />
                          {mc.stageName}
                        </div>
                        <div className="mt-0.5 flex items-center justify-between text-[10px] text-muted-foreground tabular-nums">
                          <span>STM</span>
                          <span>{stm}%</span>
                        </div>
                        <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                          <div
                            className={cn(
                              'h-full transition-[width]',
                              stm < 25 ? 'bg-crimson' : stm < 50 ? 'bg-warning' : 'bg-crimson/80',
                            )}
                            style={{ width: `${stm}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Active Speech Bubble Strip */}
        <div
          className={cn(
            'border-t px-4 py-3',
            latestEvent?.side === 'A'
              ? 'border-teal/50 bg-card'
              : latestEvent?.side === 'B'
                ? 'border-crimson/50 bg-card'
                : 'border-border bg-card',
          )}
        >
          {latestEvent ? (
            <div className={cn("battle-speech flex items-start gap-3", speakerSide === 'B' && "flex-row-reverse text-right")}>
              {speaker && <McPortrait appearance={speaker.appearance} facing={speakerSide === 'B' ? 'left' : 'right'} anim={latestEvent.kind === 'choke' ? 'choke' : latestEvent.kind === 'punchline' ? 'hype' : 'rap'} />}
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span
                    className={cn(
                      'font-[family-name:var(--font-pixel)] text-[11px]',
                      latestEvent.side === 'A'
                        ? 'text-teal'
                        : latestEvent.side === 'B'
                          ? 'text-crimson'
                          : 'text-gold',
                    )}
                  >
                    {latestEvent.mcId
                      ? getMcById(state, latestEvent.mcId)?.stageName ??
                        latestEvent.side
                      : latestEvent.side === 'A'
                        ? sideA.displayName
                        : latestEvent.side === 'B'
                          ? sideB.displayName
                          : 'ARENA'}
                  </span>
                  {speakerTactic && (
                    <span className="rounded border border-border bg-secondary px-1.5 py-0.5 text-[10px] text-muted-foreground">
                      {TACTICS[speakerTactic]?.name}
                    </span>
                  )}
                </div>
                <p lang={barLang(latestEvent)} className="wrap-break-word text-sm sm:text-base font-medium text-foreground leading-relaxed">
                  “{latestEvent.text}”
                </p>
              </div>
              {latestEvent.hypeDelta !== 0 && (
                <span
                  className={cn(
                    'rounded border px-2 py-0.5 font-[family-name:var(--font-game)] text-xs tabular-nums',
                    latestEvent.hypeDelta > 0
                      ? 'border-teal/50 bg-teal/15 text-teal'
                      : 'border-crimson/50 bg-crimson/15 text-crimson',
                  )}
                >
                  {latestEvent.hypeDelta > 0
                    ? `+${latestEvent.hypeDelta} Hype`
                    : `${latestEvent.hypeDelta} Hype`}
                </span>
              )}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              {replayResult ? 'Replay starting…' : 'Corner ready. Pick your tactic to drop the beat.'}
            </p>
          )}
        </div>
      </div>

      {/* Signed Crowd Hype Meter */}
      <SignedHypeMeter
        hype={displayedCrowdHype}
        sideAName={sideA.displayName}
        sideBName={sideB.displayName}
      />

      {/* PHASE 1: Round Strategy Picker */}
      {showStrategyPanel && (
        <div className="game-case space-y-3 p-3 sm:p-4" onKeyDown={(event) => {
          if (!/^[1-6]$/.test(event.key) || event.altKey || event.ctrlKey || event.metaKey ||
              event.shiftKey || event.repeat || event.nativeEvent.isComposing) return;
          const tactic = availableTactics[Number(event.key) - 1];
          if (tactic) {
            event.preventDefault();
            handleChooseTactic(tactic.id);
          }
        }}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 ref={tacticHeading} tabIndex={-1} aria-describedby="tactic-keys" className="font-game text-xl font-bold text-foreground sm:text-2xl">
                {t('chooseTactic')} · {battle.currentRound === 4 ? t('overTime') : t('round', { number: battle.currentRound })}
              </h3>
              <p className="text-sm text-muted-foreground">
                {battle.currentRound === 4
                  ? 'The regulation ballots were close. This extra round decides the match.'
                  : `Keep an eye on ${player.displayName}’s stamina.`}
              </p>
              {battle.setup.format === '2v2' && (
                <p className="font-game font-semibold text-teal">Team chemistry {getTeamChemistry(state, player.mcIds)}/100</p>
              )}
            </div>
            <Button variant="outline" aria-pressed={manualTiming} onClick={() => setManualTiming(!manualTiming)}>
              {t(manualTiming ? 'manualTiming' : 'autoTiming')}
            </Button>
            {(battle.phase === 'intro' || battle.phase === 'face_off') && (
              <button
                type="button"
                onClick={() => actions.advancePlayback(1)}
                className="inline-flex items-center gap-1.5 rounded border border-gold/50 bg-secondary px-3 py-1.5 font-[family-name:var(--font-game)] text-xs text-gold hover:bg-accent"
              >
                <StepForward className="h-3.5 w-3.5" />
                Advance Intro
              </button>
            )}
          </div>

          <p id="tactic-keys" className="text-sm text-muted-foreground">{t('tacticKeys')}</p>
          <div className="flex flex-wrap items-start gap-x-3">
            <div className="flex items-center gap-1"><span>{t('tactics')}</span><ContextTip topic={t('tactics')}>{t('tipTactics')}</ContextTip></div>
            <div className="flex items-center gap-1"><span>{t('stamina')}</span><ContextTip topic={t('stamina')}>{t('tipStamina')}</ContextTip></div>
            <div className="flex items-center gap-1"><span>{t('choke')}</span><ContextTip topic={t('choke')}>{t('tipChoke')}</ContextTip></div>
          </div>
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-3">
            {availableTactics.map((tactic, index) => {
              const beatsNames = availableTactics.filter((entry) => beatsTactic(tactic.id, entry.id))
                .map((entry) => entry.name)
                .join(', ');
              const weakNames = availableTactics.filter((entry) => beatsTactic(entry.id, tactic.id))
                .map((entry) => entry.name)
                .join(', ');
              const fitsBeat = currentBeat.suits.includes(tactic.id);
              const favoredBySide = playerMcs.some((mc) =>
                tactic.favoredBy.includes(mc.archetype),
              );
              const isKnown = tactic.teamOnly || playerMcs.some((mc) =>
                mc.knownTactics.includes(tactic.id),
              );
              const minStamina = Math.min(
                ...playerMcs.map((mc) => battle.stamina[mc.id] ?? 100),
              );
              const highChokeWarning =
                minStamina < tactic.staminaCost + 12 ||
                tactic.chokeModifier + (venue?.chokePressure ?? 0) >= 12;

              return (
                <button
                  key={tactic.id}
                  type="button"
                  aria-keyshortcuts={index < 6 ? String(index + 1) : undefined}
                  data-guide-target={index === 0 ? 'tactic' : undefined}
                  onClick={() => handleChooseTactic(tactic.id)}
                  className={cn(
                    'group flex min-w-0 flex-col justify-between rounded-md border border-border bg-secondary/45 p-2.5 text-left transition-colors hover:border-gold hover:bg-secondary focus-visible:outline-2 sm:p-3',
                    fitsBeat && 'border-teal/70 bg-sidebar',
                  )}
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="font-game text-base font-semibold leading-none text-foreground group-hover:text-gold sm:text-lg">
                        {index < 6 && <kbd aria-hidden="true" className="mr-1 rounded border border-input bg-card px-1 text-xs">{index + 1}</kbd>}
                        {tactic.name}
                      </span>
                      <div className="flex flex-wrap items-center gap-1">
                        {fitsBeat && (
                          <span className="rounded bg-teal px-1.5 py-0.5 text-xs font-semibold leading-tight text-cream">
                            {t('beatFit')}
                          </span>
                        )}
                        {favoredBySide && (
                          <span className="hidden rounded border border-gold/50 bg-gold/15 px-1.5 py-0.5 text-xs font-medium text-gold sm:inline">
                            {t('styleFit')}
                          </span>
                        )}
                        {!isKnown && (
                          <span className="hidden rounded border border-border bg-card px-1.5 py-0.5 text-xs text-muted-foreground sm:inline">
                            {t('freestyle')}
                          </span>
                        )}
                      </div>
                    </div>

                    <p className="hidden text-sm leading-snug text-muted-foreground sm:block">
                      {tactic.description}
                    </p>
                  </div>

                  <div className="mt-2 space-y-1 border-t border-border/70 pt-1.5 text-xs tabular-nums sm:mt-3">
                    <div className="flex flex-wrap items-center justify-between gap-x-2 text-foreground">
                      <span className="hidden sm:inline">
                        {STAT_LABELS[tactic.primaryStat]} +{' '}
                        {STAT_LABELS[tactic.secondaryStat]}
                      </span>
                      <span className="font-semibold text-muted-foreground">
                        {t('stamina')} −{tactic.staminaCost}
                      </span>
                    </div>
                    <div className="hidden sm:flex">
                      <span className="text-teal">{t('strongAgainst', { names: beatsNames })}</span>
                    </div>
                    <div className="hidden sm:flex">
                      <span className="text-crimson">{t('weakAgainst', { names: weakNames })}</span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-x-2">
                      <span className="hidden items-center gap-1 text-muted-foreground sm:inline-flex">
                        <Flame className="h-3 w-3 text-gold" />
                        Hype +{tactic.hypeSwing.min}..{tactic.hypeSwing.max}
                      </span>
                      <span
                        className={cn(
                          'inline-flex items-center gap-1',
                          highChokeWarning ? 'text-warning font-medium' : 'text-muted-foreground',
                        )}
                      >
                        {highChokeWarning && <AlertTriangle className="h-3 w-3" />}
                        {t('choke')}{!highChokeWarning && ` +${tactic.chokeModifier}%`}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
          <details className="rounded border border-border bg-muted px-3 sm:hidden">
            <summary className="min-h-11 cursor-pointer py-2.5 font-semibold text-teal">{t('tacticGuide')}</summary>
            <dl className="space-y-3 pb-3 text-sm">
              {availableTactics.map((tactic) => (
                <div key={tactic.id}>
                  <dt className="font-game text-base font-semibold">{tactic.name}</dt>
                  <dd>{tactic.description}</dd>
                  <dd className="text-teal">Beats {availableTactics.filter((entry) => beatsTactic(tactic.id, entry.id)).map((entry) => entry.name).join(', ')}.</dd>
                  <dd className="text-crimson">Weak against {availableTactics.filter((entry) => beatsTactic(entry.id, tactic.id)).map((entry) => entry.name).join(', ')}.</dd>
                </div>
              ))}
            </dl>
          </details>
        </div>
      )}
      {showStrategyPanel && battle.currentRound === 1 && (
        <div className="game-case p-3 sm:p-4"><JudgePanel ids={battle.setup.judgeIds} /></div>
      )}

      {/* PHASE 2: Live Verse Playback Controls */}
      {cue && !playbackPaused && (
        <RhythmWindow key={cue.event.id} kind={cue.kind} beatPhase={beatPhase} beatStartedAt={beatStartedAt}
          beatMs={currentBeat.bpm > 0 ? 60000 / currentBeat.bpm : 750}
          reducedMotion={reducedMotion} onResolve={handleTiming} />
      )}
      {(battle.phase === 'round_playing' || battle.phase === 'between_rounds') && (
        <div className="battle-playback-controls rounded-md border border-border bg-card p-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-muted-foreground tabular-nums">
            <Swords className="h-4 w-4 text-gold" />
            <span>
              {battle.phase === 'between_rounds'
                ? `Round ${battle.currentRound} complete.`
                : `${replayResult ? 'Replay' : 'Live playback'} · Event ${battle.playbackCursor}/${battle.log.length}`}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {battle.phase === 'round_playing' && (
              <>
                {!replayResult && (
                  <Button variant="outline" aria-pressed={manualTiming} onClick={() => setManualTiming(!manualTiming)}>
                    {t(manualTiming ? 'manualTiming' : 'autoTiming')}
                  </Button>
                )}
                <button
                  type="button"
                  onClick={() => setPlaybackPaused((p) => !p)}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded border border-border bg-secondary px-3 py-1.5 font-[family-name:var(--font-game)] text-xs text-foreground hover:bg-accent"
                >
                  {playbackPaused ? (
                    <>
                      <Play className="h-3.5 w-3.5 text-teal" />
                      {t('resume')}
                    </>
                  ) : (
                    <>
                      <Pause className="h-3.5 w-3.5 text-gold" />
                      {t('pause')}
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setSpeed((s) => (s === 1 ? 2 : 1))}
                  aria-label={`Playback speed ${speed}x`}
                  className={cn(
                    'inline-flex min-h-11 items-center gap-1 rounded border px-2.5 py-1.5 font-[family-name:var(--font-game)] text-xs tabular-nums',
                    speed === 2
                      ? 'border-gold/60 bg-gold/15 text-gold'
                      : 'border-border bg-secondary text-foreground hover:bg-accent',
                  )}
                >
                  <FastForward className="h-3.5 w-3.5" />
                  {speed}x
                </button>

                <button
                  type="button"
                  onClick={advance}
                  className="inline-flex min-h-11 items-center gap-1 rounded border border-border bg-secondary px-2.5 py-1.5 font-[family-name:var(--font-game)] text-xs text-foreground hover:bg-accent"
                >
                  <StepForward className="h-3.5 w-3.5" />
                  {t('next')}
                </button>

                {!replayResult && <button
                  type="button"
                  onClick={() => actions.skipRound()}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded border border-gold/50 bg-secondary px-3 py-1.5 font-[family-name:var(--font-game)] text-xs text-foreground hover:bg-accent"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                  {t('skipRound')}
                </button>}
              </>
            )}

            {battle.phase === 'between_rounds' && (
              <button
                type="button"
                onClick={() => actions.advancePlayback(1)}
                className="inline-flex items-center gap-1.5 rounded border border-gold/50 bg-primary px-3.5 py-1.5 font-[family-name:var(--font-game)] text-xs font-semibold text-primary-foreground hover:opacity-90"
              >
                <Zap className="h-3.5 w-3.5" />
                Next Round
              </button>
            )}
          </div>
        </div>
      )}
      {!replayResult && <p role="status" className={cn('font-game text-sm text-teal', !timingFeedback && 'sr-only')}>{timingFeedback}</p>}
      {replayResult && battle.phase === 'done' && (
        <div className="game-case flex flex-wrap items-center justify-between gap-2 p-3">
          <p className="font-game text-lg font-bold">{replayResult.verdict.callout}</p>
          <Button variant="outline" onClick={() => {
            setPlaybackPaused(false);
            setReplayCursor(0);
          }}>Replay Again</Button>
        </div>
      )}

      {/* PHASE 3: Judging & Verdict */}
      {!replayResult && (battle.phase === 'judging' || battle.phase === 'verdict' || battle.phase === 'done') && (
        <div className="space-y-4">
          {latestCompletedResult ? (
            <div className="space-y-4">
              <ScorecardDetails result={latestCompletedResult} state={state} />
              {onClose && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded border border-gold/50 bg-primary px-4 py-2 font-[family-name:var(--font-game)] text-sm font-semibold text-primary-foreground hover:opacity-90"
                  >
                    {t('backMatchmaking')}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-md border border-gold/50 bg-card p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-[family-name:var(--font-pixel)] text-base text-gold">
                    TIME! JUDGES DELIBERATING
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {battle.currentRound === 4 ? 'The judges are scoring the overtime round.' : 'Three judges are locking their scorecards across all 3 rounds.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleFinishBattle}
                  className="inline-flex min-h-11 items-center gap-2 rounded border border-gold/60 bg-primary px-4 py-2 font-[family-name:var(--font-game)] text-sm font-semibold text-primary-foreground hover:opacity-90"
                >
                  <Trophy className="h-4 w-4" />
                  {t('revealVerdict')}
                </button>
              </div>

              {/* Judge panel preview + round scores */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {battle.setup.judgeIds.map((jId) => {
                  const judge = JUDGES.find((j) => j.id === jId);
                  return (
                    <div
                      key={jId}
                      className="rounded border border-border bg-secondary/50 p-3 space-y-1"
                    >
                      <div className="flex items-center gap-2 font-[family-name:var(--font-game)] text-sm text-foreground">
                        <Shield className="h-3.5 w-3.5 text-gold" />
                        {judge?.name ?? jId}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {judge?.description ?? 'Scoring bars, delivery & crowd.'}
                      </p>
                    </div>
                  );
                })}
              </div>

              {battle.rounds.length > 0 && (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 text-xs tabular-nums">
                  {battle.rounds.map((r) => (
                    <div
                      key={r.number}
                      className="rounded border border-border bg-secondary/35 px-3 py-2 flex items-center justify-between"
                    >
                      <span className="font-[family-name:var(--font-game)] text-muted-foreground">
                        {r.number === 4 ? 'OT' : `R${r.number}`}
                      </span>
                      <span className="text-teal font-semibold">
                        {Math.round(r.performances.A.score)}
                      </span>
                      <span className="text-muted-foreground">vs</span>
                      <span className="text-crimson font-semibold">
                        {Math.round(r.performances.B.score)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Scrolling Live Play-by-Play Log */}
      <div className="rounded-md border border-border bg-card p-3 space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="font-[family-name:var(--font-game)] text-sm font-semibold text-foreground">
            {t(replayResult ? 'replayFeed' : 'liveFeed')}
          </h3>
          <span className="text-xs text-muted-foreground tabular-nums">
            {revealedEvents.length} lines
          </span>
        </div>

        <div ref={logRef} role="log" aria-label={t('log')} aria-live="polite" aria-relevant="additions" tabIndex={0} className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
          {revealedEvents.length === 0 ? (
            <div className="flex items-center gap-2 rounded border border-border/70 bg-secondary/30 px-3 py-3 text-xs text-muted-foreground">
              <Sparkles className="h-3.5 w-3.5 text-gold" />
              {t('waitingForRound', { number: battle.currentRound })}
            </div>
          ) : (
            revealedEvents.map((ev) => {
              const speaker = ev.mcId
                ? getMcById(state, ev.mcId)?.stageName
                : ev.side === 'A'
                  ? sideA.displayName
                  : ev.side === 'B'
                    ? sideB.displayName
                    : 'HOST';
              return (
                <div
                  key={ev.id}
                  className={cn(
                    'flex items-start justify-between gap-2 rounded border px-2.5 py-1.5 text-xs',
                    getEventLogTone(ev),
                  )}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-[family-name:var(--font-game)] text-[11px] tabular-nums">
                        {ev.round === 4 ? 'OT' : `R${ev.round}`}
                      </span>
                      <span className="font-[family-name:var(--font-game)] font-semibold">
                        {ev.side && <span className="side-shape" data-side={ev.side} aria-hidden="true" />}
                        {speaker}
                      </span>
                      {ev.popup && (
                        <span className="rounded bg-background/60 px-1.5 py-0.5 font-[family-name:var(--font-pixel)] text-[10px] text-gold">
                          {ev.popup}
                        </span>
                      )}
                    </div>
                    <p lang={barLang(ev)} className="wrap-break-word leading-snug">{ev.text}</p>
                  </div>
                  {ev.hypeDelta !== 0 && (
                    <span className="shrink-0 font-[family-name:var(--font-game)] tabular-nums">
                      {ev.hypeDelta > 0 ? `+${ev.hypeDelta}` : ev.hypeDelta}
                    </span>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </section>
  );
}
