import { useContext } from 'react';
import { ArrowDown, ArrowUp, Minus } from 'lucide-react';
import { Badge, Card, CardContent, CardHeader } from '@/components/ui';
import { formatGameDate } from '@/components/ui/gameLabels';
import { getFlipTopProfile } from '@/data/fliptopRoster';
import { dateFromWeekIndex, getMcById } from '@/engine';
import { PixelIcon } from '@/sprites';
import type { GameState, RankingEntry } from '@/types/game';
import { DossierNavigation } from './DossierNavigation';

function RankMovement({ rank, previousRank }: RankingEntry) {
  if (previousRank === undefined) return <span className="text-muted-foreground">New</span>;

  const change = previousRank - rank;
  if (change === 0) return <Minus aria-label="No change" className="inline size-4 text-muted-foreground" />;

  const rising = change > 0;
  const Icon = rising ? ArrowUp : ArrowDown;
  return (
    <span className={`inline-flex items-center gap-0.5 ${rising ? 'text-teal' : 'text-crimson'}`}>
      <Icon aria-label={rising ? 'Up' : 'Down'} className="size-4 shrink-0" />
      {Math.abs(change)}
    </span>
  );
}

export function RankingsBoard({ state }: { state: GameState }) {
  const openDossier = useContext(DossierNavigation).open;
  const { week, entries } = state.world.rankings;

  return (
    <Card className="max-w-3xl">
      <CardHeader>
        <h2 className="font-game text-2xl font-bold leading-tight">LIPTAP Rankings</h2>
        <p className="text-sm text-muted-foreground">{formatGameDate(dateFromWeekIndex(week))} · League top 20</p>
      </CardHeader>
      <CardContent className="px-2 sm:px-4">
        {entries.length === 0 ? (
          <p className="px-2 py-5 text-sm text-muted-foreground">Wala pang babanggain sa rankings. Check the board next week.</p>
        ) : (
          <table className="w-full table-fixed border-collapse text-left text-sm tabular-nums">
            <thead className="border-b border-border bg-secondary font-game text-foreground">
              <tr>
                <th scope="col" className="w-12 px-2 py-2">Rank</th>
                <th scope="col" className="px-2 py-2">MC</th>
                <th scope="col" className="w-14 px-1 py-2 text-right sm:w-20">Rating</th>
                <th scope="col" className="w-14 px-1 py-2 text-center sm:w-20">Move</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => {
                const mc = getMcById(state, entry.mcId);
                const profile = getFlipTopProfile(entry.mcId);
                const signed = mc?.status === 'signed';
                const hometown =
                  profile && profile.hometown !== 'Unlisted'
                    ? profile.hometown
                    : mc?.hometown && mc.hometown !== 'Unlisted'
                      ? mc.hometown
                      : null;
                const division =
                  profile &&
                  profile.division !== 'Unlisted' &&
                  profile.division.toLowerCase() !== (hometown ?? '').toLowerCase()
                    ? profile.division
                    : null;
                const isChamp = Boolean(profile?.titles.some((title) => !/\bfinalist\b/i.test(title)));

                const metaLine = (
                  <span className="mt-0.5 flex min-w-0 max-w-full flex-wrap items-center gap-1 font-sans text-xs font-normal text-muted-foreground">
                    {hometown && <span className="max-w-full truncate">{hometown}</span>}
                    {division && (
                      <span className="hidden max-w-full truncate sm:inline">
                        {hometown ? `· ${division}` : division}
                      </span>
                    )}
                    {profile?.isFounderHost && (
                      <Badge variant="default" className="border-ink bg-primary px-1.5 py-0 text-[11px] text-ink">
                        Host
                      </Badge>
                    )}
                    {isChamp && (
                      <Badge variant="gold" className="px-1.5 py-0 text-[11px]">
                        <PixelIcon name="trophy" size={11} />
                        Champ
                      </Badge>
                    )}
                  </span>
                );

                return (
                  <tr key={entry.mcId} className={`border-b border-border/60 last:border-none ${signed ? 'bg-teal/10' : ''}`}>
                    <td className="px-2 py-2 font-game font-bold">{entry.rank}</td>
                    <th scope="row" className="px-2 py-1 font-game font-semibold [overflow-wrap:anywhere]">
                      {signed && openDossier ? (
                        <button
                          type="button"
                          className="flex min-h-11 w-full flex-col justify-center rounded-sm py-0.5 text-left text-teal underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                          onClick={() => openDossier(mc.id)}
                        >
                          <span className="flex flex-wrap items-center gap-x-2">
                            <span>{mc.stageName}</span>
                            <span className="font-sans text-xs font-normal">Your crew</span>
                          </span>
                          {(hometown || division || isChamp || profile?.isFounderHost) && metaLine}
                        </button>
                      ) : (
                        <span className="flex min-h-11 flex-col justify-center py-0.5">
                          <span>{mc?.stageName ?? 'Unknown MC'}</span>
                          {(hometown || division || isChamp || profile?.isFounderHost) && metaLine}
                        </span>
                      )}
                    </th>
                    <td className="px-1 py-2 text-right">{entry.rating.toLocaleString('en-PH')}</td>
                    <td className="px-1 py-2 text-center"><RankMovement {...entry} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </CardContent>
    </Card>
  );
}
