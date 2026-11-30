import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Coins,
  Eye,
  Flame,
  MessageSquare,
  Sparkles,
  ThumbsUp,
  Trophy,
  Video,
  X,
} from 'lucide-react';
import { JUDGES, TACTICS, VENUES_BY_ID } from '@/data';
import { getMcById, getVenueById } from '@/engine';
import { cn, formatPeso, formatViews } from '@/lib/utils';
import { McPortrait } from '@/sprites';
import type { BattleResult, GameState, Side, ViralVideo } from '@/types/game';

export interface ScorecardDetailsProps {
  result: BattleResult;
  state: GameState;
  video?: ViralVideo | null;
  className?: string;
}

function getSideTextClass(side: Side, isPlayerSide: boolean) {
  if (side === 'A') return isPlayerSide ? 'text-teal' : 'text-gold';
  return 'text-crimson';
}

function getVideoStatusBadge(status: ViralVideo['status']) {
  switch (status) {
    case 'premiere':
      return 'border-gold/50 bg-gold/15 text-gold';
    case 'trending':
      return 'border-teal/50 bg-teal/15 text-teal';
    case 'steady':
      return 'border-border bg-secondary text-foreground';
    case 'archived':
      return 'border-border bg-muted text-muted-foreground';
  }
}

/**
 * Reusable battle scorecard, 3-judge breakdown, payouts, and uploaded viral video card.
 * Used inline in `BattleStage` and inside `ScorecardModal` for history / brackets.
 */
