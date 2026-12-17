import { hostArt, useRoomImage } from '@/sprites/roomArt';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePageVisible } from '@/lib/pageActivity';
import {
  AlertTriangle,
  SkipForward,
  StepForward,
} from 'lucide-react';
import { BEATS, JUDGES, TACTIC_LIST, VENUES_BY_ID, beatsTactic } from '@/data';
import { PEN_PREP } from '@/data/battle';
import { getBeatById, getMcById, getVenueById, useGame } from '@/engine';
import { getBattleTimingCue } from '@/engine/battle';
import { getTeamChemistry } from '@/engine/battleSim';
import { audioEngine } from '@/audio';
import { Button, Modal } from '@/components/ui';
import { cn } from '@/lib/utils';
import { EmoteSprite, McPortrait, McSprite, PixelIcon, VenueBackdrop } from '@/sprites';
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

const TACTIC_SHORT: Record<BattleTactic, string> = {
  wordplay_scheme: 'Wordplay',
  personals: 'Personals',
  comedy_angle: 'Comedy',
  speed_flow: 'Speed',
  rebuttal_counter: 'Rebuttal',
  haymaker: 'Haymaker',
  tag_team_haymaker: 'Tag Slam',
  relay_scheme: 'Relay',
};

const KAIRO_BAR =
  'rounded border-2 border-[#2a1d15] bg-[#fffdf5] shadow-[inset_0_2px_0_rgba(255,255,255,0.85),0_2px_0_#2a1d15]';

const ANYGMA_ID: ID = 'mc-ft-anygma';

function isHostEventKind(kind?: BattleEvent['kind']): boolean {
  return kind === 'host_call' || kind === 'round_start' || kind === 'time_call' || kind === 'verdict';
}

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
  if (!ev) return 'border-[#2a1d15] bg-[#fffdf5] text-[#2a1d15]';
  if (ev.kind === 'choke') return 'border-[#2a1d15] bg-[#fde9e9] text-[#992323]';
  if (ev.kind === 'rebuttal') return 'border-[#2a1d15] bg-[#e0f3ec] text-[#0e5a50]';
  if (ev.kind === 'punchline' || ev.kind === 'verdict') {
    return 'border-[#2a1d15] bg-[#ffbe2e] text-[#2a1d15]';
  }
  if (ev.kind === 'time_call') return 'border-[#2a1d15] bg-[#fff3d1] text-[#85400c]';
  return 'border-[#2a1d15] bg-[#fffdf5] text-[#2a1d15]';
}

function getEventLogTone(ev: BattleEvent) {
  if (ev.kind === 'choke') return 'border-[#a8292b] bg-[#fde9e9] text-[#7a1b1d]';
  if (ev.kind === 'rebuttal') return 'border-[#12645a] bg-[#e0f3ec] text-[#0c4b42]';
  if (ev.kind === 'punchline') return 'border-[#b9770e] bg-[#fff3cf] text-[#5e3406]';
  if (ev.side === 'A') return 'border-[#12645a]/60 bg-[#fffdf5] text-[#2a1d15]';
  if (ev.side === 'B') return 'border-[#a8292b]/60 bg-[#fffdf5] text-[#2a1d15]';
  return 'border-[#715235]/60 bg-[#f6efd9] text-[#4a3928]';
}

