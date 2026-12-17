import { Eye } from 'lucide-react';
import { VENUES_BY_ID } from '@/data';
import { getVenueById } from '@/engine';
import { cn, formatPeso, formatViews } from '@/lib/utils';
import { PixelIcon } from '@/sprites';
import type { BattleResult, GameState } from '@/types/game';
import { useText } from '@/i18n';
import { Button } from '@/components/ui/Button';
import { ContextTip } from '@/components/ui/ContextTip';
import { ListFeedback } from '@/components/ui/ListFeedback';

export function BattleHistory({ state, onInspect, onReplay }: {
  state: GameState;
  onInspect: (result: BattleResult) => void;
  onReplay: (id: string) => void;
}) {
  const t = useText();
  const historyResults = state.battles.history
    .map((id) => state.battles.results[id])
    .filter((result): result is BattleResult => Boolean(result));

  return (
    <section
      aria-label={t('history')}
      className="space-y-3 rounded border-2 border-[#2a1d15] bg-[#fffdf5] p-3.5 shadow-[inset_0_2px_0_rgba(255,255,255,0.85),0_3px_0_#2a1d15] sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-2">
        <div className="flex items-center gap-2">
          <PixelIcon name="log" size={16} />
          <h2 className="font-[family-name:var(--font-pixel)] text-base font-bold text-[#2a1d15]">
            {t('history')}
          </h2>
          <ContextTip topic={t('history')}>{t('tipHistory')}</ContextTip>
        </div>
        <span className="rounded border border-[#2a1d15] bg-[#f6efd9] px-2 py-0.5 text-xs font-bold tabular-nums text-[#5a452e]">
          {historyResults.length} battles
        </span>
      </div>

      {historyResults.length !== state.battles.history.length && (
        <ListFeedback kind="error">{t('brokenHistory')}</ListFeedback>
      )}

      {historyResults.length === 0 ? (
        <ListFeedback kind="empty">{t('emptyHistory')}</ListFeedback>
      ) : (
        <div className="divide-y divide-[#d4bc8c] overflow-hidden rounded border-2 border-[#2a1d15] bg-[#f6efd9]">
          {historyResults.slice(0, 15).map((res) => {
            const venue =
              getVenueById(res.setup.venueId) ?? VENUES_BY_ID[res.setup.venueId];
            const winnerSide = res.verdict.winner;
            const playerWon = res.setup.sides[winnerSide].isPlayer;
            const video = state.videos[res.videoId];

            return (
              <div
                key={res.id}
                className="flex flex-wrap items-center justify-between gap-3 bg-[#fffdf5] px-3 py-2.5 transition-colors hover:bg-[#f6efd9] sm:px-3.5"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={cn(
                        'rounded border-2 border-[#2a1d15] px-2 py-0.5 font-[family-name:var(--font-pixel)] text-[10px] font-bold',
                        playerWon
                          ? 'bg-[#12645a] text-[#fffdf5]'
                          : 'bg-[#a8292b] text-[#fffdf5]',
                      )}
                    >
                      {playerWon ? 'WIN' : 'LOSS'} {res.verdict.split}
                    </span>
                    <span className="font-game text-sm font-bold text-[#2a1d15]">
                      {res.setup.sides.A.displayName}{' '}
                      <span className="font-normal text-[#5a452e]">vs</span>{' '}
                      {res.setup.sides.B.displayName}
                    </span>
                    {res.verdict.bodybag && (
                      <span className="rounded border border-[#2a1d15] bg-[#ffbe2e] px-1.5 py-0.5 font-[family-name:var(--font-pixel)] text-[10px] font-bold text-[#2a1d15]">
                        BODYBAG
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums text-[#5a452e]">
                    <span className="inline-flex items-center gap-1">
                      <PixelIcon name="calendar" size={12} />Y{res.setup.date.year} M
                      {res.setup.date.month} W{res.setup.date.week}
                    </span>
                    <span>{venue?.name ?? res.setup.venueId}</span>
                    <span className="font-bold text-[#85450b]">{formatPeso(res.rewards.purse)}</span>
                    {video && (
                      <span className="inline-flex items-center gap-1 text-[#2a1d15]">
                        <Eye className="h-3 w-3 text-[#0e5a50]" />
                        {formatViews(video.views)} views
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <Button
                    className="min-h-11 border-2 border-[#2a1d15] bg-[#f6efd9] px-3 text-xs font-bold text-[#2a1d15] shadow-[0_2px_0_#2a1d15] hover:bg-[#ffbe2e]"
                    variant="outline"
                    onClick={() => onInspect(res)}
                  >
                    {t('scorecard')}
                  </Button>
                  {res.rounds.some((round) => round.events.length > 0) && (
                    <Button
                      className="min-h-11 border-2 border-[#2a1d15] bg-[#ffbe2e] px-3 text-xs font-bold text-[#2a1d15] shadow-[inset_0_2px_0_#ffe499,0_2px_0_#2a1d15] hover:bg-[#ffc94d]"
                      onClick={() => onReplay(res.id)}
                    >
                      <PixelIcon name="play" size={12} />
                      {t('watchReplay')}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
