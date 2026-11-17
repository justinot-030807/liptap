import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { BEATS, JUDGES, TACTICS, TACTIC_LIST, VENUES_BY_ID } from '@/data';
import { getBeatById, getMcById, getVenueById, useGame } from '@/engine';
import { audioEngine } from '@/audio';
import { cn } from '@/lib/utils';
import { EmoteSprite, McSprite, VenueBackdrop } from '@/sprites';
import type { EmoteKind, McAnimState } from '@/types/media';
import type {
  BattleEvent,
  BattleResult,
  BattleTactic,
  CoreStatKey,
  GameState,
  ID,
  MC,
  Side,
} from '@/types/game';
import { ScorecardDetails } from './ScorecardModal';

export interface BattleStageProps {
  onClose?: () => void;
  onComplete?: (result: BattleResult) => void;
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

function getWeakAgainst(tacticId: BattleTactic): BattleTactic[] {
  return TACTIC_LIST.filter((t) => t.beats.includes(tacticId)).map((t) => t.id);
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

  if (latestEvent.kind === 'choke' && isThisMc) return 'choke';
  if (
    isThisMc &&
    (latestEvent.kind === 'bar' ||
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
  if (!ev) return 'border-gold/50 bg-background/90 text-gold';
  if (ev.kind === 'choke') return 'border-crimson bg-crimson/20 text-crimson';
  if (ev.kind === 'rebuttal') return 'border-teal bg-teal/20 text-teal';
  if (ev.kind === 'punchline' || ev.kind === 'verdict') {
    return 'border-gold bg-gold/20 text-gold';
  }
  if (ev.kind === 'time_call') return 'border-warning bg-warning/20 text-warning';
  return 'border-gold/50 bg-background/90 text-gold';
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
          className="absolute top-0 bottom-0 right-1/2 bg-hype-a transition-all duration-300"
          style={{ width: `${aWidth}%` }}
        />
        {/* Side B fill from center to right */}
        <div
          className="absolute top-0 bottom-0 left-1/2 bg-hype-b transition-all duration-300"
          style={{ width: `${bWidth}%` }}
        />
        {/* Center zero marker */}
        <div className="absolute top-0 bottom-0 left-1/2 w-0.5 -translate-x-1/2 bg-foreground/80" />
      </div>
    </div>
  );
}

/** Live FlipTop 3-round battle arena, strategy selector, verse playback, and verdict reveal. */
export function BattleStage({
  onClose,
  onComplete,
  className,
}: BattleStageProps) {
  const state = useGame((s) => s.state);
  const actions = useGame((s) => s.actions);
  const battle = state?.battles.live ?? null;

  const [beatPhase, setBeatPhase] = useState(0);
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [playbackPaused, setPlaybackPaused] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [completedResult, setCompletedResult] = useState<BattleResult | null>(
    null,
  );

  const prevCursorRef = useRef<number>(0);
  const prevBattleIdRef = useRef<string | null>(null);
  const logEndRef = useRef<HTMLDivElement | null>(null);

  const reducedMotion = state?.settings.reducedMotion ?? false;
  const muted = state?.settings.muted ?? false;

  const currentRoundIdx = battle ? Math.max(0, battle.currentRound - 1) : 0;
  const currentBeatId = battle?.setup.beatIds[currentRoundIdx];
  const currentBeat = useMemo(() => {
    if (!currentBeatId) return BEATS[0];
    return (
      getBeatById(currentBeatId) ??
      BEATS.find((b) => b.id === currentBeatId) ??
      BEATS[0]
    );
  }, [currentBeatId]);

  const venue = useMemo(() => {
    if (!battle) return undefined;
    return (
      getVenueById(battle.setup.venueId) ?? VENUES_BY_ID[battle.setup.venueId]
    );
  }, [battle]);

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

  // Stop beat when stage unmounts or exits playing phase
  useEffect(() => {
    if (!battle || battle.phase !== 'round_playing') {
      audioEngine.stopBeat();
      return;
    }
    audioEngine.startBeat(currentBeat.style, currentBeat.bpm, (idx) => {
      setBeatPhase(idx);
    });
    return () => {
      audioEngine.stopBeat();
    };
  }, [battle?.setup.id, battle?.phase, battle?.currentRound, currentBeat]);

  // Auto-advance playback during `round_playing`
  useEffect(() => {
    if (!battle || battle.phase !== 'round_playing' || playbackPaused) return;
    const baseMs =
      currentBeat.bpm > 0
        ? Math.max(450, Math.round((60000 / currentBeat.bpm) * 2))
        : 1150;
    const intervalMs = Math.max(260, Math.round(baseMs / speed));

    const timer = window.setInterval(() => {
      actions.advancePlayback(1);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [battle?.phase, battle?.currentRound, currentBeat.bpm, playbackPaused, speed, actions]);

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
        case 'round_start':
          audioEngine.playSfx('round_bell');
          break;
        case 'time_call':
          audioEngine.playSfx('airhorn');
          break;
        case 'rebuttal':
          audioEngine.playSfx('scratch');
          break;
        case 'choke':
          audioEngine.playSfx('choke');
          break;
        case 'punchline':
          audioEngine.playSfx(ev.impact >= 0.7 ? 'crowd_roar' : 'crowd_pop');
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
        case 'verdict':
          audioEngine.stopBeat();
          break;
        default:
          break;
      }
    }

    if (
      logEndRef.current &&
      typeof logEndRef.current.scrollIntoView === 'function' &&
      !reducedMotion
    ) {
      logEndRef.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [battle, battle?.playbackCursor, reducedMotion]);

  const handleChooseTactic = useCallback(
    (tactic: BattleTactic) => {
      setErrorMsg(null);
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

  const handleFinishBattle = useCallback(() => {
    setErrorMsg(null);
    void audioEngine.unlock();
    audioEngine.stopBeat();
    const res = actions.finishBattle();
    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }
    const result = res.value;
    const playerWon = result.setup.sides[result.verdict.winner].isPlayer;
    audioEngine.playSfx(playerWon ? 'trophy' : 'crowd_boo');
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
            Back to Matchmaking
          </button>
        )}
      </div>
    );
  }

  const sideA = battle.setup.sides.A;
  const sideB = battle.setup.sides.B;
  const sideAMcs: MC[] = sideA.mcIds
    .map((id) => getMcById(state, id))
    .filter((m): m is MC => Boolean(m));
  const sideBMcs: MC[] = sideB.mcIds
    .map((id) => getMcById(state, id))
    .filter((m): m is MC => Boolean(m));

  const revealedEvents = battle.log.slice(0, battle.playbackCursor);
  const unrevealedHype = battle.log
    .slice(battle.playbackCursor)
    .reduce((sum, ev) => sum + ev.hypeDelta, 0);
  const displayedCrowdHype = Math.max(
    -100,
    Math.min(100, Math.round(battle.crowdHype - unrevealedHype)),
  );
  const latestEvent = revealedEvents[revealedEvents.length - 1];
  const currentRoundObj = battle.rounds.find(
    (r) => r.number === battle.currentRound,
  );
  const speakerSide = latestEvent?.side;
  const speakerTactic =
    speakerSide && currentRoundObj
      ? currentRoundObj.performances[speakerSide]?.tactic
      : undefined;
  const activeEmote = resolveEmoteForEvent(latestEvent, speakerTactic);
  const overlayCallout =
    latestEvent?.popup ??
    (latestEvent?.kind === 'punchline'
      ? 'OHHHHH!'
      : latestEvent?.kind === 'rebuttal'
        ? 'REBUTTAL!'
        : latestEvent?.kind === 'choke'
          ? 'CHOKE?!'
          : latestEvent?.kind === 'time_call'
            ? 'TIME!'
            : null);

  const isBeatPulse = currentBeat.bpm > 0 && beatPhase % 2 === 0;
  const winnerFromResult = completedResult?.verdict.winner;

  const showStrategyPanel =
    battle.phase === 'choose_tactic' ||
    battle.phase === 'intro' ||
    battle.phase === 'face_off';

  const latestCompletedResult =
    completedResult ?? state.battles.results[battle.setup.id] ?? null;

  return (
    <section
      aria-label="Live Battle Stage"
      className={cn('space-y-4', className)}
    >
      {/* Top Arena Header Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-card px-4 py-3">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-[family-name:var(--font-pixel)] text-base sm:text-lg text-gold">
              {venue?.name ?? 'FLIPTOP STAGE'}
            </h2>
            <span className="rounded border border-border bg-secondary px-2 py-0.5 font-[family-name:var(--font-game)] text-xs text-foreground tabular-nums">
              Round {battle.currentRound}/3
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
            <Mic className="h-3.5 w-3.5 text-gold" />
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
            className="inline-flex h-8 w-8 items-center justify-center rounded border border-border bg-secondary text-foreground hover:bg-accent"
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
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
      <div className="relative overflow-hidden rounded-md border border-border bg-background">
        {/* Venue Backdrop */}
        <div className="relative min-h-[260px] sm:min-h-[320px] w-full flex flex-col justify-between">
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <VenueBackdrop
              backdrop={venue?.backdrop ?? 'court'}
              hype={displayedCrowdHype}
              beatPhase={beatPhase}
              className="h-full w-full"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-background/75 via-transparent to-background/35" />
          </div>

          {/* Top Host Badge & Big Impact Callout */}
          <div className="relative z-10 flex flex-col items-center gap-2 px-3 pt-3 text-center">
            <div className="inline-flex items-center gap-2 rounded border border-border bg-card/90 px-3 py-1 text-xs">
              <span className="font-[family-name:var(--font-pixel)] text-[10px] text-gold">
                HOST
              </span>
              <span className="text-foreground">
                {latestEvent?.kind === 'host_call' || latestEvent?.kind === 'round_start'
                  ? latestEvent.text
                  : 'Mga kasama! Make some noise!'}
              </span>
            </div>

            {overlayCallout && (
              <div
                className={cn(
                  'rounded border px-3 py-1 font-[family-name:var(--font-pixel)] text-sm sm:text-base tracking-wide shadow-md',
                  getCalloutTone(latestEvent),
                  !reducedMotion && latestEvent && latestEvent.impact >= 0.7 && 'animate-bounce',
                )}
              >
                {overlayCallout}
              </div>
            )}
          </div>

          {/* Stage Battlers: Side A (Left) vs Side B (Right) */}
          <div className="relative z-10 grid grid-cols-2 items-end gap-2 px-3 pb-3 pt-4 sm:px-8">
            {/* Side A Corner */}
            <div className="flex flex-col items-start gap-2">
              <div className="flex items-end gap-1.5 sm:gap-3">
                {sideAMcs.map((mc) => {
                  const isActiveSpeaker =
                    latestEvent?.mcId === mc.id ||
                    (latestEvent?.side === 'A' && !latestEvent.mcId);
                  const anim = getMcAnimForStage(
                    mc.id,
                    'A',
                    battle.phase,
                    latestEvent,
                    winnerFromResult,
                  );
                  const showEmote = isActiveSpeaker && activeEmote;
                  const stm = Math.max(0, Math.min(100, Math.round(battle.stamina[mc.id] ?? 100)));

                  return (
                    <div key={mc.id} className="relative flex flex-col items-center">
                      {showEmote && activeEmote && (
                        <div className="mb-1 rounded border border-teal/50 bg-card/95 p-1 shadow-sm">
                          <EmoteSprite kind={activeEmote} scale={2} />
                        </div>
                      )}
                      <div
                        className={cn(
                          'rounded-md border px-2 py-1 transition-all',
                          isActiveSpeaker
                            ? 'border-teal/80 bg-teal/15'
                            : 'border-transparent',
                        )}
                      >
                        <McSprite
                          appearance={mc.appearance}
                          anim={anim}
                          facing="right"
                          scale={3}
                        />
                      </div>
                      <div className="mt-1.5 w-24 sm:w-28 rounded border border-border bg-card/90 px-2 py-1">
                        <div className="truncate font-[family-name:var(--font-game)] text-xs font-semibold text-teal">
                          {mc.stageName}
                        </div>
                        <div className="mt-0.5 flex items-center justify-between text-[10px] text-muted-foreground tabular-nums">
                          <span>STM</span>
                          <span>{stm}%</span>
                        </div>
                        <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                          <div
                            className={cn(
                              'h-full transition-all',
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
            <div className="flex flex-col items-end gap-2">
              <div className="flex items-end justify-end gap-1.5 sm:gap-3">
                {sideBMcs.map((mc) => {
                  const isActiveSpeaker =
                    latestEvent?.mcId === mc.id ||
                    (latestEvent?.side === 'B' && !latestEvent.mcId);
                  const anim = getMcAnimForStage(
                    mc.id,
                    'B',
                    battle.phase,
                    latestEvent,
                    winnerFromResult,
                  );
                  const showEmote = isActiveSpeaker && activeEmote;
                  const stm = Math.max(0, Math.min(100, Math.round(battle.stamina[mc.id] ?? 100)));

                  return (
                    <div key={mc.id} className="relative flex flex-col items-center">
                      {showEmote && activeEmote && (
                        <div className="mb-1 rounded border border-crimson/50 bg-card/95 p-1 shadow-sm">
                          <EmoteSprite kind={activeEmote} scale={2} />
                        </div>
                      )}
                      <div
                        className={cn(
                          'rounded-md border px-2 py-1 transition-all',
                          isActiveSpeaker
                            ? 'border-crimson/80 bg-crimson/15'
                            : 'border-transparent',
                        )}
                      >
                        <McSprite
                          appearance={mc.appearance}
                          anim={anim}
                          facing="left"
                          scale={3}
                        />
                      </div>
                      <div className="mt-1.5 w-24 sm:w-28 rounded border border-border bg-card/90 px-2 py-1">
                        <div className="truncate font-[family-name:var(--font-game)] text-xs font-semibold text-crimson text-right">
                          {mc.stageName}
                        </div>
                        <div className="mt-0.5 flex items-center justify-between text-[10px] text-muted-foreground tabular-nums">
                          <span>STM</span>
                          <span>{stm}%</span>
                        </div>
                        <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                          <div
                            className={cn(
                              'h-full transition-all',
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
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-1 max-w-[75ch]">
                <div className="flex items-center gap-2 text-xs">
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
                <p className="text-sm sm:text-base font-medium text-foreground leading-relaxed">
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
              Corner ready. Pick your Round {battle.currentRound} strategy below to drop the beat.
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
        <div className="rounded-md border border-border bg-card p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-[family-name:var(--font-pixel)] text-sm sm:text-base text-gold">
                ROUND {battle.currentRound} STRATEGY
              </h3>
              <p className="text-xs text-muted-foreground">
                Pick a tactic for {sideA.displayName}. Watch stamina and RPS counter matchups.
              </p>
            </div>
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

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {TACTIC_LIST.map((tactic) => {
              const beatsNames = tactic.beats
                .map((id) => TACTICS[id].name)
                .join(', ');
              const weakNames = getWeakAgainst(tactic.id)
                .map((id) => TACTICS[id].name)
                .join(', ');
              const fitsBeat = currentBeat.suits.includes(tactic.id);
              const favoredBySide = sideAMcs.some((mc) =>
                tactic.favoredBy.includes(mc.archetype),
              );
              const isKnown = sideAMcs.some((mc) =>
                mc.knownTactics.includes(tactic.id),
              );
              const minStamina = Math.min(
                ...sideAMcs.map((mc) => battle.stamina[mc.id] ?? 100),
              );
              const highChokeWarning =
                minStamina < tactic.staminaCost + 12 ||
                tactic.chokeModifier + (venue?.chokePressure ?? 0) >= 12;

              return (
                <button
                  key={tactic.id}
                  type="button"
                  onClick={() => handleChooseTactic(tactic.id)}
                  className={cn(
                    'group flex flex-col justify-between rounded-md border border-border bg-secondary/45 p-3 text-left transition-colors hover:border-gold hover:bg-secondary focus-visible:outline-2',
                    fitsBeat && 'border-teal/50',
                  )}
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="font-[family-name:var(--font-game)] text-sm font-semibold text-foreground group-hover:text-gold">
                        {tactic.name}
                      </span>
                      <div className="flex flex-wrap items-center gap-1">
                        {fitsBeat && (
                          <span className="rounded border border-teal/50 bg-teal/15 px-1.5 py-0.5 text-[10px] font-medium text-teal">
                            Beat Synergy
                          </span>
                        )}
                        {favoredBySide && (
                          <span className="rounded border border-gold/50 bg-gold/15 px-1.5 py-0.5 text-[10px] font-medium text-gold">
                            Style Fit
                          </span>
                        )}
                        {!isKnown && (
                          <span className="rounded border border-border bg-card px-1.5 py-0.5 text-[10px] text-muted-foreground">
                            Freestyled
                          </span>
                        )}
                      </div>
                    </div>

                    <p className="text-xs text-muted-foreground leading-snug">
                      {tactic.description}
                    </p>
                  </div>

                  <div className="mt-3 space-y-1.5 border-t border-border/70 pt-2 text-[11px] tabular-nums">
                    <div className="flex items-center justify-between text-foreground">
                      <span>
                        {STAT_LABELS[tactic.primaryStat]} +{' '}
                        {STAT_LABELS[tactic.secondaryStat]}
                      </span>
                      <span className="text-muted-foreground">
                        -{tactic.staminaCost} STM
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-teal">Beats: {beatsNames}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-crimson">Weak: {weakNames}</span>
                    </div>
                    <div className="flex items-center justify-between pt-0.5">
                      <span className="inline-flex items-center gap-1 text-muted-foreground">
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
                        +{tactic.chokeModifier}% Choke
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* PHASE 2: Live Verse Playback Controls */}
      {(battle.phase === 'round_playing' || battle.phase === 'between_rounds') && (
        <div className="rounded-md border border-border bg-card p-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-muted-foreground tabular-nums">
            <Swords className="h-4 w-4 text-gold" />
            <span>
              {battle.phase === 'between_rounds'
                ? `Round ${battle.currentRound} complete.`
                : `Live playback — Event ${battle.playbackCursor}/${battle.log.length}`}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {battle.phase === 'round_playing' && (
              <>
                <button
                  type="button"
                  onClick={() => setPlaybackPaused((p) => !p)}
                  className="inline-flex items-center gap-1.5 rounded border border-border bg-secondary px-3 py-1.5 font-[family-name:var(--font-game)] text-xs text-foreground hover:bg-accent"
                >
                  {playbackPaused ? (
                    <>
                      <Play className="h-3.5 w-3.5 text-teal" />
                      Resume
                    </>
                  ) : (
                    <>
                      <Pause className="h-3.5 w-3.5 text-gold" />
                      Pause
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setSpeed((s) => (s === 1 ? 2 : 1))}
                  className={cn(
                    'inline-flex items-center gap-1 rounded border px-2.5 py-1.5 font-[family-name:var(--font-game)] text-xs tabular-nums',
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
                  onClick={() => actions.advancePlayback(1)}
                  className="inline-flex items-center gap-1 rounded border border-border bg-secondary px-2.5 py-1.5 font-[family-name:var(--font-game)] text-xs text-foreground hover:bg-accent"
                >
                  <StepForward className="h-3.5 w-3.5" />
                  Next
                </button>

                <button
                  type="button"
                  onClick={() => actions.skipRound()}
                  className="inline-flex items-center gap-1.5 rounded border border-gold/50 bg-secondary px-3 py-1.5 font-[family-name:var(--font-game)] text-xs text-gold hover:bg-accent"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                  Skip Round
                </button>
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

      {/* PHASE 3: Judging & Verdict */}
      {(battle.phase === 'judging' || battle.phase === 'verdict' || battle.phase === 'done') && (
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
                    Back to Matchmaking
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
                    Three FlipTop judges are locking their scorecards across all 3 rounds.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleFinishBattle}
                  className="inline-flex items-center gap-2 rounded border border-gold/60 bg-primary px-4 py-2 font-[family-name:var(--font-game)] text-sm font-semibold text-primary-foreground hover:opacity-90"
                >
                  <Trophy className="h-4 w-4" />
                  Reveal Official Verdict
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
                        R{r.number}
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
            Live Battle Feed
          </h3>
          <span className="text-xs text-muted-foreground tabular-nums">
            {revealedEvents.length} lines
          </span>
        </div>

        <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
          {revealedEvents.length === 0 ? (
            <div className="flex items-center gap-2 rounded border border-border/70 bg-secondary/30 px-3 py-3 text-xs text-muted-foreground">
              <Sparkles className="h-3.5 w-3.5 text-gold" />
              Waiting for Round {battle.currentRound} mic check...
            </div>
          ) : (
            revealedEvents.map((ev) => {
              const speaker = ev.mcId
                ? getMcById(state as GameState, ev.mcId)?.stageName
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
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-[family-name:var(--font-game)] text-[11px] opacity-80 tabular-nums">
                        R{ev.round}
                      </span>
                      <span className="font-[family-name:var(--font-game)] font-semibold">
                        {speaker}
                      </span>
                      {ev.popup && (
                        <span className="rounded bg-background/60 px-1.5 py-0.5 font-[family-name:var(--font-pixel)] text-[10px] text-gold">
                          {ev.popup}
                        </span>
                      )}
                    </div>
                    <p className="leading-snug">{ev.text}</p>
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
          <div ref={logEndRef} />
        </div>
      </div>
    </section>
  );
}