export function ScorecardDetails({
  result,
  state,
  video,
  className,
}: ScorecardDetailsProps) {
  const instant = state.settings.reducedMotion || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const [revealed, setRevealed] = useState(instant ? 4 : 0);
  useEffect(() => { setRevealed(instant ? 4 : 0); }, [result.id, instant]);
  useEffect(() => {
    if (revealed >= 4) return;
    const timer = window.setTimeout(() => setRevealed(n => n + 1), revealed ? 1150 : 350);
    return () => window.clearTimeout(timer);
  }, [revealed]);
  const venue =
    getVenueById(result.setup.venueId) ?? VENUES_BY_ID[result.setup.venueId];
  const sideA = result.setup.sides.A;
  const sideB = result.setup.sides.B;
  const winnerSide = result.verdict.winner;
  const winnerName = result.setup.sides[winnerSide].displayName;
  const playerWon = result.setup.sides[winnerSide].isPlayer;
  const resolvedVideo = video ?? state.videos[result.videoId] ?? null;

  const isUpset = (() => {
    const aPeak = result.rounds.reduce(
      (sum, r) => sum + r.performances.A.score,
      0,
    );
    const bPeak = result.rounds.reduce(
      (sum, r) => sum + r.performances.B.score,
      0,
    );
    return (winnerSide === 'A' && aPeak < bPeak) || (winnerSide === 'B' && bPeak < aPeak);
  })();

  const sideAMcs = sideA.mcIds
    .map((id) => getMcById(state, id))
    .filter((mc): mc is NonNullable<typeof mc> => Boolean(mc));
  const sideBMcs = sideB.mcIds
    .map((id) => getMcById(state, id))
    .filter((mc): mc is NonNullable<typeof mc> => Boolean(mc));

  const involvedIds = [...sideA.mcIds, ...sideB.mcIds];

  if (revealed < 4) return (
    <section className="game-case p-4" aria-label="Official 3-Judge Scorecard">
      <h3 className="font-game text-xl">Official 3-Judge Scorecard</h3>
      <ol aria-live="polite" className="judge-ballots">
        {result.judges.map((card, i) => <li key={card.judgeId}>
          <span>Judge {i + 1} · {JUDGES.find(j => j.id === card.judgeId)?.name}</span>
          <strong>{i < revealed ? result.setup.sides[card.overall].displayName : 'Sealed'}</strong>
        </li>)}
      </ol>
      <button type="button" className="game-key min-h-11 border bg-primary px-3 font-game" onClick={() => setRevealed(4)}>Reveal all votes</button>
    </section>
  );

  return (
    <div className={cn('space-y-4', className)}>
      {/* Official Verdict Header */}
      <div
        className={cn(
          'rounded-md border p-4',
          playerWon
            ? 'border-teal/60 bg-teal/10'
            : 'border-crimson/60 bg-crimson/10',
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded border px-2 py-0.5 font-[family-name:var(--font-pixel)] text-xs tabular-nums',
                  result.verdict.bodybag
                    ? 'border-gold bg-gold/20 text-gold'
                    : 'border-border bg-secondary text-foreground',
                )}
              >
                <Trophy className="h-3.5 w-3.5" />
                {result.verdict.split}{' '}
                {result.verdict.overtime ? 'OVERTIME' : result.verdict.bodybag ? 'BODYBAG!' : 'SPLIT DECISION'}
              </span>
              {isUpset && (
                <span className="inline-flex items-center gap-1 rounded border border-warning/60 bg-warning/15 px-2 py-0.5 font-[family-name:var(--font-pixel)] text-xs text-warning">
                  <Flame className="h-3.5 w-3.5" />
                  UPSET!
                </span>
              )}
              {result.setup.isTitleMatch && (
                <span className="inline-flex items-center gap-1 rounded border border-gold/60 bg-gold/15 px-2 py-0.5 font-[family-name:var(--font-game)] text-xs text-gold">
                  <Award className="h-3.5 w-3.5" />
                  Title Bout
                </span>
              )}
            </div>
            <h3 className="font-[family-name:var(--font-pixel)] text-lg sm:text-xl text-foreground">
              {winnerName} wins — {result.verdict.callout}
            </h3>
            <p className="text-xs text-muted-foreground tabular-nums">
              {venue ? `${venue.name} (${venue.city})` : result.setup.venueId} •{' '}
              {result.setup.format} • Y{result.setup.date.year} M
              {result.setup.date.month} W{result.setup.date.week}
            </p>
          </div>

          <div className="verdict-faces">
            <div className="verdict-team">
              {sideAMcs.map((mc) => (
                <div
                  key={mc.id}
                  className={cn(
                    'rounded border p-1 bg-background/70',
                    winnerSide === 'A' ? 'border-teal' : 'border-border/60 opacity-75',
                  )}
                >
                  <McPortrait
                    appearance={mc.appearance}
                    anim={winnerSide === 'A' ? 'hype' : 'choke'}
                    facing="right"
                    scale={2}
                  />
                  <span className="block truncate font-game text-xs">{mc.stageName}</span>
                </div>
              ))}
            </div>
            <span className="font-[family-name:var(--font-pixel)] text-xs text-muted-foreground">
              VS
            </span>
            <div className="verdict-team">
              {sideBMcs.map((mc) => (
                <div
                  key={mc.id}
                  className={cn(
                    'rounded border p-1 bg-background/70',
                    winnerSide === 'B' ? 'border-crimson' : 'border-border/60 opacity-75',
                  )}
                >
                  <McPortrait
                    appearance={mc.appearance}
                    anim={winnerSide === 'B' ? 'hype' : 'choke'}
                    facing="left"
                    scale={2}
                  />
                  <span className="block truncate font-game text-xs">{mc.stageName}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 3-Judge Panel + Crowd Score */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h4 className="font-[family-name:var(--font-game)] text-sm font-semibold text-foreground">
            Official 3-Judge Scorecard
          </h4>
          <span className="text-xs text-muted-foreground tabular-nums">
            Crowd Favorite:{' '}
            <strong className={getSideTextClass(result.crowd.favorite, sideA.isPlayer)}>
              {result.setup.sides[result.crowd.favorite].displayName}
            </strong>{' '}
            (Peak {result.crowd.peakHype >= 0 ? `+${result.crowd.peakHype}` : result.crowd.peakHype})
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {result.judges.map((card) => {
            const judge = JUDGES.find((j) => j.id === card.judgeId);
            const votedSideName = result.setup.sides[card.overall].displayName;
            return (
              <div
                key={card.judgeId}
                className="rounded-md border border-border bg-secondary/40 p-3 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-[family-name:var(--font-game)] text-sm font-semibold text-foreground">
                      {judge?.name ?? card.judgeId}
                    </div>
                    <div className="text-xs text-muted-foreground capitalize">
                      {judge?.persona.replace(/_/g, ' ') ?? 'Judge'}
                    </div>
                  </div>
                  <span
                    className={cn(
                      'rounded border px-2 py-0.5 font-[family-name:var(--font-pixel)] text-xs',
                      card.overall === 'A'
                        ? 'border-teal/50 bg-teal/15 text-teal'
                        : 'border-crimson/50 bg-crimson/15 text-crimson',
                    )}
                  >
                    {votedSideName}
                  </span>
                </div>

                <div className={cn('grid gap-1.5 text-center text-xs tabular-nums', card.overtimeWinner ? 'grid-cols-4' : 'grid-cols-3')}>
                  {[...card.roundWinners, ...(card.overtimeWinner ? [card.overtimeWinner] : [])].map((rw, idx) => (
                    <div
                      key={idx}
                      className={cn(
                        'rounded border px-1.5 py-1 font-[family-name:var(--font-game)]',
                        rw === 'A'
                          ? 'border-teal/40 bg-teal/10 text-teal'
                          : 'border-crimson/40 bg-crimson/10 text-crimson',
                      )}
                    >
                      {idx === 3 ? 'OT' : `R${idx + 1}`}: {rw}
                    </div>
                  ))}
                </div>

                <p className="text-xs text-muted-foreground leading-relaxed">
                  “{card.comment}”
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Round-by-Round Stats Table */}
      <div className="space-y-2">
        <h4 className="font-[family-name:var(--font-game)] text-sm font-semibold text-foreground">
          Round Breakdown
        </h4>
        <div className="overflow-x-auto rounded-md border border-border">
          <table className="w-full table-fixed wrap-break-word text-left text-xs tabular-nums">
            <thead className="bg-secondary/70 text-muted-foreground">
              <tr>
                <th className="w-[24%] px-2 py-2 font-medium sm:px-3">Round</th>
                <th className="px-2 py-2 font-medium text-teal sm:px-3">{sideA.displayName}</th>
                <th className="px-2 py-2 font-medium text-crimson sm:px-3">{sideB.displayName}</th>
                <th className="w-[18%] px-2 py-2 text-right font-medium sm:px-3">Crowd</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {result.rounds.map((round) => {
                const perfA = round.performances.A;
                const perfB = round.performances.B;
                const tacticA = TACTICS[perfA.tactic]?.name ?? perfA.tactic;
                const tacticB = TACTICS[perfB.tactic]?.name ?? perfB.tactic;
                return (
                  <tr key={round.number} className="bg-card">
                    <td className="px-2 py-2 align-top sm:px-3">
                      <div className="font-[family-name:var(--font-game)] font-semibold text-foreground">
                        {round.number === 4 ? 'Overtime' : `Round ${round.number}`}
                      </div>
                      <div className="text-muted-foreground">
                        {round.beat.name}
                      </div>
                    </td>
                    <td className="px-2 py-2 align-top sm:px-3">
                      <div className="font-[family-name:var(--font-game)] text-sm text-teal">
                        {Math.round(perfA.score)} pts
                      </div>
                      <div className="text-muted-foreground">{tacticA}</div>
                      {perfA.choke !== 'none' && (
                        <span className="mt-1 inline-flex items-center gap-1 text-crimson font-medium">
                          <AlertTriangle className="h-3 w-3" />
                          {perfA.choke === 'blank' ? 'Blank choke' : 'Stumble'}
                        </span>
                      )}
                    </td>
                    <td className="px-2 py-2 align-top sm:px-3">
                      <div className="font-[family-name:var(--font-game)] text-sm text-crimson">
                        {Math.round(perfB.score)} pts
                      </div>
                      <div className="text-muted-foreground">{tacticB}</div>
                      {perfB.choke !== 'none' && (
                        <span className="mt-1 inline-flex items-center gap-1 text-crimson font-medium">
                          <AlertTriangle className="h-3 w-3" />
                          {perfB.choke === 'blank' ? 'Blank choke' : 'Stumble'}
                        </span>
                      )}
                    </td>
                    <td className="px-2 py-2 text-right align-top font-[family-name:var(--font-game)] sm:px-3">
                      <span
                        className={cn(
                          round.hypeAfter > 0
                            ? 'text-teal'
                            : round.hypeAfter < 0
                              ? 'text-crimson'
                              : 'text-muted-foreground',
                        )}
                      >
                        {round.hypeAfter > 0 ? `+${round.hypeAfter}` : round.hypeAfter}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Payouts, Clout/XP & Viral Upload */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="rounded-md border border-border bg-secondary/40 p-3 space-y-2.5">
          <div className="flex items-center gap-2 font-[family-name:var(--font-game)] text-sm font-semibold text-gold">
            <Coins className="h-4 w-4" />
            Purse &amp; Progression
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
            <div className="rounded border border-border bg-card px-2.5 py-2">
              <div className="text-muted-foreground">Label Payout</div>
              <div className="font-[family-name:var(--font-game)] text-base text-gold">
                {formatPeso(result.rewards.purse)}
              </div>
            </div>
            <div className="rounded border border-border bg-card px-2.5 py-2">
              <div className="text-muted-foreground">Label Fame</div>
              <div className="font-[family-name:var(--font-game)] text-base text-teal">
                +{result.rewards.labelFame}
              </div>
            </div>
          </div>
          <div className="space-y-1.5 text-xs tabular-nums">
            {involvedIds.map((mcId) => {
              const mc = getMcById(state, mcId);
              const xp = result.rewards.xpByMc[mcId] ?? 0;
              const clout = result.rewards.cloutByMc[mcId] ?? 0;
              if (!mc || (xp === 0 && clout === 0)) return null;
              return (
                <div
                  key={mcId}
                  className="flex items-center justify-between rounded border border-border/70 bg-card/70 px-2.5 py-1.5"
                >
                  <span className="font-[family-name:var(--font-game)] text-foreground">
                    {mc.stageName}
                  </span>
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1 text-teal">
                      <Sparkles className="h-3 w-3" />+{xp} XP
                    </span>
                    <span className="text-gold">
                      {clout >= 0 ? `+${clout}` : clout} Clout
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-md border border-border bg-secondary/40 p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-[family-name:var(--font-game)] text-sm font-semibold text-foreground">
              <Video className="h-4 w-4 text-crimson" />
              Uploaded to YouTube
            </div>
            {resolvedVideo && (
              <span
                className={cn(
                  'rounded border px-2 py-0.5 font-[family-name:var(--font-pixel)] text-[10px] uppercase',
                  getVideoStatusBadge(resolvedVideo.status),
                )}
              >
                {resolvedVideo.status}
              </span>
            )}
          </div>

          {resolvedVideo ? (
            <div className="space-y-2">
              <div className="font-[family-name:var(--font-game)] text-sm text-foreground leading-snug">
                {resolvedVideo.title}
              </div>
              <p className="rounded border border-border/80 bg-card px-2.5 py-2 text-xs text-muted-foreground italic">
                “{resolvedVideo.highlightLine}”
              </p>
              <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
                <div className="flex items-center gap-1.5 text-foreground">
                  <Eye className="h-3.5 w-3.5 text-teal" />
                  <span>{formatViews(resolvedVideo.views)}</span>
                </div>
                <div className="flex items-center gap-1.5 text-foreground">
                  <ThumbsUp className="h-3.5 w-3.5 text-gold" />
                  <span>{formatViews(resolvedVideo.likes)}</span>
                </div>
                <div className="flex items-center gap-1.5 text-foreground">
                  <MessageSquare className="h-3.5 w-3.5 text-muted-foreground" />
                  <span>{formatViews(resolvedVideo.comments)}</span>
                </div>
              </div>
              <div className="flex items-center justify-between border-t border-border pt-2 text-xs tabular-nums text-muted-foreground">
                <span>Viral Score: {Math.round(resolvedVideo.viralScore)}/100</span>
                <span className="text-gold font-medium">
                  Ad Rev: {formatPeso(resolvedVideo.adRevenueTotal)}
                </span>
              </div>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              Footage queued for upload — check your Roster Viral tracker for weekly views.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export interface ScorecardModalProps {
  result: BattleResult | null;
  state: GameState;
  onClose: () => void;
}

/** Accessible dialog wrapper around `ScorecardDetails`. */
export function ScorecardModal({ result, state, onClose }: ScorecardModalProps) {
  useEffect(() => {
    if (!result) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [result, onClose]);

  if (!result) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-3 sm:p-6 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Official Battle Scorecard"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-md border border-border bg-card p-4 sm:p-5 shadow-lg space-y-4">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <h2 className="font-[family-name:var(--font-pixel)] text-base sm:text-lg text-gold">
            BATTLE SCORECARD
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex size-11 items-center justify-center rounded border border-border bg-secondary text-foreground hover:bg-accent focus-visible:outline-2"
            aria-label="Close scorecard"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <ScorecardDetails result={result} state={state} />

        <div className="flex justify-end border-t border-border pt-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-gold/50 bg-primary px-4 py-2 font-[family-name:var(--font-game)] text-sm font-semibold text-primary-foreground hover:opacity-90"
          >
            Close Scorecard
          </button>
        </div>
      </div>
    </div>
  );
}
