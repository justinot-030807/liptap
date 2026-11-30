import { Swords } from 'lucide-react';
import { Button, Progress } from '@/components/ui';
import { VENUES_BY_ID } from '@/data';
import { useGame } from '@/engine';
import { GRUDGE_HEAT, getRivalryOpponents } from '@/engine/rivalry';
import type { GameState, MC } from '@/types/game';

const HOME_COURT = 'venue-barangay-court';

export function McRivalries({
  state,
  mc,
  isTraining,
  onFeedback,
}: {
  state: GameState;
  mc: MC;
  isTraining: boolean;
  onFeedback: (ok: boolean, message: string) => void;
}) {
  const opponents = getRivalryOpponents(state, mc.id);
  const venue = VENUES_BY_ID[HOME_COURT];

  return (
    <section aria-label="MC rivalries" className="space-y-2">
      <h3 className="font-game text-base font-bold">Rivalries</h3>
      {opponents.length === 0 ? (
        <p className="text-sm text-muted-foreground">Wala pang beef. Split decisions and personals can turn a matchup into a rivalry.</p>
      ) : (
        <ul className="divide-y divide-border rounded-md border border-border bg-card">
          {opponents.map(({ rival, heat }) => (
            <li key={rival.id} className="space-y-2 p-3">
              <div className="flex flex-wrap items-center justify-between gap-x-2">
                <span className="font-game font-semibold [overflow-wrap:anywhere]">{rival.stageName}</span>
                <span className="text-sm tabular-nums text-crimson">{heat}/100 heat</span>
              </div>
              <Progress value={heat} max={100} tone="crimson" heightClass="h-1.5" aria-label={`Heat with ${rival.stageName}`} />
              {heat >= GRUDGE_HEAT && (
                <>
                  <Button
                    variant="destructive"
                    className="max-w-full"
                    disabled={isTraining || mc.restWeeks > 0 || Boolean(state.battles.live)}
                    onClick={() => {
                      const result = useGame.getState().actions.startGrudgeMatch(mc.id, rival.id, HOME_COURT);
                      onFeedback(result.ok, result.ok ? `Booked a Grudge Match against ${rival.stageName}.` : result.message);
                    }}
                  >
                    <Swords aria-hidden="true" /> Book Grudge Match
                  </Button>
                  <p className="text-xs text-muted-foreground">
                    {isTraining || mc.restWeeks > 0
                      ? 'Available after training or rest.'
                      : `${venue?.name ?? 'Barangay Court'} · Free booking · Bonus purse and views`}
                  </p>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
