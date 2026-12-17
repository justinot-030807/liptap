import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Eye,
  MessageSquare,
  ThumbsUp,
  Video,
} from 'lucide-react';
import { JUDGES, TACTICS, VENUES_BY_ID } from '@/data';
import { getMcById, getVenueById } from '@/engine';
import { cn, formatPeso, formatViews } from '@/lib/utils';
import { McPortrait, PixelIcon } from '@/sprites';
import type { BattleResult, GameState, Side, ViralVideo } from '@/types/game';
import { Button, Modal } from '@/components/ui';
import { useText } from '@/i18n';

export interface ScorecardDetailsProps {
  result: BattleResult;
  state: GameState;
  video?: ViralVideo | null;
  className?: string;
}

const KAIRO_PANEL =
  'rounded border-2 border-[#2a1d15] bg-[#fffdf5] shadow-[inset_0_2px_0_rgba(255,255,255,0.85),0_3px_0_#2a1d15]';

function getSideTextClass(side: Side, isPlayerSide: boolean) {
  if (side === 'A') return isPlayerSide ? 'text-[#0e5a50]' : 'text-[#85450b]';
  return 'text-[#992323]';
}

function getVideoStatusBadge(status: ViralVideo['status']) {
  switch (status) {
    case 'premiere':
      return 'border-[#2a1d15] bg-[#ffbe2e] text-[#2a1d15]';
    case 'trending':
      return 'border-[#2a1d15] bg-[#12645a] text-[#fffdf5]';
    case 'steady':
      return 'border-[#2a1d15] bg-[#f6efd9] text-[#2a1d15]';
    case 'archived':
      return 'border-[#715235] bg-[#e9dfca] text-[#5a452e]';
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
  const instant =
    state.settings.reducedMotion ||
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const [revealed, setRevealed] = useState(instant ? 4 : 0);
  useEffect(() => {
    setRevealed(instant ? 4 : 0);
  }, [result.id, instant]);
  useEffect(() => {
    if (revealed >= 4) return;
    const timer = window.setTimeout(
      () => setRevealed((n) => n + 1),
      revealed ? 1150 : 350,
    );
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
    return (
      (winnerSide === 'A' && aPeak < bPeak) ||
      (winnerSide === 'B' && bPeak < aPeak)
    );
  })();

  const sideAMcs = sideA.mcIds
    .map((id) => getMcById(state, id))
    .filter((mc): mc is NonNullable<typeof mc> => Boolean(mc));
  const sideBMcs = sideB.mcIds
    .map((id) => getMcById(state, id))
    .filter((mc): mc is NonNullable<typeof mc> => Boolean(mc));

  const involvedIds = [...sideA.mcIds, ...sideB.mcIds];

  // Keep the callout subtitle crisp if it repeats the split headline
  const verdictTag = result.verdict.overtime
    ? 'OVERTIME'
    : result.verdict.bodybag
      ? 'BODYBAG!'
      : 'SPLIT DECISION';

  if (revealed < 4) {
    return (
      <section
        className={cn(KAIRO_PANEL, 'p-4 space-y-3')}
        aria-label="Official 3-Judge Scorecard"
      >
        <h3 className="flex items-center gap-2 font-game text-xl font-bold text-[#2a1d15]">
          <PixelIcon name="trophy" size={18} />
          Official 3-Judge Scorecard
        </h3>
        <ol aria-live="polite" className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {result.judges.map((card, i) => {
            const isOpen = i < revealed;
            return (
              <li
                key={card.judgeId}
                className={cn(
                  'rounded border-2 border-[#2a1d15] p-3 space-y-1 shadow-[inset_0_2px_0_rgba(255,255,255,0.75)]',
                  isOpen
                    ? card.overall === 'A'
                      ? 'bg-[#e0f3ec]'
                      : 'bg-[#fde9e9]'
                    : 'bg-[#f6efd9]',
                )}
              >
                <span className="block font-game text-xs font-semibold text-[#5a452e]">
                  Judge {i + 1} · {JUDGES.find((j) => j.id === card.judgeId)?.name}
                </span>
                <strong
                  className={cn(
                    'block font-game text-lg font-bold',
                    isOpen
                      ? card.overall === 'A'
                        ? 'text-[#0e5a50]'
                        : 'text-[#992323]'
                      : 'text-[#695338]',
                  )}
                >
                  {isOpen ? result.setup.sides[card.overall].displayName : 'Sealed'}
                </strong>
              </li>
            );
          })}
        </ol>
        <button
          type="button"
          className="min-h-11 rounded border-2 border-[#2a1d15] bg-[#ffbe2e] px-4 py-2 font-game text-sm font-bold text-[#2a1d15] shadow-[inset_0_2px_0_#ffe499,inset_0_-2px_0_#c9830c,0_2px_0_#2a1d15] hover:bg-[#ffc94d] active:translate-y-[1px]"
          onClick={() => setRevealed(4)}
        >
          Reveal all votes
        </button>
      </section>
    );
  }

  return (
    <div className={cn('space-y-3.5', className)}>
      {/* Glossy Kairosoft Victory Banner */}
      <div
        className={cn(
          'overflow-hidden rounded border-2 border-[#2a1d15] shadow-[0_3px_0_#2a1d15]',
          playerWon ? 'bg-[#e3f5ee]' : 'bg-[#fceaea]',
        )}
      >
        <div
          className={cn(
            'flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#2a1d15] px-3 py-2',
            playerWon
              ? 'bg-[#12645a] text-[#fffdf5] shadow-[inset_0_2px_0_#2c9e90]'
              : 'bg-[#a8292b] text-[#fffdf5] shadow-[inset_0_2px_0_#e06062]',
          )}
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded border-2 border-[#2a1d15] bg-[#ffbe2e] px-2 py-0.5 font-[family-name:var(--font-pixel)] text-[11px] font-bold tabular-nums text-[#2a1d15] shadow-[inset_0_1px_0_#fff0b8]">
              <PixelIcon name="trophy" size={13} />
              {result.verdict.split} {verdictTag}
            </span>
            {isUpset && (
              <span className="inline-flex items-center gap-1 rounded border border-[#2a1d15] bg-[#fffdf5] px-2 py-0.5 font-[family-name:var(--font-pixel)] text-[10px] font-bold text-[#85400c]">
                <PixelIcon name="flame" size={12} />
                UPSET!
              </span>
            )}
            {result.setup.isTitleMatch && (
              <span className="inline-flex items-center gap-1 rounded border border-[#2a1d15] bg-[#fffdf5] px-2 py-0.5 font-game text-xs font-bold text-[#85450b]">
                <PixelIcon name="star" size={12} />
                Title Bout
              </span>
            )}
          </div>
          <span className="font-game text-xs font-semibold tabular-nums text-[#fffdf5]">
            {result.setup.format} · Y{result.setup.date.year} M
            {result.setup.date.month} W{result.setup.date.week}
          </span>
        </div>

        <div className="flex flex-col items-center gap-3 p-3.5 text-center sm:flex-row sm:justify-between sm:p-4 sm:text-left">
          <div className="min-w-0 space-y-1">
            <h3 className="truncate font-game text-2xl font-bold uppercase leading-none tracking-tight text-[#2a1d15] sm:text-3xl">
              {winnerName} wins
            </h3>
            <p className="text-xs font-medium text-[#3f2d1f] sm:text-sm">
              {result.verdict.callout}
            </p>
            <p className="text-xs tabular-nums text-[#5a452e]">
              {venue ? `${venue.name} (${venue.city})` : result.setup.venueId}
            </p>
          </div>

          {/* Side-by-side Winner vs Loser Portraits */}
          {(() => {
            const is2v2 = sideAMcs.length > 1 || sideBMcs.length > 1;
            const cardSizeCls = is2v2
              ? 'w-[68px] p-1 sm:w-[88px]'
              : 'min-w-[120px] flex-1 max-w-[160px] px-2 py-1.5 sm:w-[132px] sm:flex-none';
            return (
              <div className="flex w-full shrink-0 items-center justify-center gap-2 sm:w-auto sm:gap-3">
                <div className={cn('flex min-w-0 items-end justify-end gap-1.5', !is2v2 && 'flex-1 sm:flex-none')}>
                  {sideAMcs.map((mc) => {
                    const won = winnerSide === 'A';
                    return (
                      <div
                        key={mc.id}
                        className={cn(
                          'relative flex flex-col items-center rounded border-2 border-[#2a1d15] bg-[#fffdf5] text-center',
                          cardSizeCls,
                          won
                            ? 'ring-2 ring-[#ffbe2e] shadow-[0_2px_0_#2a1d15]'
                            : 'opacity-80',
                        )}
                      >
                        {won && (
                          <span className="mb-0.5 rounded bg-[#12645a] px-1.5 py-0.5 font-[family-name:var(--font-pixel)] text-[9px] leading-none text-[#fffdf5]">
                            WIN
                          </span>
                        )}
                        <McPortrait
                          mcId={mc.id}
                          appearance={mc.appearance}
                          anim={won ? 'hype' : 'choke'}
                          facing="right"
                          size={52}
                        />
                        <span className="mt-1 block w-full truncate font-game text-xs font-bold leading-tight text-[#0e5a50]">
                          {mc.stageName}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <span className="shrink-0 rounded border-2 border-[#2a1d15] bg-[#ffbe2e] px-1.5 py-0.5 font-[family-name:var(--font-pixel)] text-[10px] font-bold text-[#2a1d15]">
                  VS
                </span>
                <div className={cn('flex min-w-0 items-end justify-start gap-1.5', !is2v2 && 'flex-1 sm:flex-none')}>
                  {sideBMcs.map((mc) => {
                    const won = winnerSide === 'B';
                    return (
                      <div
                        key={mc.id}
                        className={cn(
                          'relative flex flex-col items-center rounded border-2 border-[#2a1d15] bg-[#fffdf5] text-center',
                          cardSizeCls,
                          won
                            ? 'ring-2 ring-[#ffbe2e] shadow-[0_2px_0_#2a1d15]'
                            : 'opacity-80',
                        )}
                      >
                        {won && (
                          <span className="mb-0.5 rounded bg-[#a8292b] px-1.5 py-0.5 font-[family-name:var(--font-pixel)] text-[9px] leading-none text-[#fffdf5]">
                            WIN
                          </span>
                        )}
                        <McPortrait
                          mcId={mc.id}
                          appearance={mc.appearance}
                          anim={won ? 'hype' : 'choke'}
                          facing="left"
                          size={52}
                        />
                        <span className="mt-1 block w-full truncate font-game text-xs font-bold leading-tight text-[#992323]">
                          {mc.stageName}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}
        </div>
      </div>

      {/* 3-Judge Panel + Crowd Score */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="font-game text-base font-bold text-[#2a1d15]">
            Official 3-Judge Scorecard
          </h4>
          <span className="rounded border border-[#2a1d15] bg-[#fffdf5] px-2 py-0.5 text-xs tabular-nums text-[#5a452e]">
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
                className={cn(KAIRO_PANEL, 'p-3 space-y-2')}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-game text-sm font-bold text-[#2a1d15]">
                      {judge?.name ?? card.judgeId}
                    </div>
                    <div className="text-xs capitalize text-[#5a452e]">
                      {judge?.persona.replace(/_/g, ' ') ?? 'Judge'}
                    </div>
                  </div>
                  <span
                    className={cn(
                      'shrink-0 rounded border-2 border-[#2a1d15] px-2 py-0.5 font-[family-name:var(--font-pixel)] text-[10px] font-bold',
                      card.overall === 'A'
                        ? 'bg-[#12645a] text-[#fffdf5]'
                        : 'bg-[#a8292b] text-[#fffdf5]',
                    )}
                  >
                    {votedSideName}
                  </span>
                </div>

                <div
                  className={cn(
                    'grid gap-1.5 text-center text-xs tabular-nums',
                    card.overtimeWinner ? 'grid-cols-4' : 'grid-cols-3',
                  )}
                >
                  {[
                    ...card.roundWinners,
                    ...(card.overtimeWinner ? [card.overtimeWinner] : []),
                  ].map((rw, idx) => (
                    <div
                      key={idx}
                      className={cn(
                        'rounded border-2 border-[#2a1d15] px-1.5 py-1 font-game font-bold',
                        rw === 'A'
                          ? 'bg-[#e0f3ec] text-[#0e5a50]'
                          : 'bg-[#fde9e9] text-[#992323]',
                      )}
                    >
                      {idx === 3 ? 'OT' : `R${idx + 1}`}: {rw}
                    </div>
                  ))}
                </div>

                <p className="text-xs leading-relaxed text-[#4a3928]">
                  “{card.comment}”
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Round-by-Round Stats Table */}
      <div className="space-y-2">
        <h4 className="font-game text-base font-bold text-[#2a1d15]">
          Round Breakdown
        </h4>
        <div className="overflow-x-auto rounded border-2 border-[#2a1d15] bg-[#fffdf5] shadow-[0_3px_0_#2a1d15]">
          <table className="w-full table-fixed wrap-break-word text-left text-xs tabular-nums">
            <thead className="border-b-2 border-[#2a1d15] bg-[#f6efd9] text-[#4a3928]">
              <tr>
                <th className="w-[24%] px-2 py-2 font-game font-bold sm:px-3">Round</th>
                <th className="px-2 py-2 font-game font-bold text-[#0e5a50] sm:px-3">{sideA.displayName}</th>
                <th className="px-2 py-2 font-game font-bold text-[#992323] sm:px-3">{sideB.displayName}</th>
                <th className="w-[18%] px-2 py-2 text-right font-game font-bold sm:px-3">Crowd</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#d4bc8c]">
              {result.rounds.map((round) => {
                const perfA = round.performances.A;
                const perfB = round.performances.B;
                const tacticA = TACTICS[perfA.tactic]?.name ?? perfA.tactic;
                const tacticB = TACTICS[perfB.tactic]?.name ?? perfB.tactic;
                return (
                  <tr key={round.number} className="bg-[#fffdf5]">
                    <td className="px-2 py-2 align-top sm:px-3">
                      <div className="font-game font-bold text-[#2a1d15]">
                        {round.number === 4 ? 'Overtime' : `Round ${round.number}`}
                      </div>
                      <div className="text-[#5a452e]">{round.beat.name}</div>
                    </td>
                    <td className="px-2 py-2 align-top sm:px-3">
                      <div className="font-game text-sm font-bold text-[#0e5a50]">
                        {Math.round(perfA.score)} pts
                      </div>
                      <div className="text-[#5a452e]">{tacticA}</div>
                      {perfA.choke !== 'none' && (
                        <span className="mt-1 inline-flex items-center gap-1 font-medium text-[#992323]">
                          <AlertTriangle className="h-3 w-3" />
                          {perfA.choke === 'blank' ? 'Blank choke' : 'Stumble'}
                        </span>
                      )}
                    </td>
                    <td className="px-2 py-2 align-top sm:px-3">
                      <div className="font-game text-sm font-bold text-[#992323]">
                        {Math.round(perfB.score)} pts
                      </div>
                      <div className="text-[#5a452e]">{tacticB}</div>
                      {perfB.choke !== 'none' && (
                        <span className="mt-1 inline-flex items-center gap-1 font-medium text-[#992323]">
                          <AlertTriangle className="h-3 w-3" />
                          {perfB.choke === 'blank' ? 'Blank choke' : 'Stumble'}
                        </span>
                      )}
                    </td>
                    <td className="px-2 py-2 text-right align-top font-game font-bold sm:px-3">
                      <span
                        className={cn(
                          round.hypeAfter > 0
                            ? 'text-[#0e5a50]'
                            : round.hypeAfter < 0
                              ? 'text-[#992323]'
                              : 'text-[#5a452e]',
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
        <div className={cn(KAIRO_PANEL, 'p-3 space-y-2.5')}>
          <div className="flex items-center gap-2 font-game text-sm font-bold text-[#85450b]">
            <PixelIcon name="cash" size={16} />
            Purse &amp; Progression
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
            <div className="rounded border-2 border-[#2a1d15] bg-[#f6efd9] px-2.5 py-2">
              <div className="text-[#5a452e]">Label Payout</div>
              <div className="font-game text-base font-bold text-[#85450b]">
                {formatPeso(result.rewards.purse)}
              </div>
            </div>
            <div className="rounded border-2 border-[#2a1d15] bg-[#e0f3ec] px-2.5 py-2">
              <div className="text-[#0e5a50]">Label Fame</div>
              <div className="font-game text-base font-bold text-[#0e5a50]">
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
                  className="flex items-center justify-between rounded border border-[#2a1d15] bg-[#f6efd9] px-2.5 py-1.5"
                >
                  <span className="font-game font-bold text-[#2a1d15]">
                    {mc.stageName}
                  </span>
                  <div className="flex items-center gap-3 font-semibold">
                    <span className="inline-flex items-center gap-1 text-[#0e5a50]">
                      <PixelIcon name="star" size={12} />+{xp} XP
                    </span>
                    <span className="text-[#85450b]">
                      {clout >= 0 ? `+${clout}` : clout} Clout
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className={cn(KAIRO_PANEL, 'p-3 space-y-2.5')}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-game text-sm font-bold text-[#2a1d15]">
              <Video className="h-4 w-4 text-[#a8292b]" />
              Uploaded to YouTube
            </div>
            {resolvedVideo && (
              <span
                className={cn(
                  'rounded border px-2 py-0.5 font-[family-name:var(--font-pixel)] text-[10px] font-bold uppercase',
                  getVideoStatusBadge(resolvedVideo.status),
                )}
              >
                {resolvedVideo.status}
              </span>
            )}
          </div>

          {resolvedVideo ? (
            <div className="space-y-2">
              <div className="font-game text-sm font-bold leading-snug text-[#2a1d15]">
                {resolvedVideo.title}
              </div>
              <p className="rounded border border-[#2a1d15] bg-[#f6efd9] px-2.5 py-2 text-xs italic text-[#4a3928]">
                “{resolvedVideo.highlightLine}”
              </p>
              <div className="grid grid-cols-3 gap-2 text-xs font-semibold tabular-nums text-[#2a1d15]">
                <div className="flex items-center gap-1.5">
                  <Eye className="h-3.5 w-3.5 text-[#0e5a50]" />
                  <span>{formatViews(resolvedVideo.views)}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <ThumbsUp className="h-3.5 w-3.5 text-[#85450b]" />
                  <span>{formatViews(resolvedVideo.likes)}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <MessageSquare className="h-3.5 w-3.5 text-[#5a452e]" />
                  <span>{formatViews(resolvedVideo.comments)}</span>
                </div>
              </div>
              <div className="flex items-center justify-between border-t border-[#d4bc8c] pt-2 text-xs tabular-nums text-[#5a452e]">
                <span>Viral Score: {Math.round(resolvedVideo.viralScore)}/100</span>
                <span className="font-bold text-[#85450b]">
                  Ad Rev: {formatPeso(resolvedVideo.adRevenueTotal)}
                </span>
              </div>
            </div>
          ) : (
            <p className="text-xs text-[#5a452e]">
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

export function ScorecardModal({ result, state, onClose }: ScorecardModalProps) {
  const t = useText();

  if (!result) return null;

  return (
    <Modal
      open
      onClose={onClose}
      title={t('scorecard')}
      size="xl"
      footer={<Button onClick={onClose}>{t('close')}</Button>}
    >
      <ScorecardDetails result={result} state={state} />
    </Modal>
  );
}
