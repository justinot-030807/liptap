import { Calendar, Eye, History } from 'lucide-react';
import { VENUES_BY_ID } from '@/data';
import { getVenueById } from '@/engine';
import { cn, formatPeso, formatViews } from '@/lib/utils';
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
      className="rounded-md border border-border bg-card p-4 sm:p-5 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-2">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-gold" />
          <h2 className="font-[family-name:var(--font-pixel)] text-base text-foreground">
            {t('history')}
          </h2>
          <ContextTip topic={t('history')}>{t('tipHistory')}</ContextTip>
        </div>
        <span className="text-xs text-muted-foreground tabular-nums">
          {historyResults.length} battles
        </span>
      </div>

      {historyResults.length !== state.battles.history.length && (
        <ListFeedback kind="error">{t('brokenHistory')}</ListFeedback>
      )}

      {historyResults.length === 0 ? (
        <ListFeedback kind="empty">{t('emptyHistory')}</ListFeedback>
      ) : (
        <div className="divide-y divide-border rounded-md border border-border">
          {historyResults.slice(0, 15).map((res) => {
            const venue =
              getVenueById(res.setup.venueId) ?? VENUES_BY_ID[res.setup.venueId];
            const winnerSide = res.verdict.winner;
            const playerWon = res.setup.sides[winnerSide].isPlayer;
            const video = state.videos[res.videoId];

            return (
              <div
                key={res.id}
                className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-3 hover:bg-secondary/35"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        'rounded border px-2 py-0.5 font-[family-name:var(--font-pixel)] text-[10px]',
                        playerWon
                          ? 'border-teal/50 bg-teal/15 text-teal'
                          : 'border-crimson/50 bg-crimson/15 text-crimson',
                      )}
                    >
                      {playerWon ? 'WIN' : 'LOSS'} {res.verdict.split}
                    </span>
                    <span className="font-[family-name:var(--font-game)] text-sm font-semibold text-foreground">
                      {res.setup.sides.A.displayName}{' '}
                      <span className="text-muted-foreground">vs</span>{' '}
                      {res.setup.sides.B.displayName}
                    </span>
                    {res.verdict.bodybag && (
                      <span className="rounded border border-gold/50 bg-gold/15 px-1.5 py-0.5 font-[family-name:var(--font-pixel)] text-[10px] text-gold">
                        BODYBAG
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3 w-3" />Y{res.setup.date.year} M
                      {res.setup.date.month} W{res.setup.date.week}
                    </span>
                    <span>{venue?.name ?? res.setup.venueId}</span>
                    <span className="text-gold">{formatPeso(res.rewards.purse)}</span>
                    {video && (
                      <span className="inline-flex items-center gap-1 text-foreground">
                        <Eye className="h-3 w-3 text-teal" />
                        {formatViews(video.views)} views
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button className="min-h-11" variant="outline" onClick={() => onInspect(res)}>{t('scorecard')}</Button>
                  {res.rounds.some((round) => round.events.length > 0) && (
                    <Button onClick={() => onReplay(res.id)}>{t('watchReplay')}</Button>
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
