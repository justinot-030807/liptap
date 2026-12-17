import { lazy, useState } from 'react';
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
  Award,
  Landmark,
} from 'lucide-react';
import { useGame, getMcById } from '@/engine';
import { getAchievementProgress } from '@/engine/achievements';
import { COMBOS, DRILLS_BY_ID, TOURNAMENTS, TRAITS } from '@/data';
import { ACHIEVEMENTS, ACHIEVEMENT_GROUPS, YEAR_END_AWARDS } from '@/data/career';
import { formatPeso, formatViews } from '@/lib/utils';
import { McPortrait, PixelIcon, TrophySprite } from '@/sprites';
import type { GameState } from '@/types/game';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, Badge, Button, Progress } from '@/components/ui';
import { formatGameDate } from '@/components/ui/gameLabels';
import { RankingsBoard } from './RankingsBoard';
import { ContextTip } from '@/components/ui/ContextTip';
import { ListBoundary } from '@/components/ui/ListFeedback';
import { useText } from '@/i18n';

const FlipTopDirectory = lazy(() =>
  import('./FlipTopDirectory').then(({ FlipTopDirectory }) => ({ default: FlipTopDirectory })),
);

type LogSubTab = 'overview' | 'achievements' | 'hall' | 'ledger' | 'combos' | 'calendar' | 'rankings' | 'fliptop';

function AchievementsPanel({ state }: { state: GameState }) {
  const achievements = getAchievementProgress(state);
  const earned = achievements.filter((entry) => entry.earned).length;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Achievements</CardTitle>
        <CardDescription>{earned} of {achievements.length} earned. Achievements carry into New Game+.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-x-8 gap-y-6 md:grid-cols-2">
        {ACHIEVEMENT_GROUPS.map((group) => (
          <section key={group} className="min-w-0">
            <h3 className="border-b-2 border-teal pb-2 font-game text-lg font-bold text-teal">{group}</h3>
            <ul className="divide-y divide-border">
              {achievements.filter((entry) => entry.group === group).map((entry) => (
                <li key={entry.id} className="grid grid-cols-[2rem_minmax(0,1fr)] items-start gap-3 py-3">
                  <span className={`grid size-8 place-items-center rounded-sm border ${entry.earned
                    ? 'border-teal bg-teal text-cream' : 'border-border bg-secondary text-muted-foreground'}`}>
                    {entry.earned ? <Award size={17} aria-hidden="true" /> : <Lock size={15} aria-hidden="true" />}
                  </span>
                  <div>
                    <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                      <h4 className="font-game text-base font-bold">{entry.title}</h4>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {entry.earned
                          ? `Earned · ${entry.earned.generation ? `NG+${entry.earned.generation} · ` : ''}${formatGameDate(entry.earned.date)}`
                          : `${entry.value.toLocaleString('en-PH')} / ${entry.goal.toLocaleString('en-PH')}`}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground">{entry.description}</p>
                    {!entry.earned && entry.goal > 1 && (
                      <Progress className="mt-2 max-w-56" value={entry.value} max={entry.goal} tone="teal" aria-label={entry.title} />
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </CardContent>
    </Card>
  );
}

function HallOfFame({ state }: { state: GameState }) {
  const entries = [...state.career.hallOfFame].sort((a, b) => b.generation - a.generation || b.year - a.year);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Hall of Fame</CardTitle>
        <CardDescription>Isabuhay champions and Year-End Awards. The ceremony takes place in Month 12, Week 4.</CardDescription>
      </CardHeader>
      <CardContent>
        {entries.length ? (
          <ul className="divide-y divide-border">
            {entries.map((entry) => (
              <li key={entry.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 py-4">
                <TrophySprite sprite={entry.kind === 'isabuhay' ? 'belt' : 'mic_gold'} scale={1.5} />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-x-3">
                    <h3 className="font-game text-lg leading-tight font-bold text-teal">
                      {entry.kind === 'isabuhay' ? 'Isabuhay Champion' : YEAR_END_AWARDS[entry.kind].name}
                    </h3>
                    <span className="text-xs text-muted-foreground">
                      {entry.generation ? `New Game+ ${entry.generation} · ` : ''}Year {entry.year}
                    </span>
                  </div>
                  <p className="mt-1 text-sm [overflow-wrap:anywhere]">{entry.citation}</p>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
                    {entry.honorees.map((mc, index) => (
                      <div key={index} className="flex min-w-0 items-center gap-2">
                        <McPortrait appearance={mc.appearance} scale={0.65} />
                        <span className="font-game font-semibold [overflow-wrap:anywhere]">{mc.name}</span>
                      </div>
                    ))}
                  </div>
                  {entry.prize > 0 && <p className="mt-2 text-sm font-semibold text-teal">{formatPeso(entry.prize)}</p>}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="border-y border-border py-6 text-sm text-muted-foreground">Your first honours will appear here after an award or an Isabuhay title.</p>
        )}
      </CardContent>
    </Card>
  );
}

export function CareerLogView() {
  const t = useText();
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
          <div className="flex flex-wrap items-center gap-x-2">
            <h1 className="game-page-title">{t('almanacCash')}</h1>
            <ContextTip topic={t('almanac')}>{t('tipCareer')}</ContextTip>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Label records, career honours, finances, and the event calendar.
          </p>
        </div>

        <div className="flex min-w-0 flex-nowrap gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
          <Button
            variant={subTab === 'overview' ? 'primary' : 'outline'}
            size="xs"
            className="shrink-0 whitespace-nowrap md:min-h-11"
            aria-pressed={subTab === 'overview'}
            onClick={() => setSubTab('overview')}
          >
            <Trophy />
            Career &amp; Trophies
          </Button>
          <Button
            variant={subTab === 'fliptop' ? 'primary' : 'outline'}
            size="xs"
            className="shrink-0 whitespace-nowrap md:min-h-11"
            aria-pressed={subTab === 'fliptop'}
            onClick={() => setSubTab('fliptop')}
          >
            <PixelIcon name="mic" size={16} />
            FlipTop
          </Button>
          {(
            [
              { id: 'achievements', label: `Achievements (${Object.keys(state.career.achievements).length}/${ACHIEVEMENTS.length})`, icon: Award },
              { id: 'hall', label: 'Hall of Fame', icon: Landmark },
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
              className="shrink-0 whitespace-nowrap md:min-h-11"
              aria-pressed={subTab === id}
              onClick={() => setSubTab(id)}
            >
              <Icon />
              {label}
            </Button>
          ))}
        </div>
      </div>

      {subTab === 'fliptop' && (
        <ListBoundary error="Could not load the FlipTop directory.">
          <FlipTopDirectory />
        </ListBoundary>
      )}
      {subTab === 'rankings' && <RankingsBoard state={state} />}
      {subTab === 'achievements' && <AchievementsPanel state={state} />}
      {subTab === 'hall' && <HallOfFame state={state} />}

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
            <CardDescription>Tournament opens, scouting cyphers, and the Year-End Awards.</CardDescription>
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
                      <div className="text-xs text-muted-foreground capitalize">{ev.kind.replaceAll('_', ' ')}</div>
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