function StageHypeDock({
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
    <div className="absolute inset-x-0 bottom-0 z-20 flex items-center gap-1.5 border-t-2 border-[#2a1d15] bg-[#231711]/92 px-2 py-1">
      <span className="inline-flex shrink-0 items-center font-game text-[11px] font-bold text-[#7ee8dc]">
        <span className="side-shape" data-side="A" aria-hidden="true" />
        <span className="hidden max-w-[110px] truncate sm:inline">{sideAName}</span>
        <span className="sm:hidden" aria-hidden="true">A</span>
      </span>

      <div
        className="relative h-3 flex-1 overflow-hidden rounded-xs border border-[#0f0906] bg-[#3f2c21]"
        role="meter"
        aria-label="Crowd Hype Balance"
        aria-valuemin={-100}
        aria-valuemax={100}
        aria-valuenow={clamped}
      >
        <div
          className="absolute inset-y-0 right-1/2 bg-[#16a08c] shadow-[inset_0_1px_0_#7ee8dc] transition-[width] duration-300"
          style={{ width: `${aWidth}%` }}
        />
        <div
          className="absolute inset-y-0 left-1/2 bg-[#e0484c] shadow-[inset_0_1px_0_#ff9aa2] transition-[width] duration-300"
          style={{ width: `${bWidth}%` }}
        />
        <span
          aria-hidden="true"
          className={cn(
            'hype-needle absolute inset-y-0 w-1 -translate-x-1/2 border-x border-[#2a1d15] bg-[#ffbe2e] transition-[left]',
            Math.abs(clamped) > 55 && 'hot',
          )}
          style={{ left: `${50 - clamped / 2}%` }}
        />
        <div className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-[#fffdf5]/85" />
      </div>

      <span className="shrink-0 font-[family-name:var(--font-pixel)] text-[9px] leading-none tabular-nums text-[#fffdf5] sm:text-[10px]">
        <span className="hidden text-[#ffd666] sm:inline">HYPE </span>
        <span className={clamped > 0 ? 'text-[#7ee8dc]' : clamped < 0 ? 'text-[#ff9aa2]' : 'text-[#ffd666]'}>
          {clamped > 0 ? `+${clamped} A` : clamped < 0 ? `${clamped} B` : 'EVEN'}
        </span>
      </span>

      <span className="inline-flex shrink-0 items-center font-game text-[11px] font-bold text-[#ff9aa2]">
        <span className="hidden max-w-[110px] truncate sm:inline">{sideBName}</span>
        <span className="sm:hidden" aria-hidden="true">B</span>
        <span className="side-shape ml-1 mr-0!" data-side="B" aria-hidden="true" />
      </span>
    </div>
  );
}

function StageSpeechBubble({
  text,
  align,
  label,
  tag,
  emote,
  lang,
  pulse,
  accent,
}: {
  text: string;
  align: 'left' | 'center' | 'right';
  label?: string;
  tag?: string;
  emote?: EmoteKind | null;
  lang?: string;
  pulse?: boolean;
  accent: 'teal' | 'crimson' | 'gold';
}) {
  const posClass =
    align === 'left'
      ? 'left-0'
      : align === 'right'
        ? 'right-0'
        : 'left-1/2 -translate-x-1/2';
  const tailClass =
    align === 'left'
      ? 'left-6'
      : align === 'right'
        ? 'right-6'
        : 'left-1/2 -translate-x-1/2';
  const labelColor =
    accent === 'teal'
      ? 'text-[#0e5a50]'
      : accent === 'crimson'
        ? 'text-[#992323]'
        : 'text-[#85450b]';

  return (
    <div
      className={cn(
        'pointer-events-none absolute bottom-[calc(100%+6px)] z-30 flex w-max max-w-[175px] items-start gap-1.5 rounded border-2 border-[#2a1d15] bg-[#fffdf5] px-2 py-1 text-left text-[#2a1d15] shadow-[2px_2px_0_#2a1d15] transition-transform duration-100 sm:max-w-[265px] sm:px-2.5 sm:py-1.5',
        posClass,
        pulse && 'motion-safe:-translate-y-0.5',
      )}
    >
      {emote && (
        <span className="mt-0.5 shrink-0">
          <EmoteSprite kind={emote} scale={1} />
        </span>
      )}
      <div className="min-w-0 leading-tight">
        {(label || tag) && (
          <span className="mr-1 inline-flex items-center gap-1 align-baseline">
            {label && (
              <span className={cn('font-[family-name:var(--font-pixel)] text-[9px] font-bold uppercase', labelColor)}>
                {label}
              </span>
            )}
            {tag && (
              <span className="rounded-xs border border-[#824505]/45 bg-[#fff3d1] px-1 py-px font-game text-[8px] font-bold leading-none uppercase text-[#824505]">
                {tag}
              </span>
            )}
          </span>
        )}
        <span lang={lang} className="line-clamp-2 block font-game text-[11px] font-semibold leading-snug text-[#2a1d15] sm:line-clamp-3 sm:text-xs">
          {text}
        </span>
      </div>
      <span
        aria-hidden="true"
        className={cn(
          'absolute -bottom-[6px] size-2.5 rotate-45 border-r-2 border-b-2 border-[#2a1d15] bg-[#fffdf5]',
          tailClass,
        )}
      />
    </div>
  );
}

function replayEvents(result: BattleResult): BattleEvent[] {
  const events = result.rounds.flatMap((round) => round.events);
  const last = events.at(-1);
  if (!last) return events;
  return [
    ...events,
    {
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
    },
  ];
}

function replayState(result: BattleResult, log: BattleEvent[], cursor: number): BattleState {
  const currentRound = log[cursor - 1]?.round ?? 1;
  const round = result.rounds[currentRound - 1];
  const atEnd = log[cursor - 1]?.kind === 'verdict';
  const stamina = Object.fromEntries(
    round
      ? Object.values(round.performances).flatMap((performance) =>
          performance.mcIds.map((id) => [id, atEnd ? performance.staminaAfter : performance.staminaBefore]),
        )
      : [],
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

/** Shared single-screen arcade arena for live battles and saved replays. */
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
  const replayLog = useMemo(() => (replayResult ? replayEvents(replayResult) : []), [replayResult]);
  const replay = useMemo(
    () => (replayResult ? replayState(replayResult, replayLog, replayCursor) : null),
    [replayResult, replayLog, replayCursor],
  );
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
  const [completedResult, setCompletedResult] = useState<BattleResult | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [logOpen, setLogOpen] = useState(false);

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
    return getVenueById(battle.setup.venueId) ?? VENUES_BY_ID[battle.setup.venueId];
  }, [battle]);
  const venueBackdrop = venue?.backdrop ?? 'court';
  const unrevealedHype =
    battle?.log.slice(battle.playbackCursor).reduce((sum, ev) => sum + ev.hypeDelta, 0) ?? 0;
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
      setGuideOpen(false);
      setLogOpen(false);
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
    const music =
      phase === 'prep' || phase === 'choose_tactic'
        ? 'prebattle'
        : phase === 'round_playing' && !playbackPaused
          ? 'battle'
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
    const intervalMs = Math.max(260, Math.round((baseMs * readingMultiplier) / speed));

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
    setTimingFeedback(
      input === 'hit'
        ? cue?.kind === 'rebuttal'
          ? 'Live flip landed.'
          : 'On beat. Punchline boosted.'
        : input === 'miss'
          ? cue?.kind === 'rebuttal'
            ? 'Rebuttal window missed.'
            : 'Off beat. Choke risk increased.'
          : 'Auto timing used.',
    );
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
        <div className={cn('h-full min-h-0 overflow-y-auto space-y-3 pb-4', className)}>
          <div className={cn(KAIRO_BAR, 'flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-4')}>
            <h2 className="flex items-center gap-2 font-[family-name:var(--font-pixel)] text-sm text-[#85450b] sm:text-base">
              <PixelIcon name="trophy" size={16} />
              OFFICIAL BATTLE RESULT
            </h2>
            <button
              type="button"
              onClick={() => {
                setCompletedResult(null);
                onClose?.();
              }}
              className="min-h-11 rounded border-2 border-[#2a1d15] bg-[#ffbe2e] px-3.5 py-1.5 font-game text-sm font-bold text-[#2a1d15] shadow-[inset_0_2px_0_#ffe499,inset_0_-2px_0_#c9830c,0_2px_0_#2a1d15] hover:bg-[#ffc94d]"
            >
              Return to Hub
            </button>
          </div>
          <ScorecardDetails result={completedResult} state={state} />
        </div>
      );
    }

    return (
      <div className={cn(KAIRO_BAR, 'p-6 text-center space-y-3', className)}>
        <div className="mx-auto inline-flex size-12 items-center justify-center rounded border-2 border-[#2a1d15] bg-[#f6efd9]">
          <PixelIcon name="mic" size={24} />
        </div>
        <h2 className="font-[family-name:var(--font-pixel)] text-base text-[#2a1d15]">
          No Active Battle on Stage
        </h2>
        <p className="text-sm text-[#5a452e]">
          Book a showcase matchup or launch your next tournament bout to open the stage.
        </p>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded border-2 border-[#2a1d15] bg-[#f6efd9] px-4 py-2 font-game text-sm font-bold text-[#2a1d15] shadow-[0_2px_0_#2a1d15] hover:bg-[#ffbe2e]"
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
  const is2v2 = battle.setup.format === '2v2';
  const anygmaCompeting =
    sideA.mcIds.includes(ANYGMA_ID) || sideB.mcIds.includes(ANYGMA_ID);
  const hostName = anygmaCompeting ? 'GUEST HOST' : 'ANYGMA';
  const hostTag = anygmaCompeting ? undefined : 'HOST';
  const hostAlt = anygmaCompeting ? 'Guest Host' : 'Anygma — Battle Host';
  const hostStageLabel = anygmaCompeting ? t('guestHost') : t('host');

  if (battle.phase === 'prep') {
    return (
      <section
        className={cn('h-full min-h-0 min-w-0 overflow-y-auto space-y-3 pb-4', className)}
        aria-label="Battle preparation"
      >
        <header className={cn(KAIRO_BAR, 'px-3 py-2.5 sm:px-4')}>
          <h2 className="game-page-title">{venue?.name ?? 'Battle Stage'}</h2>
          <p className="mt-1 wrap-break-word font-game text-lg">
            <strong className="text-[#0e5a50]">
              <span className="side-shape" data-side="A" aria-hidden="true" />
              {sideA.displayName}
            </strong>
            {' vs '}
            <strong className="text-[#992323]">
              <span className="side-shape" data-side="B" aria-hidden="true" />
              {sideB.displayName}
            </strong>
          </p>
        </header>
        {errorMsg && (
          <p role="alert" className={cn(KAIRO_BAR, 'p-3 text-sm font-semibold text-[#992323]')}>
            {errorMsg}
          </p>
        )}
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
  const sideAHometown =
    !is2v2 && sideAMcs[0]?.hometown && sideAMcs[0].hometown !== 'Unlisted'
      ? sideAMcs[0].hometown
      : undefined;
  const sideBHometown =
    !is2v2 && sideBMcs[0]?.hometown && sideBMcs[0].hometown !== 'Unlisted'
      ? sideBMcs[0].hometown
      : undefined;

  const sideAStamina = sideAMcs.length
    ? Math.round(
        sideAMcs.reduce((sum, mc) => sum + Math.max(0, Math.min(100, battle.stamina[mc.id] ?? 100)), 0) /
          sideAMcs.length,
      )
    : 100;
  const sideBStamina = sideBMcs.length
    ? Math.round(
        sideBMcs.reduce((sum, mc) => sum + Math.max(0, Math.min(100, battle.stamina[mc.id] ?? 100)), 0) /
          sideBMcs.length,
      )
    : 100;

  const revealedEvents = battle.log.slice(0, battle.playbackCursor);
  const latestEvent = revealedEvents[revealedEvents.length - 1];
  const currentRoundObj = battle.rounds.find(
    (r) => r.number === (latestEvent?.round ?? battle.currentRound),
  );
  const hostCall = isHostEventKind(latestEvent?.kind);
  const speaker = hostCall
    ? undefined
    : latestEvent?.mcId
      ? getMcById(state, latestEvent.mcId)
      : latestEvent?.side === 'A'
        ? sideAMcs[0]
        : latestEvent?.side === 'B'
          ? sideBMcs[0]
          : undefined;
  const speakerSide = latestEvent?.side;
  const speakerTactic =
    speakerSide && currentRoundObj
      ? currentRoundObj.performances[speakerSide]?.tactic
      : undefined;
  const activeEmote = resolveEmoteForEvent(latestEvent, speakerTactic);
  const overlayCallout =
    latestEvent?.popup ??
    (latestEvent?.kind === 'punchline'
      ? latestEvent.impact >= 0.7
        ? 'OHHHHH!'
        : 'BARS!'
      : latestEvent?.kind === 'rebuttal'
        ? 'REBUTTAL!'
        : latestEvent?.kind === 'choke'
          ? 'CHOKE?!'
          : latestEvent?.kind === 'time_call'
            ? 'TIME!'
            : null);

  const isBeatPulse = currentBeat.bpm > 0 && beatPhase % 2 === 0;
  const winnerFromResult =
    replayResult && battle.phase === 'done'
      ? replayResult.verdict.winner
      : completedResult?.verdict.winner;

  const showStrategyPanel =
    battle.phase === 'choose_tactic' ||
    battle.phase === 'intro' ||
    battle.phase === 'face_off';

  const latestCompletedResult =
    completedResult ?? state.battles.results[battle.setup.id] ?? null;

  // When a live battle finishes and produces a scorecard inline, switch to scrollable scorecard view
  if (!replayResult && (battle.phase === 'judging' || battle.phase === 'verdict' || battle.phase === 'done') && latestCompletedResult) {
    return (
      <section
        aria-label="Live Battle Stage"
        className={cn('h-full min-h-0 min-w-0 overflow-y-auto space-y-3 pb-4', className)}
      >
        <div className={cn(KAIRO_BAR, 'flex flex-wrap items-center justify-between gap-2 px-3 py-2')}>
          <h2 className="flex items-center gap-2 font-[family-name:var(--font-pixel)] text-sm text-[#85450b]">
            <PixelIcon name="trophy" size={16} />
            {venue?.name ?? 'FLIPTOP STAGE'}
          </h2>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 rounded border-2 border-[#2a1d15] bg-[#ffbe2e] px-3.5 py-1.5 font-game text-sm font-bold text-[#2a1d15] shadow-[inset_0_2px_0_#ffe499,inset_0_-2px_0_#c9830c,0_2px_0_#2a1d15] hover:bg-[#ffc94d]"
            >
              {t('backMatchmaking')}
            </button>
          )}
        </div>
        <ScorecardDetails result={latestCompletedResult} state={state} />
      </section>
    );
  }

  const showSideABubble = !showStrategyPanel && Boolean(latestEvent && !hostCall && speakerSide === 'A');
  const showSideBBubble = !showStrategyPanel && Boolean(latestEvent && !hostCall && speakerSide === 'B');
  const showHostBubble = !showSideABubble && !showSideBBubble;
  const hostBubbleText =
    hostCall && latestEvent
      ? latestEvent.text
      : showStrategyPanel
        ? battle.currentRound === 4
          ? 'Overtime! Drop everything!'
          : 'Mga kasama! Make some noise!'
        : latestEvent?.text ?? 'Mga kasama! Make some noise!';

  const roundLabel = battle.currentRound === 4 ? 'OT' : `R${battle.currentRound}/3`;
  const prepCount = battle.setup.penPrep?.length ?? 0;

  const renderLogEntries = () =>
    revealedEvents.length === 0 ? (
      <div className="flex items-center gap-2 rounded border border-[#d4bc8c] bg-[#f6efd9] px-3 py-3 text-xs text-[#5a452e]">
        <PixelIcon name="star" size={14} />
        {t('waitingForRound', { number: battle.currentRound })}
      </div>
    ) : (
      revealedEvents.map((ev) => {
        const isHostLine = isHostEventKind(ev.kind) || (!ev.mcId && !ev.side);
        const lineSpeaker = isHostLine
          ? hostName
          : ev.mcId
            ? getMcById(state, ev.mcId)?.stageName
            : ev.side === 'A'
              ? sideA.displayName
              : sideB.displayName;
        return (
          <div
            key={ev.id}
            className={cn(
              'flex items-start justify-between gap-2 rounded border px-2.5 py-1.5 text-xs',
              getEventLogTone(ev),
            )}
          >
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-game text-[11px] font-bold tabular-nums">
                  {ev.round === 4 ? 'OT' : `Round ${ev.round}`}
                </span>
                <span className="font-game font-bold">
                  {!isHostLine && ev.side && <span className="side-shape" data-side={ev.side} aria-hidden="true" />}
                  {lineSpeaker}
                </span>
                {isHostLine && hostTag && (
                  <span className="rounded-xs border border-[#824505]/45 bg-[#fff3d1] px-1 py-px font-game text-[9px] font-bold leading-none text-[#824505]">
                    {hostTag}
                  </span>
                )}
                {ev.popup && (
                  <span className="rounded border border-[#2a1d15] bg-[#ffbe2e] px-1.5 py-0.5 font-[family-name:var(--font-pixel)] text-[9px] font-bold text-[#2a1d15]">
                    {ev.popup}
                  </span>
                )}
              </div>
              <p lang={barLang(ev)} className="wrap-break-word leading-snug">
                {ev.text}
              </p>
            </div>
            {ev.hypeDelta !== 0 && (
              <span className="shrink-0 font-game font-bold tabular-nums">
                {ev.hypeDelta > 0 ? `+${ev.hypeDelta}` : ev.hypeDelta}
              </span>
            )}
          </div>
        );
      })
    );

  return (
    <section
      aria-label={replayResult ? 'Battle Replay Stage' : 'Live Battle Stage'}
      className={cn('flex h-full min-h-0 min-w-0 flex-col gap-1.5 overflow-hidden', className)}
    >
      {/* 1. Top Compact Glossy VS HUD Bar (~52-56px) */}
      <header className={cn(KAIRO_BAR, 'grid shrink-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5 px-2 py-1 sm:gap-3 sm:px-3')}>
        {/* Side A Corner HUD */}
        <div className="flex min-w-0 items-center gap-1.5">
          {sideAMcs[0] && (
            <McPortrait
              mcId={sideAMcs[0].id}
              appearance={sideAMcs[0].appearance}
              anim={getMcAnimForStage(sideAMcs[0].id, 'A', battle.phase, latestEvent, winnerFromResult)}
              facing="right"
              size={36}
              className="hidden! size-8! shrink-0 sm:size-9! min-[340px]:block!"
            />
          )}
          <div className="min-w-0 flex-1">
            <div className="truncate font-game text-xs font-bold leading-tight text-[#0e5a50] sm:text-sm">
              <span className="side-shape" data-side="A" aria-hidden="true" />
              {sideA.displayName}
              {sideAHometown && (
                <span className="hidden text-[11px] font-medium text-[#5a452e] lg:inline">
                  {' · '}{sideAHometown}
                </span>
              )}
            </div>
            <div className="mt-0.5 flex items-center justify-between gap-1 text-[10px] font-bold leading-none tabular-nums text-[#5a452e]">
              <span>STM</span>
              <span className={sideAStamina < 25 ? 'text-[#992323]' : 'text-[#0e5a50]'}>
                {sideAStamina}%
              </span>
            </div>
            <div className="mt-0.5 space-y-0.5">
              {(is2v2 ? sideAMcs : sideAMcs.slice(0, 1)).map((mc) => {
                const stm = Math.max(0, Math.min(100, Math.round(battle.stamina[mc.id] ?? 100)));
                return (
                  <div
                    key={mc.id}
                    className={cn(
                      'w-full overflow-hidden rounded-xs border border-[#2a1d15] bg-[#e9dfca]',
                      is2v2 ? 'h-1' : 'h-1.5',
                    )}
                  >
                    <div
                      className={cn(
                        'h-full transition-[width] duration-200',
                        stm < 25 ? 'bg-[#d93b3b]' : stm < 50 ? 'bg-[#d97b16]' : 'bg-[#148f82]',
                      )}
                      style={{ width: `${stm}%` }}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Center Venue, Round Jewel, Beat EQ & Mute */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <div className="flex flex-col items-center justify-center text-center">
            <h2 className="max-w-[78px] truncate font-game text-[11px] font-bold leading-tight text-[#2a1d15] sm:max-w-[180px] sm:text-xs">
              {venue?.name ?? 'FLIPTOP STAGE'}
            </h2>
            <div className="mt-0.5 flex items-center gap-1">
              <span className="rounded border border-[#2a1d15] bg-[#ffbe2e] px-1.5 py-0.5 font-[family-name:var(--font-pixel)] text-[9px] font-bold leading-none tabular-nums text-[#2a1d15] shadow-[inset_0_1px_0_#fff0b8] sm:text-[10px]">
                {roundLabel}
              </span>
              {is2v2 && (
                <span className="hidden rounded border border-[#2a1d15] bg-[#f6efd9] px-1 py-0.5 font-game text-[10px] font-bold leading-none text-[#2a1d15] sm:inline">
                  2v2
                </span>
              )}
              {battle.setup.isTitleMatch && (
                <span className="hidden items-center gap-0.5 rounded border border-[#2a1d15] bg-[#12645a] px-1 py-0.5 font-game text-[10px] font-bold leading-none text-[#fffdf5] sm:inline-flex">
                  <PixelIcon name="trophy" size={10} />
                  Title
                </span>
              )}
              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded border border-[#2a1d15] px-1 py-0.5',
                  currentBeat.style !== 'acapella' && isBeatPulse && battle.phase === 'round_playing' && !reducedMotion
                    ? 'bg-[#fff0bd]'
                    : 'bg-[#f6efd9]',
                )}
              >
                <span className="beat-eq h-3!" aria-hidden="true">
                  {[1, 4, 2, 5, 3].map((n) => (
                    <i
                      key={n}
                      style={{
                        height:
                          currentBeat.bpm && !reducedMotion && !playbackPaused && battle.phase === 'round_playing'
                            ? 3 + ((beatPhase * n + n) % 9)
                            : 3,
                      }}
                    />
                  ))}
                </span>
                <span className="hidden font-game text-[10px] font-bold leading-none text-[#4a3928] md:inline">
                  {currentBeat.bpm > 0
                    ? `${currentBeat.name} · ${currentBeat.bpm}`
                    : /acapella/i.test(currentBeat.name)
                      ? currentBeat.name
                      : `${currentBeat.name} · ACAPELLA`}
                </span>
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleMute}
            className="inline-flex size-11 shrink-0 items-center justify-center rounded border-2 border-[#2a1d15] bg-[#f6efd9] text-[#2a1d15] shadow-[inset_0_1px_0_#fffdf5,0_2px_0_#2a1d15] hover:bg-[#ffbe2e] active:translate-y-[1px] active:shadow-none md:size-9"
            aria-label={t(muted ? 'unmuteAudio' : 'muteAudio')}
            title={muted ? 'Unmute audio' : 'Mute audio'}
          >
            <PixelIcon name={muted ? 'sound_off' : 'sound_on'} size={16} />
          </button>
        </div>

        {/* Side B Corner HUD */}
        <div className="flex min-w-0 flex-row-reverse items-center gap-1.5">
          {sideBMcs[0] && (
            <McPortrait
              mcId={sideBMcs[0].id}
              appearance={sideBMcs[0].appearance}
              anim={getMcAnimForStage(sideBMcs[0].id, 'B', battle.phase, latestEvent, winnerFromResult)}
              facing="left"
              size={36}
              className="hidden! size-8! shrink-0 sm:size-9! min-[340px]:block!"
            />
          )}
          <div className="min-w-0 flex-1 text-right">
            <div className="truncate font-game text-xs font-bold leading-tight text-[#992323] sm:text-sm">
              {sideBHometown && (
                <span className="hidden text-[11px] font-medium text-[#5a452e] lg:inline">
                  {sideBHometown}{' · '}
                </span>
              )}
              {sideB.displayName}
              <span className="side-shape ml-1 mr-0!" data-side="B" aria-hidden="true" />
            </div>
            <div className="mt-0.5 flex items-center justify-between gap-1 text-[10px] font-bold leading-none tabular-nums text-[#5a452e]">
              <span className="text-[#992323]">
                {sideBStamina}%
              </span>
              <span>STM</span>
            </div>
            <div className="mt-0.5 space-y-0.5">
              {(is2v2 ? sideBMcs : sideBMcs.slice(0, 1)).map((mc) => {
                const stm = Math.max(0, Math.min(100, Math.round(battle.stamina[mc.id] ?? 100)));
                return (
                  <div
                    key={mc.id}
                    className={cn(
                      'w-full overflow-hidden rounded-xs border border-[#2a1d15] bg-[#e9dfca]',
                      is2v2 ? 'h-1' : 'h-1.5',
                    )}
                  >
                    <div
                      className={cn(
                        'ml-auto h-full transition-[width] duration-200',
                        stm < 25 ? 'bg-[#b82020]' : stm < 50 ? 'bg-[#d97b16]' : 'bg-[#d94448]',
                      )}
                      style={{ width: `${stm}%` }}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </header>

      {errorMsg && (
        <div
          role="alert"
          className="flex shrink-0 items-center gap-2 rounded border-2 border-[#2a1d15] bg-[#fde9e9] px-2.5 py-1 text-xs font-semibold text-[#992323]"
        >
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{errorMsg}</span>
        </div>
      )}

      {/* 2. Middle Full-Bleed Battle Stage */}
      <div className="battle-floor relative min-h-[190px] flex-1 overflow-hidden rounded border-2 border-[#2a1d15] bg-[#1b120d] shadow-[0_3px_0_#2a1d15]">
        {/* Venue Backdrop Canvas */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <VenueBackdrop
            backdrop={venue?.backdrop ?? 'court'}
            hype={displayedCrowdHype}
            beatPhase={beatPhase}
            reducedMotion={reducedMotion}
            paused={playbackPaused}
            impact={
              !reduceFlashing && latestEvent && (latestEvent.impact >= 0.7 || latestEvent.kind === 'choke')
                ? latestEvent.id
                : undefined
            }
            className="h-full w-full"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#1a0f0a]/25 via-transparent to-[#1a0f0a]/30" />
        </div>

        {/* Replay Back Button / Mobile Beat Pill */}
        <div className="pointer-events-none absolute inset-x-2 top-1.5 z-20 flex items-center justify-between gap-2">
          {replayResult ? (
            <Button
              variant="outline"
              size="xs"
              className="pointer-events-auto border-2 border-[#2a1d15] bg-[#fffdf5] text-xs font-bold text-[#2a1d15]"
              onClick={onClose}
            >
              {t('backHistory')}
            </Button>
          ) : (
            <span className="rounded border border-[#2a1d15] bg-[#fffdf5]/92 px-1.5 py-0.5 font-[family-name:var(--font-pixel)] text-[9px] font-bold text-[#2a1d15] md:hidden">
              {currentBeat.bpm > 0 ? `${currentBeat.bpm} BPM` : 'ACAPELLA'}
            </span>
          )}
        </div>

        {/* Angled Impact Callout Stamp */}
        {overlayCallout && (
          <div className="pointer-events-none absolute inset-x-0 top-1.5 z-40 flex justify-center px-3">
            <div
              key={battle.playbackCursor}
              className={cn(
                'arena-stamp px-2.5 py-0.5 font-[family-name:var(--font-pixel)] text-xs font-bold sm:px-3 sm:py-1 sm:text-sm',
                getCalloutTone(latestEvent),
                !reducedMotion && !reduceFlashing && latestEvent && latestEvent.impact >= 0.7 && 'battle-impact',
              )}
            >
              {overlayCallout}
            </div>
          </div>
        )}

        {/* Confetti on Beat Hit / Live Flip */}
        {!reducedMotion && !reduceFlashing && ['On beat!', 'Live flip!'].includes(latestEvent?.popup ?? '') && (
          <div aria-hidden="true" className="crowd-confetti">
            {Array.from({ length: 12 }, (_, i) => (
              <i key={i} style={{ left: `${8 + i * 7}%`, top: `${12 + (i % 3) * 8}%` }} />
            ))}
          </div>
        )}

        {/* Unified Stage Floor Baseline Row: Side A, Host, Side B */}
        <div className="pointer-events-none absolute inset-x-0 bottom-[14%] z-10 flex items-end justify-between px-3 sm:px-[13%] md:px-[17%]">
          {/* Side A MC(s) */}
          <div className="relative flex items-end">
            {showSideABubble && latestEvent && (
              <StageSpeechBubble
                key={latestEvent.id}
                text={latestEvent.text}
                align="left"
                emote={activeEmote}
                lang={barLang(latestEvent)}
                pulse={isBeatPulse && !reducedMotion}
                accent="teal"
              />
            )}
            <div className="flex items-end">
              {sideAMcs.map((mc, idx) => {
                const isActiveSpeaker = !showStrategyPanel && speaker?.id === mc.id;
                const anim = getMcAnimForStage(mc.id, 'A', battle.phase, latestEvent, winnerFromResult);
                const isPartner = is2v2 && idx > 0;
                return (
                  <div
                    key={mc.id}
                    className={cn(
                      'relative flex flex-col items-center justify-end',
                      isPartner
                        ? '-ml-4 z-0 w-[56px] -translate-y-1.5 sm:-ml-5 sm:w-[70px]'
                        : is2v2
                          ? 'z-10 w-[64px] sm:w-[80px]'
                          : 'z-10 w-[80px] sm:w-[96px]',
                      isActiveSpeaker && 'stage-speaking',
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className="absolute bottom-[1px] left-1/2 h-2.5 w-[76%] -translate-x-1/2 rounded-full bg-[#1a0f09]/60"
                    />
                    <McSprite
                      appearance={mc.appearance}
                      anim={anim}
                      dir="se"
                      facing="right"
                      scale={3}
                      shadow={false}
                      className="relative z-10 h-auto! w-full!"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Center-Stage Host */}
          <div className="relative flex flex-col items-center justify-end" aria-label={hostStageLabel}>
            {showHostBubble && (
              <StageSpeechBubble
                key={`host-${latestEvent?.id ?? 'idle'}-${showStrategyPanel ? battle.currentRound : 'live'}`}
                text={hostBubbleText}
                align="center"
                label={hostName}
                tag={hostTag}
                pulse={hostCall && isBeatPulse && !reducedMotion}
                accent="gold"
              />
            )}
            <span
              aria-hidden="true"
              className="absolute bottom-[1px] left-1/2 h-2.5 w-[72%] -translate-x-1/2 rounded-full bg-[#1a0f09]/60"
            />
            {host && (
              <img
                key={latestEvent?.id}
                alt={hostAlt}
                src={host.src}
                className={cn(
                  'pixel relative z-10 translate-y-[2px] object-contain object-bottom',
                  is2v2 ? 'size-[84px] sm:size-[102px]' : 'size-[96px] sm:size-[116px]',
                  !reducedMotion && hostCall && 'host-call',
                )}
              />
            )}
            <span
              aria-hidden="true"
              className="absolute -bottom-1 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-xs border border-[#2a1d15] bg-[#fff3d1]/95 px-1.5 py-px font-[family-name:var(--font-pixel)] text-[8px] font-bold leading-none text-[#2a1d15] shadow-[0_1px_0_#2a1d15]"
            >
              {hostName}
            </span>
          </div>

          {/* Side B MC(s) */}
          <div className="relative flex items-end justify-end">
            {showSideBBubble && latestEvent && (
              <StageSpeechBubble
                key={latestEvent.id}
                text={latestEvent.text}
                align="right"
                emote={activeEmote}
                lang={barLang(latestEvent)}
                pulse={isBeatPulse && !reducedMotion}
                accent="crimson"
              />
            )}
            <div className="flex flex-row-reverse items-end">
              {sideBMcs.map((mc, idx) => {
                const isActiveSpeaker = !showStrategyPanel && speaker?.id === mc.id;
                const anim = getMcAnimForStage(mc.id, 'B', battle.phase, latestEvent, winnerFromResult);
                const isPartner = is2v2 && idx > 0;
                return (
                  <div
                    key={mc.id}
                    className={cn(
                      'relative flex flex-col items-center justify-end',
                      isPartner
                        ? '-mr-4 z-0 w-[56px] -translate-y-1.5 sm:-mr-5 sm:w-[70px]'
                        : is2v2
                          ? 'z-10 w-[64px] sm:w-[80px]'
                          : 'z-10 w-[80px] sm:w-[96px]',
                      isActiveSpeaker && 'stage-speaking',
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className="absolute bottom-[1px] left-1/2 h-2.5 w-[76%] -translate-x-1/2 rounded-full bg-[#1a0f09]/60"
                    />
                    <McSprite
                      appearance={mc.appearance}
                      anim={anim}
                      dir="sw"
                      facing="left"
                      scale={3}
                      shadow={false}
                      className="relative z-10 h-auto! w-full!"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Docked Inline Crowd Hype Tug-of-War Meter */}
        <StageHypeDock
          hype={displayedCrowdHype}
          sideAName={sideA.displayName}
          sideBName={sideB.displayName}
        />
      </div>

      {/* 3. Bottom Fixed Control Deck (fits cleanly without scrolling on 390x844 & 1280x800) */}
      <div className="max-h-[58%] min-h-0 shrink-0 overflow-y-auto space-y-1.5">
        {/* PHASE 1: Round Strategy Picker */}
        {showStrategyPanel && (
          <div
            className={cn(KAIRO_BAR, 'space-y-1.5 p-2 sm:space-y-2 sm:p-2.5')}
            onKeyDown={(event) => {
              if (
                !/^[1-6]$/.test(event.key) ||
                event.altKey ||
                event.ctrlKey ||
                event.metaKey ||
                event.shiftKey ||
                event.repeat ||
                event.nativeEvent.isComposing
              )
                return;
              const tactic = availableTactics[Number(event.key) - 1];
              if (tactic) {
                event.preventDefault();
                handleChooseTactic(tactic.id);
              }
            }}
          >
            <div className="flex items-center justify-between gap-1.5">
              <div className="min-w-0">
                <h3
                  ref={tacticHeading}
                  tabIndex={-1}
                  aria-describedby="tactic-keys"
                  className="font-game text-[15px] font-bold leading-tight text-[#2a1d15] sm:text-lg"
                >
                  {t('chooseTactic')} ·{' '}
                  {battle.currentRound === 4 ? t('overTime') : t('round', { number: battle.currentRound })}
                </h3>
                <span id="tactic-keys" className="sr-only">
                  {t('tacticKeys')}
                </span>
                {is2v2 && (
                  <p className="font-game text-[11px] font-semibold leading-none text-[#0e5a50]">
                    Team chemistry {getTeamChemistry(state, player.mcIds)}/100
                  </p>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  aria-pressed={manualTiming}
                  onClick={() => setManualTiming(!manualTiming)}
                  className={cn(
                    'inline-flex min-h-11 items-center justify-center rounded border-2 border-[#2a1d15] px-2 py-1 font-game text-xs font-bold whitespace-nowrap shadow-[inset_0_1px_0_rgba(255,255,255,0.7),0_2px_0_#2a1d15] active:translate-y-[1px] active:shadow-none md:min-h-9 sm:px-2.5',
                    manualTiming
                      ? 'bg-[#e0f3ec] text-[#0e5a50]'
                      : 'bg-[#f6efd9] text-[#4a3928]',
                  )}
                >
                  {t(manualTiming ? 'manualTiming' : 'autoTiming')}
                </button>
                <button
                  type="button"
                  onClick={() => setGuideOpen(true)}
                  className="inline-flex min-h-11 items-center justify-center gap-1 rounded border-2 border-[#2a1d15] bg-[#f6efd9] px-2 py-1 font-game text-xs font-bold whitespace-nowrap text-[#2a1d15] shadow-[inset_0_1px_0_#fffdf5,0_2px_0_#2a1d15] hover:bg-[#ffbe2e] active:translate-y-[1px] active:shadow-none md:min-h-9 sm:px-2.5"
                >
                  <PixelIcon name="star" size={12} />
                  <span>{t('judges')}</span>
                  {prepCount > 0 && (
                    <span className="rounded bg-[#12645a] px-1 text-[10px] leading-tight tabular-nums text-[#fffdf5]">
                      {prepCount}
                    </span>
                  )}
                </button>
                {(battle.phase === 'intro' || battle.phase === 'face_off') && (
                  <button
                    type="button"
                    onClick={() => actions.advancePlayback(1)}
                    className="inline-flex min-h-11 items-center gap-1 rounded border-2 border-[#2a1d15] bg-[#ffbe2e] px-2 py-1 font-game text-xs font-bold whitespace-nowrap text-[#2a1d15] shadow-[0_2px_0_#2a1d15] md:min-h-9"
                  >
                    <StepForward className="h-3.5 w-3.5" />
                    Advance Intro
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {availableTactics.map((tactic, index) => {
                const beatsList = availableTactics.filter((entry) => beatsTactic(tactic.id, entry.id));
                const beatsShort = beatsList.map((entry) => TACTIC_SHORT[entry.id]).join('/');
                const fitsBeat = currentBeat.suits.includes(tactic.id);
                const favoredBySide = playerMcs.some((mc) =>
                  tactic.favoredBy.includes(mc.archetype),
                );
                const isKnown =
                  tactic.teamOnly ||
                  playerMcs.some((mc) => mc.knownTactics.includes(tactic.id));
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
                      'group flex min-h-[54px] min-w-0 flex-col justify-between rounded border-2 border-[#2a1d15] px-1.5 py-1.5 text-left transition-colors shadow-[inset_0_2px_0_rgba(255,255,255,0.75),inset_0_-2px_0_rgba(42,29,21,0.14),0_2px_0_#2a1d15] hover:bg-[#ffe7a3] active:translate-y-[1px] active:shadow-none focus-visible:outline-2 sm:min-h-[68px] sm:px-2.5 sm:py-2',
                      fitsBeat
                        ? 'bg-[#dcf3ea] shadow-[inset_0_2px_0_#ffffff,inset_0_-2px_0_#88c7b2,0_2px_0_#2a1d15]'
                        : favoredBySide
                          ? 'bg-[#fff3d1]'
                          : 'bg-[#f6efd9]',
                    )}
                  >
                    <div className="flex w-full items-start justify-between gap-1">
                      <span className="min-w-0 truncate font-game text-xs font-bold leading-tight tracking-tight text-[#2a1d15] sm:text-base sm:tracking-normal">
                        {index < 6 && (
                          <kbd
                            aria-hidden="true"
                            className="mr-1 inline-flex size-4 shrink-0 items-center justify-center rounded-xs border border-[#2a1d15] bg-[#fffdf5] font-[family-name:var(--font-pixel)] text-[9px] font-bold leading-none text-[#2a1d15]"
                          >
                            {index + 1}
                          </kbd>
                        )}
                        {tactic.name}
                      </span>
                      <div className="flex shrink-0 items-center gap-0.5">
                        {fitsBeat && (
                          <span
                            title={t('beatFit')}
                            className="inline-flex items-center gap-0.5 rounded-xs border border-[#2a1d15] bg-[#12645a] px-1 py-0.5 font-game text-[10px] font-bold leading-none whitespace-nowrap text-[#fffdf5] sm:px-1.5"
                          >
                            <PixelIcon name="flame" size={10} />
                            <span className="hidden sm:inline">{t('beatFit')}</span>
                            <span className="sr-only sm:hidden">{t('beatFit')}</span>
                          </span>
                        )}
                        {favoredBySide && !fitsBeat && (
                          <span className="inline-flex items-center gap-0.5 rounded-xs border border-[#2a1d15] bg-[#ffbe2e] px-1 py-0.5 font-game text-[10px] font-bold leading-none whitespace-nowrap text-[#2a1d15] sm:px-1.5">
                            <PixelIcon name="star" size={10} />
                            <span className="hidden sm:inline">{t('styleFit')}</span>
                          </span>
                        )}
                        {!isKnown && !fitsBeat && !favoredBySide && (
                          <span className="hidden rounded-xs border border-[#715235] bg-[#fffdf5] px-1 py-0.5 text-[10px] leading-none text-[#5a452e] sm:inline">
                            {t('freestyle')}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-1 flex w-full items-center justify-between gap-1 text-[11px] leading-none tabular-nums">
                      <span className="shrink-0 font-bold text-[#3f2d1f]">
                        STM −{tactic.staminaCost}
                      </span>
                      {beatsShort && (
                        <span
                          aria-hidden="true"
                          className="min-w-0 truncate font-semibold text-[#0e5a50]"
                        >
                          ↑{beatsShort}
                        </span>
                      )}
                      {highChokeWarning && (
                        <span
                          className="inline-flex shrink-0 items-center gap-0.5 font-bold text-[#992323]"
                          title={`${t('choke')} +${tactic.chokeModifier}%`}
                        >
                          <AlertTriangle className="h-3 w-3" />
                          <span className="hidden sm:inline">+{tactic.chokeModifier}%</span>
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* PHASE 2: Live Verse Playback Controls */}
        {cue && !playbackPaused && (
          <RhythmWindow
            key={cue.event.id}
            kind={cue.kind}
            beatPhase={beatPhase}
            beatStartedAt={beatStartedAt}
            beatMs={currentBeat.bpm > 0 ? 60000 / currentBeat.bpm : 750}
            reducedMotion={reducedMotion}
            onResolve={handleTiming}
          />
        )}

        {(battle.phase === 'round_playing' || battle.phase === 'between_rounds' || (replayResult && battle.phase === 'done')) && (
          <div className={cn(KAIRO_BAR, 'space-y-1.5 p-2 sm:p-2.5')}>
            {/* Compact Lyric Ticker */}
            <div
              className={cn(
                'flex min-h-[50px] items-center gap-2 rounded border-2 border-[#2a1d15] px-2 py-1.5',
                latestEvent?.side === 'A'
                  ? 'bg-[#edf8f4]'
                  : latestEvent?.side === 'B'
                    ? 'bg-[#fdf0f0]'
                    : 'bg-[#f6efd9]',
                speakerSide === 'B' && !hostCall && 'flex-row-reverse text-right',
              )}
            >
              {speaker ? (
                <McPortrait
                  mcId={speaker.id}
                  appearance={speaker.appearance}
                  facing={speakerSide === 'B' ? 'left' : 'right'}
                  anim={latestEvent?.kind === 'choke' ? 'choke' : latestEvent?.kind === 'punchline' ? 'hype' : 'rap'}
                  size={36}
                  className="shrink-0"
                />
              ) : host ? (
                <div className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-xs border-2 border-[#2a1d15] bg-[#fff0bd]">
                  <img src={host.src} alt="" aria-hidden="true" className="pixel size-8 object-contain" />
                </div>
              ) : null}

              <div className="min-w-0 flex-1">
                {latestEvent ? (
                  <>
                    <div
                      className={cn(
                        'flex flex-wrap items-center gap-1.5 text-[11px] leading-none',
                        speakerSide === 'B' && !hostCall && 'justify-end',
                      )}
                    >
                      <span
                        className={cn(
                          'font-[family-name:var(--font-pixel)] text-[10px] font-bold',
                          !speaker
                            ? 'text-[#85450b]'
                            : latestEvent.side === 'A'
                              ? 'text-[#0e5a50]'
                              : latestEvent.side === 'B'
                                ? 'text-[#992323]'
                                : 'text-[#85450b]',
                        )}
                      >
                        {!speaker
                          ? hostName
                          : latestEvent.mcId
                            ? getMcById(state, latestEvent.mcId)?.stageName ?? latestEvent.side
                            : latestEvent.side === 'A'
                              ? sideA.displayName
                              : sideB.displayName}
                      </span>
                      {!speaker && hostTag && (
                        <span className="rounded-xs border border-[#824505]/45 bg-[#fff3d1] px-1 py-0.5 font-game text-[9px] font-bold leading-none text-[#824505]">
                          {hostTag}
                        </span>
                      )}
                      {speakerTactic && (
                        <span className="rounded border border-[#2a1d15]/50 bg-[#fffdf5] px-1 py-0.5 text-[10px] font-semibold text-[#5a452e]">
                          {TACTIC_SHORT[speakerTactic]}
                        </span>
                      )}
                      {latestEvent.hypeDelta !== 0 && (
                        <span
                          className={cn(
                            'rounded border border-[#2a1d15] px-1 py-0.5 font-game text-[10px] font-bold tabular-nums',
                            latestEvent.hypeDelta > 0
                              ? 'bg-[#12645a] text-[#fffdf5]'
                              : 'bg-[#a8292b] text-[#fffdf5]',
                          )}
                        >
                          {latestEvent.hypeDelta > 0 ? `+${latestEvent.hypeDelta}` : latestEvent.hypeDelta}
                        </span>
                      )}
                    </div>
                    <p
                      lang={barLang(latestEvent)}
                      className="mt-1 line-clamp-2 wrap-break-word text-xs font-medium leading-snug text-[#2a1d15] sm:text-sm"
                    >
                      “{latestEvent.text}”
                    </p>
                  </>
                ) : (
                  <p className="text-xs text-[#5a452e] sm:text-sm">
                    {replayResult ? 'Replay starting…' : 'Corner ready. Pick your tactic to drop the beat.'}
                  </p>
                )}
              </div>
            </div>

            {/* Compact Playback Bar */}
            {replayResult && battle.phase === 'done' ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-game text-sm font-bold text-[#2a1d15] sm:text-base">
                  {replayResult.verdict.callout}
                </p>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setLogOpen(true)}
                    className="inline-flex min-h-11 items-center gap-1 rounded border-2 border-[#2a1d15] bg-[#f6efd9] px-2.5 py-1 font-game text-xs font-bold text-[#2a1d15] shadow-[0_2px_0_#2a1d15] md:min-h-9"
                  >
                    <PixelIcon name="log" size={13} />
                    Log ({revealedEvents.length})
                  </button>
                  <Button
                    variant="primary"
                    className="min-h-11 border-2 border-[#2a1d15] bg-[#ffbe2e] px-3 text-xs font-bold text-[#2a1d15] shadow-[inset_0_2px_0_#ffe499,0_2px_0_#2a1d15] md:min-h-9"
                    onClick={() => {
                      setPlaybackPaused(false);
                      setReplayCursor(0);
                    }}
                  >
                    Replay Again
                  </Button>
                </div>
              </div>
            ) : (
              <div className="battle-playback-controls flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5 text-[11px] font-bold tabular-nums text-[#5a452e] sm:text-xs">
                  <PixelIcon name="battle" size={14} />
                  <span>
                    {battle.phase === 'between_rounds'
                      ? `Round ${battle.currentRound} complete.`
                      : `${replayResult ? 'Replay' : 'Live playback'} · Event ${battle.playbackCursor}/${battle.log.length}`}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1">
                  {battle.phase === 'round_playing' && (
                    <>
                      {!replayResult && (
                        <button
                          type="button"
                          aria-pressed={manualTiming}
                          onClick={() => setManualTiming(!manualTiming)}
                          className={cn(
                            'inline-flex min-h-11 items-center justify-center rounded border-2 border-[#2a1d15] px-2 py-1 font-game text-xs font-bold whitespace-nowrap shadow-[0_2px_0_#2a1d15] active:translate-y-[1px] md:min-h-9',
                            manualTiming ? 'bg-[#e0f3ec] text-[#0e5a50]' : 'bg-[#f6efd9] text-[#4a3928]',
                          )}
                        >
                          {t(manualTiming ? 'manualTiming' : 'autoTiming')}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setPlaybackPaused((p) => !p)}
                        className="inline-flex min-h-11 items-center gap-1 rounded border-2 border-[#2a1d15] bg-[#f6efd9] px-2 py-1 font-game text-xs font-bold whitespace-nowrap text-[#2a1d15] shadow-[0_2px_0_#2a1d15] hover:bg-[#ffbe2e] active:translate-y-[1px] md:min-h-9 sm:px-2.5"
                      >
                        <PixelIcon name={playbackPaused ? 'play' : 'pause'} size={13} />
                        {playbackPaused ? t('resume') : t('pause')}
                      </button>

                      <button
                        type="button"
                        onClick={() => setSpeed((s) => (s === 1 ? 2 : 1))}
                        aria-label={`Playback speed ${speed}x`}
                        className={cn(
                          'inline-flex min-h-11 items-center gap-1 rounded border-2 border-[#2a1d15] px-2 py-1 font-game text-xs font-bold tabular-nums shadow-[0_2px_0_#2a1d15] active:translate-y-[1px] md:min-h-9',
                          speed === 2 ? 'bg-[#ffbe2e] text-[#2a1d15]' : 'bg-[#f6efd9] text-[#2a1d15]',
                        )}
                      >
                        <PixelIcon name="fast" size={13} />
                        {speed}x
                      </button>

                      <button
                        type="button"
                        onClick={advance}
                        className="inline-flex min-h-11 items-center gap-1 rounded border-2 border-[#2a1d15] bg-[#f6efd9] px-2 py-1 font-game text-xs font-bold whitespace-nowrap text-[#2a1d15] shadow-[0_2px_0_#2a1d15] hover:bg-[#ffbe2e] active:translate-y-[1px] md:min-h-9"
                      >
                        <StepForward className="h-3.5 w-3.5" aria-hidden="true" />
                        {t('next')}
                      </button>

                      {!replayResult && (
                        <button
                          type="button"
                          onClick={() => actions.skipRound()}
                          className="inline-flex min-h-11 items-center gap-1 rounded border-2 border-[#2a1d15] bg-[#ffbe2e] px-2 py-1 font-game text-xs font-bold whitespace-nowrap text-[#2a1d15] shadow-[inset_0_1px_0_#ffe499,0_2px_0_#2a1d15] hover:bg-[#ffc94d] active:translate-y-[1px] md:min-h-9 sm:px-2.5"
                        >
                          <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
                          {t('skipRound')}
                        </button>
                      )}
                    </>
                  )}

                  {battle.phase === 'between_rounds' && (
                    <button
                      type="button"
                      onClick={() => actions.advancePlayback(1)}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded border-2 border-[#2a1d15] bg-[#ffbe2e] px-3.5 py-1.5 font-game text-xs font-bold text-[#2a1d15] shadow-[inset_0_2px_0_#ffe499,0_2px_0_#2a1d15] hover:bg-[#ffc94d] md:min-h-9"
                    >
                      <PixelIcon name="play" size={13} />
                      Next Round
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setLogOpen(true)}
                    className="inline-flex min-h-11 items-center gap-1 rounded border-2 border-[#2a1d15] bg-[#f6efd9] px-2 py-1 font-game text-xs font-bold whitespace-nowrap tabular-nums text-[#2a1d15] shadow-[0_2px_0_#2a1d15] hover:bg-[#e0f3ec] active:translate-y-[1px] md:min-h-9"
                  >
                    <PixelIcon name="log" size={13} />
                    Log ({revealedEvents.length})
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {!replayResult && (
          <p role="status" className={cn('font-game text-xs font-bold text-[#0e5a50]', !timingFeedback && 'sr-only')}>
            {timingFeedback}
          </p>
        )}

        {/* PHASE 3: Judging & Verdict CTA */}
        {!replayResult && (battle.phase === 'judging' || battle.phase === 'verdict' || battle.phase === 'done') && (
          <div className={cn(KAIRO_BAR, 'space-y-2 p-2.5 sm:p-3')}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-[family-name:var(--font-pixel)] text-sm font-bold text-[#85450b] sm:text-base">
                  TIME! JUDGES DELIBERATING
                </h3>
                <p className="text-xs text-[#5a452e]">
                  {battle.currentRound === 4
                    ? 'The judges are scoring the overtime round.'
                    : 'Three judges are locking their scorecards across all 3 rounds.'}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setLogOpen(true)}
                  className="inline-flex min-h-11 items-center gap-1 rounded border-2 border-[#2a1d15] bg-[#f6efd9] px-2.5 py-1.5 font-game text-xs font-bold text-[#2a1d15] shadow-[0_2px_0_#2a1d15]"
                >
                  <PixelIcon name="log" size={13} />
                  Log ({revealedEvents.length})
                </button>
                <button
                  type="button"
                  onClick={handleFinishBattle}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded border-2 border-[#2a1d15] bg-[#ffbe2e] px-4 py-2 font-game text-sm font-bold text-[#2a1d15] shadow-[inset_0_2px_0_#ffe499,inset_0_-2px_0_#c9830c,0_2px_0_#2a1d15] hover:bg-[#ffc94d] active:translate-y-[1px]"
                >
                  <PixelIcon name="trophy" size={16} />
                  {t('revealVerdict')}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5 text-xs tabular-nums">
              {battle.rounds.map((r) => (
                <div
                  key={r.number}
                  className="flex items-center justify-between rounded border border-[#2a1d15] bg-[#f6efd9] px-2 py-1"
                >
                  <span className="font-game font-bold text-[#5a452e]">
                    {r.number === 4 ? 'OT' : `R${r.number}`}
                  </span>
                  <span className="font-bold text-[#0e5a50]">{Math.round(r.performances.A.score)}</span>
                  <span className="text-[#695338]">-</span>
                  <span className="font-bold text-[#992323]">{Math.round(r.performances.B.score)}</span>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-1.5 text-[11px]">
              {battle.setup.judgeIds.map((jId) => {
                const judge = JUDGES.find((j) => j.id === jId);
                return (
                  <span
                    key={jId}
                    className="inline-flex items-center gap-1 rounded border border-[#2a1d15] bg-[#fffdf5] px-2 py-0.5 font-game font-semibold text-[#2a1d15]"
                  >
                    <PixelIcon name="star" size={11} />
                    {judge?.name ?? jId}
                  </span>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Live screen-reader log while the full Log modal is closed */}
      {!logOpen && (
        <div
          role="log"
          aria-label={t('log')}
          aria-live="polite"
          aria-relevant="additions"
          className="sr-only"
        >
          {revealedEvents.map((ev) => (
            <p key={ev.id}>
              {ev.round === 4 ? 'Overtime' : `Round ${ev.round}`}: {ev.text}
            </p>
          ))}
        </div>
      )}

      {/* Judges, Prep & RPS Tactic Guide Modal */}
      <Modal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        title={`${t('judges')} & ${t('tacticGuide')}`}
        size="lg"
        footer={<Button onClick={() => setGuideOpen(false)}>{t('close')}</Button>}
      >
        <div className="space-y-4">
          {battle.setup.penPrep && battle.setup.penPrep.length > 0 && (
            <div className="space-y-1.5">
              <h4 className="font-game text-base font-bold text-[#2a1d15]">{t('prep')}</h4>
              <div className="flex flex-wrap gap-1.5">
                {battle.setup.penPrep.map((choice) => {
                  const prep = PEN_PREP[choice];
                  return (
                    <span
                      key={choice}
                      className="rounded border-2 border-[#2a1d15] bg-[#e0f3ec] px-2.5 py-1 font-game text-xs font-bold text-[#0e5a50]"
                    >
                      {prep.name} · R{prep.round}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          <JudgePanel ids={battle.setup.judgeIds} />

          <div className="flex flex-wrap items-start gap-x-3 text-xs font-semibold text-[#2a1d15]">
            <div className="flex items-center gap-1"><span>{t('tactics')}</span><ContextTip topic={t('tactics')}>{t('tipTactics')}</ContextTip></div>
            <div className="flex items-center gap-1"><span>{t('stamina')}</span><ContextTip topic={t('stamina')}>{t('tipStamina')}</ContextTip></div>
            <div className="flex items-center gap-1"><span>{t('choke')}</span><ContextTip topic={t('choke')}>{t('tipChoke')}</ContextTip></div>
          </div>

          <div className="space-y-2">
            <h4 className="font-game text-base font-bold text-[#2a1d15]">{t('tacticGuide')}</h4>
            <p className="text-xs text-[#5a452e]">{t('tacticKeys')}</p>
            <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {availableTactics.map((tactic) => {
                const beatsNames = availableTactics
                  .filter((entry) => beatsTactic(tactic.id, entry.id))
                  .map((entry) => entry.name)
                  .join(', ');
                const weakNames = availableTactics
                  .filter((entry) => beatsTactic(entry.id, tactic.id))
                  .map((entry) => entry.name)
                  .join(', ');
                return (
                  <div
                    key={tactic.id}
                    className="rounded border-2 border-[#2a1d15] bg-[#f6efd9] p-2.5 text-xs space-y-1"
                  >
                    <dt className="flex items-center justify-between gap-2 font-game text-sm font-bold text-[#2a1d15]">
                      <span>{tactic.name}</span>
                      <span className="text-[11px] font-semibold tabular-nums text-[#5a452e]">
                        STM −{tactic.staminaCost} · Choke +{tactic.chokeModifier}%
                      </span>
                    </dt>
                    <dd className="text-[#4a3928]">{tactic.description}</dd>
                    <dd className="text-[#5a452e]">
                      {STAT_LABELS[tactic.primaryStat]} + {STAT_LABELS[tactic.secondaryStat]} · Hype +{tactic.hypeSwing.min}..{tactic.hypeSwing.max}
                    </dd>
                    <dd className="font-semibold text-[#0e5a50]">{t('strongAgainst', { names: beatsNames })}</dd>
                    <dd className="font-semibold text-[#992323]">{t('weakAgainst', { names: weakNames })}</dd>
                  </div>
                );
              })}
            </dl>
          </div>
        </div>
      </Modal>

      {/* Full Live Play-by-Play Log Modal */}
      <Modal
        open={logOpen}
        onClose={() => setLogOpen(false)}
        title={t(replayResult ? 'replayFeed' : 'liveFeed')}
        description={`${revealedEvents.length} lines`}
        size="lg"
        footer={<Button onClick={() => setLogOpen(false)}>{t('close')}</Button>}
      >
        <div
          ref={logRef}
          role="log"
          aria-label={t('log')}
          aria-live="polite"
          aria-relevant="additions"
          tabIndex={0}
          className="max-h-[60dvh] space-y-1.5 overflow-y-auto pr-1"
        >
          {renderLogEntries()}
        </div>
      </Modal>
    </section>
  );
}
