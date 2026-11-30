import { useState } from 'react';
import {
  BookOpen,
  Calendar,
  Coins,
  Flame,
  Sparkles,
  Trophy,
  TrendingUp,
  TrendingDown,
  Lock,
  ListOrdered,
} from 'lucide-react';
import { useGame, getMcById } from '@/engine';
import { COMBOS, DRILLS_BY_ID, TOURNAMENTS, TRAITS } from '@/data';
import { formatPeso, formatViews } from '@/lib/utils';
import { TrophySprite } from '@/sprites';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, Badge, Button } from '@/components/ui';
import { formatGameDate } from '@/components/ui/gameLabels';
import { RankingsBoard } from './RankingsBoard';

type LogSubTab = 'overview' | 'ledger' | 'combos' | 'calendar' | 'rankings';

export function CareerLogView() {
  const state = useGame((s) => s.state);
  const [subTab, setSubTab] = useState<LogSubTab>('overview');

  if (!state) return null;

  const { lifetime, finances, training, calendar, tournaments } = state;
  const netCash = finances.lifetimeIncome - finances.lifetimeExpenses;
  const discoveredSet = new Set(training.discoveredCombos);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="game-page-title">
            Almanac &amp; Finances
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Label records, league rankings, finances, and the event calendar.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'overview', label: 'Career & Trophies', icon: Trophy },
              { id: 'ledger', label: 'Peso Ledger', icon: Coins },
              { id: 'combos', label: `Combo Book (${discoveredSet.size}/${COMBOS.length})`, icon: BookOpen },
              { id: 'calendar', label: 'Calendar', icon: Calendar },
              { id: 'rankings', label: 'Rankings', icon: ListOrdered },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <Button
              key={id}
              variant={subTab === id ? 'primary' : 'outline'}
              size="xs"
              className="md:min-h-11"
              aria-pressed={subTab === id}
              onClick={() => setSubTab(id)}
            >
              <Icon />
              {label}
            </Button>
          ))}
        </div>
      </div>

      {subTab === 'rankings' && <RankingsBoard state={state} />}

      {subTab === 'overview' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: 'Battles Hosted', value: String(lifetime.battlesHosted), tone: 'text-foreground' },
              { label: 'Wins', value: String(lifetime.battlesWon), tone: 'text-teal' },
              { label: '3-0 Bodybags', value: String(lifetime.bodybags), tone: 'text-gold' },
              { label: 'Titles Won', value: String(lifetime.tournamentsWon), tone: 'text-gold' },
              { label: 'Total Views', value: formatViews(lifetime.totalViews), tone: 'text-teal' },
              { label: 'Combos Hit', value: String(lifetime.combosTriggered), tone: 'text-foreground' },
            ].map((stat) => (
              <Card key={stat.label}>
                <CardContent className="p-3">
                  <div className="text-xs text-muted-foreground">{stat.label}</div>
                  <div
                    className={`mt-1 font-[family-name:var(--font-game)] text-xl font-bold tabular-nums ${stat.tone}`}
                  >
                    {stat.value}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Coins className="h-4 w-4 text-gold" />
                  Label Financial Summary
                </CardTitle>
                <CardDescription>Lifetime cash flow across purses, ad revenue, salaries, and builds.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5 text-sm">
                <div className="flex items-center justify-between rounded border border-border/70 bg-secondary/40 px-3 py-2">
                  <span className="text-muted-foreground">Current Balance</span>
                  <span className="font-[family-name:var(--font-game)] text-base font-bold text-gold tabular-nums">
                    {formatPeso(finances.cash)}
                  </span>
                </div>
                <div className="flex items-center justify-between px-1">
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <TrendingUp className="h-4 w-4 text-success" />
                    Lifetime Income
                  </span>
                  <span className="font-[family-name:var(--font-game)] text-success tabular-nums">
                    +{formatPeso(finances.lifetimeIncome)}
                  </span>
                </div>
                <div className="flex items-center justify-between px-1">
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <TrendingDown className="h-4 w-4 text-crimson" />
                    Lifetime Expenses
                  </span>
                  <span className="font-[family-name:var(--font-game)] text-crimson tabular-nums">
                    -{formatPeso(finances.lifetimeExpenses)}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-border pt-2 px-1">
                  <span className="font-medium">Net Lifetime Profit</span>
                  <span
                    className={`font-[family-name:var(--font-game)] font-bold tabular-nums ${
                      netCash >= 0 ? 'text-teal' : 'text-crimson'
                    }`}
                  >
                    {formatPeso(netCash)}
                  </span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Trophy className="h-4 w-4 text-gold" />
                  Championship Trophy Shelf ({tournaments.trophies.length})
                </CardTitle>
                <CardDescription>Hardware won across FlipTop-style knockout tournaments.</CardDescription>
              </CardHeader>
              <CardContent>
                {tournaments.trophies.length === 0 ? (
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                    {TOURNAMENTS.map((t) => (
                      <div
                        key={t.id}
                        className="flex flex-col items-center gap-1.5 rounded border border-border/70 bg-secondary/30 p-2 text-center"
                      >
                        <TrophySprite sprite={t.trophy.sprite} scale={2} locked />
                        <span className="text-[11px] text-muted-foreground leading-tight">{t.trophy.name}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    {tournaments.trophies.map((tr) => {
                      const def = TOURNAMENTS.find((d) => d.id === tr.tournamentDefId);
                      const winners = tr.mcIds
                        .map((id) => getMcById(state, id)?.stageName)
                        .filter(Boolean)
                        .join(' & ');
                      return (
                        <div
                          key={tr.id}
                          className="flex flex-col items-center gap-1 rounded border border-gold/50 bg-secondary/50 p-2.5 text-center"
                        >
                          <TrophySprite sprite={def?.trophy.sprite ?? 'plaque'} scale={2} />
                          <div className="font-[family-name:var(--font-game)] text-xs font-semibold text-gold">
                            {tr.name}
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            Y{tr.year} · {winners || 'Label Winner'}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {subTab === 'ledger' && (
        <Card>
          <CardHeader>
            <CardTitle>Recent Cash Ledger</CardTitle>
            <CardDescription>Newest transactions first ({finances.ledger.length} entries recorded).</CardDescription>
          </CardHeader>
          <CardContent>
            {finances.ledger.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">No cash transactions yet.</p>
            ) : (
              <div className="divide-y divide-border/60">
                {finances.ledger.slice(0, 80).map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between gap-3 py-2 text-xs sm:text-sm"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline">{entry.kind.replace('_', ' ')}</Badge>
                        <span className="text-foreground truncate">{entry.note}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 tabular-nums">
                      <span className="text-xs text-muted-foreground">{formatGameDate(entry.date)}</span>
                      <span
                        className={`font-[family-name:var(--font-game)] font-semibold ${
                          entry.amount >= 0 ? 'text-success' : 'text-crimson'
                        }`}
                      >
                        {entry.amount >= 0 ? `+${formatPeso(entry.amount)}` : formatPeso(entry.amount)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {subTab === 'combos' && (
        <div className="grid gap-3 md:grid-cols-2">
          {COMBOS.map((combo) => {
            const unlocked = discoveredSet.has(combo.id);
            const drillA = DRILLS_BY_ID[combo.drillIds[0]];
            const drillB = DRILLS_BY_ID[combo.drillIds[1]];
            return (
              <Card key={combo.id} className={unlocked ? 'border-gold/50' : 'opacity-85'}>
                <CardContent className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {unlocked ? (
                        <Sparkles className="h-4 w-4 text-gold shrink-0" />
                      ) : (
                        <Lock className="h-4 w-4 text-muted-foreground shrink-0" />
                      )}
                      <h3 className="font-[family-name:var(--font-game)] text-sm font-bold text-foreground">
                        {unlocked ? combo.name : '??? Undiscovered Combo'}
                      </h3>
                    </div>
                    <Badge variant={unlocked ? 'gold' : 'muted'}>
                      {unlocked ? 'Discovered' : 'Locked'}
                    </Badge>
                  </div>

                  {unlocked ? (
                    <>
                      <p className="text-xs text-muted-foreground leading-relaxed">{combo.description}</p>
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <Badge variant="teal">{drillA?.name ?? combo.drillIds[0]}</Badge>
                        <span className="text-xs text-muted-foreground">+</span>
                        <Badge variant="teal">{drillB?.name ?? combo.drillIds[1]}</Badge>
                      </div>
                      {combo.grantsTrait && (
                        <div className="text-xs text-gold">
                          Grants Trait: {TRAITS[combo.grantsTrait]?.name ?? combo.grantsTrait}
                        </div>
                      )}
                    </>
                  ) : (
                    <p className="text-xs text-muted-foreground italic">Hint: {combo.hint}</p>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {subTab === 'calendar' && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Flame className="h-4 w-4 text-gold" />
              Upcoming Calendar Events
            </CardTitle>
            <CardDescription>Tournament opens, paydays, scouting cyphers, and scheduled cards.</CardDescription>
          </CardHeader>
          <CardContent>
            {calendar.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">No upcoming events on the calendar.</p>
            ) : (
              <div className="divide-y divide-border/60">
                {calendar.map((ev) => (
                  <div key={ev.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <div className="min-w-0">
                      <div className="font-[family-name:var(--font-game)] text-foreground">{ev.title}</div>
                      <div className="text-xs text-muted-foreground capitalize">{ev.kind.replace('_', ' ')}</div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge variant={ev.resolved ? 'muted' : 'gold'}>{formatGameDate(ev.date)}</Badge>
                      {ev.resolved && <Badge variant="outline">Done</Badge>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
