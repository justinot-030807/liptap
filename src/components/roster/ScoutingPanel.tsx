import { useMemo, useState } from 'react';
import { MapPin, Search, Sparkles, UserPlus, Users, X } from 'lucide-react';
import { getAllKnownMcs, getMcOverall, useGame } from '@/engine';
import { audioEngine } from '@/audio';
import { MC_POOL_BY_ID, STUDIO_TIERS, TRAITS } from '@/data';
import { getFlipTopProfile } from '@/data/fliptopRoster';
import { formatPeso } from '@/lib/utils';
import { McPortrait, PixelIcon } from '@/sprites';
import {
  CORE_STAT_KEYS,
  type FlipTopDivision,
  type FlipTopLeagueStatus,
  type FlipTopProfile,
  type FlipTopRecordSplit,
  type GameState,
  type MC,
} from '@/types/game';
import { Badge, Button, Card, CardContent } from '@/components/ui';
import { ARCHETYPE_LABELS, STAT_META } from '@/components/ui/gameLabels';
import { useText } from '@/i18n';

const PAGE_SIZE = 12;

const DIVISIONS: readonly FlipTopDivision[] = [
  'Metro Manila',
  'Central Luzon',
  'Calabarzon',
  'Visayas',
  'Mindanao',
  'International',
  'Unlisted',
];

type ScoutFilter = 'all' | 'active' | 'inactive' | 'retired' | 'uprising' | '3gs' | 'batch1' | 'champs';
type ScoutSort = 'match' | 'overall' | 'wins' | 'fee' | 'yearJoined' | 'name';

const FILTER_OPTIONS: readonly { id: ScoutFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'inactive', label: 'Inactive' },
  { id: 'retired', label: 'Retired' },
  { id: 'uprising', label: 'Uprising' },
  { id: '3gs', label: '3GS' },
  { id: 'batch1', label: 'Batch 1' },
  { id: 'champs', label: 'Champs' },
];

const SORT_OPTIONS: readonly { id: ScoutSort; label: string }[] = [
  { id: 'match', label: 'Match My Level' },
  { id: 'overall', label: 'Overall' },
  { id: 'wins', label: 'Most Wins' },
  { id: 'fee', label: 'Lowest Fee' },
  { id: 'yearJoined', label: 'Year Joined' },
  { id: 'name', label: 'Name' },
];

const STATUS_BADGE: Record<
  Exclude<FlipTopLeagueStatus, 'memoriam'>,
  { label: string; variant: 'emerald' | 'muted' | 'sky' }
> = {
  active: { label: 'Active', variant: 'emerald' },
  inactive: { label: 'Inactive', variant: 'muted' },
  retired: { label: 'Retired', variant: 'sky' },
};

function isChampionTitle(title: string): boolean {
  return !/\bfinalist\b/i.test(title);
}

function formatRecord1v1(rec: FlipTopRecordSplit): string {
  const draws = rec.draws ?? 0;
  const base = draws > 0 ? `${rec.wins}-${rec.losses}-${draws}` : `${rec.wins}-${rec.losses}`;
  const promo = rec.promo ?? 0;
  return promo > 0 ? `${base} · ${promo} promo` : base;
}

interface ScoutCandidate {
  mc: MC;
  profile: FlipTopProfile | undefined;
  ovr: number;
  baseFee: number;
  salary: number;
  isRival: boolean;
  isChamp: boolean;
  is3gs: boolean;
  wins1v1: number;
  losses1v1: number;
  yearJoined: number | null;
  division: FlipTopDivision;
  displayHometown: string;
  searchText: string;
}

export function ScoutingPanel({
  state,
  onActionFeedback,
}: {
  state: GameState;
  onActionFeedback: (ok: boolean, message: string) => void;
}) {
  const t = useText();
  const actions = useGame((s) => s.actions);
  const [query, setQuery] = useState('');
  const [division, setDivision] = useState<FlipTopDivision | 'All'>('All');
  const [filter, setFilter] = useState<ScoutFilter>('all');
  const [sortBy, setSortBy] = useState<ScoutSort>('match');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const tierDef = STUDIO_TIERS.find((def) => def.tier === state.studio.tier) ?? STUDIO_TIERS[0]!;
  const rosterFull = state.rosterOrder.length >= tierDef.maxRoster;
  const { mcs, rosterOrder } = state;

  const managerSkill = useMemo(
    () =>
      state.studio.staff.reduce(
        (sum, member) => sum + (member.role === 'manager' ? member.skill : 0),
        0,
      ),
    [state.studio.staff],
  );
  const managerDiscount = Math.min(0.4, managerSkill * 0.04);

  let rosterLevelSum = 0;
  let rosterLevelCount = 0;
  for (const id of rosterOrder) {
    const signed = mcs[id];
    if (signed) {
      rosterLevelSum += signed.level;
      rosterLevelCount += 1;
    }
  }
  const targetLevel = rosterLevelCount > 0 ? Math.round(rosterLevelSum / rosterLevelCount) : 1;

  // Narrow dependencies (`mcs`, `rosterOrder`) avoid re-scanning/re-sorting on clock ticks.
  const candidates = useMemo<ScoutCandidate[]>(() => {
    const signedIds = new Set(rosterOrder);
    const out: ScoutCandidate[] = [];
    for (const mc of getAllKnownMcs({ mcs })) {
      if (signedIds.has(mc.id) || mc.status === 'signed' || mc.status === 'retired') continue;
      if (mc.status !== 'free_agent' && mc.status !== 'rival') continue;
      const profile = getFlipTopProfile(mc.id);
      if (profile?.leagueStatus === 'memoriam') continue;
      const tmpl = MC_POOL_BY_ID[mc.id];
      const baseFee = tmpl?.signingFee ?? Math.max(1000, mc.level * 1200);
      const salary = tmpl?.askingSalary ?? Math.max(500, mc.level * 450);
      const displayHometown =
        profile?.hometown && profile.hometown !== 'Unlisted' ? profile.hometown : mc.hometown;
      const resolvedDivision: FlipTopDivision = profile?.division ?? 'Unlisted';
      const crews = profile?.crews ?? [];
      const titles = profile?.titles ?? [];

      out.push({
        mc,
        profile,
        ovr: getMcOverall(mc),
        baseFee,
        salary,
        isRival: mc.status === 'rival',
        isChamp: titles.some(isChampionTitle),
        is3gs: crews.some((crew) => crew.trim().toLowerCase() === '3gs'),
        wins1v1: profile?.record1v1.wins ?? mc.record.wins,
        losses1v1: profile?.record1v1.losses ?? mc.record.losses,
        yearJoined: profile?.yearJoined ?? null,
        division: resolvedDivision,
        displayHometown,
        searchText: [
          mc.stageName,
          mc.name,
          displayHometown,
          resolvedDivision,
          crews.join(' '),
          titles.join(' '),
          ARCHETYPE_LABELS[mc.archetype],
          profile?.isUprising ? 'uprising' : '',
          profile?.isBatch1 ? 'batch 1 2010' : '',
        ]
          .join(' ')
          .toLowerCase(),
      });
    }
    return out;
  }, [mcs, rosterOrder]);

  const normalizedQuery = query.trim().toLowerCase();

  const filtered = useMemo(() => {
    const matches = candidates.filter((entry) => {
      const status = entry.profile?.leagueStatus;
      if (division !== 'All' && entry.division !== division) return false;
      if (filter === 'active' && status !== 'active') return false;
      if (filter === 'inactive' && status !== 'inactive') return false;
      if (filter === 'retired' && status !== 'retired') return false;
      if (filter === 'uprising' && !entry.profile?.isUprising) return false;
      if (filter === '3gs' && !entry.is3gs) return false;
      if (filter === 'batch1' && !entry.profile?.isBatch1) return false;
      if (filter === 'champs' && !entry.isChamp) return false;
      if (normalizedQuery && !entry.searchText.includes(normalizedQuery)) return false;
      return true;
    });

    const feeOf = (entry: ScoutCandidate) =>
      Math.round(entry.baseFee * (1 - managerDiscount));

    return [...matches].sort((a, b) => {
      if (sortBy === 'match') {
        const distA = Math.abs(a.mc.level - targetLevel);
        const distB = Math.abs(b.mc.level - targetLevel);
        const activeA = a.profile?.leagueStatus === 'active' || a.profile === undefined ? 0 : 1;
        const activeB = b.profile?.leagueStatus === 'active' || b.profile === undefined ? 0 : 1;
        return (
          distA - distB ||
          Number(a.isRival) - Number(b.isRival) ||
          activeA - activeB ||
          feeOf(a) - feeOf(b) ||
          a.ovr - b.ovr ||
          a.mc.stageName.localeCompare(b.mc.stageName, 'en', { sensitivity: 'base' })
        );
      }
      if (sortBy === 'overall') {
        return (
          b.ovr - a.ovr ||
          b.wins1v1 - a.wins1v1 ||
          a.mc.stageName.localeCompare(b.mc.stageName, 'en', { sensitivity: 'base' })
        );
      }
      if (sortBy === 'wins') {
        return (
          b.wins1v1 - a.wins1v1 ||
          a.losses1v1 - b.losses1v1 ||
          b.ovr - a.ovr ||
          a.mc.stageName.localeCompare(b.mc.stageName, 'en', { sensitivity: 'base' })
        );
      }
      if (sortBy === 'fee') {
        return (
          feeOf(a) - feeOf(b) ||
          b.ovr - a.ovr ||
          a.mc.stageName.localeCompare(b.mc.stageName, 'en', { sensitivity: 'base' })
        );
      }
      if (sortBy === 'yearJoined') {
        const ya = a.yearJoined ?? Number.POSITIVE_INFINITY;
        const yb = b.yearJoined ?? Number.POSITIVE_INFINITY;
        return (
          ya - yb ||
          b.wins1v1 - a.wins1v1 ||
          a.mc.stageName.localeCompare(b.mc.stageName, 'en', { sensitivity: 'base' })
        );
      }
      return a.mc.stageName.localeCompare(b.mc.stageName, 'en', { sensitivity: 'base' });
    });
  }, [candidates, division, filter, normalizedQuery, sortBy, targetLevel, managerDiscount]);

  const visible = filtered.slice(0, visibleCount);
  const remaining = Math.max(0, filtered.length - visible.length);
  const hasActiveFilters = Boolean(normalizedQuery) || division !== 'All' || filter !== 'all';

  function resetFilters() {
    setQuery('');
    setDivision('All');
    setFilter('all');
    setVisibleCount(PAGE_SIZE);
  }

  return (
    <div className="space-y-3">
      <div className="paper-frame space-y-3 p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-teal" aria-hidden="true" />
            <span className="font-[family-name:var(--font-game)] text-sm font-bold text-foreground">
              {t('scouting')}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={rosterFull ? 'crimson' : 'teal'}>
              Roster {rosterOrder.length}/{tierDef.maxRoster}
            </Badge>
            {rosterFull && (
              <span className="text-xs font-medium text-warning">
                Upgrade Studio Tier for more slots
              </span>
            )}
          </div>
        </div>

        <div className="grid gap-2 md:grid-cols-[minmax(0,1fr)_11.5rem_11.5rem]">
          <div className="flex min-w-0 items-center gap-1.5">
            <div className="relative min-w-0 flex-1">
              <label htmlFor="scout-search" className="sr-only">
                Search emcee, hometown, or crew
              </label>
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              />
              <input
                id="scout-search"
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setVisibleCount(PAGE_SIZE);
                }}
                placeholder="Search emcee, hometown, or crew…"
                className="kairo-input min-h-11 pl-9 pr-3 text-sm md:min-h-10"
              />
            </div>
            {query.length > 0 && (
              <Button
                variant="outline"
                size="icon-sm"
                aria-label="Clear scouting search"
                onClick={() => {
                  setQuery('');
                  setVisibleCount(PAGE_SIZE);
                }}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            )}
          </div>

          <div className="min-w-0">
            <label htmlFor="scout-division" className="sr-only">
              Filter scouting pool by division
            </label>
            <select
              id="scout-division"
              value={division}
              onChange={(e) => {
                setDivision(e.target.value as FlipTopDivision | 'All');
                setVisibleCount(PAGE_SIZE);
              }}
              className="kairo-input min-h-11 text-sm md:min-h-10"
            >
              <option value="All">All Divisions</option>
              {DIVISIONS.map((div) => (
                <option key={div} value={div}>
                  {div}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-0">
            <label htmlFor="scout-sort" className="sr-only">
              Sort scouting pool
            </label>
            <select
              id="scout-sort"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as ScoutSort);
                setVisibleCount(PAGE_SIZE);
              }}
              className="kairo-input min-h-11 text-sm md:min-h-10"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  Sort: {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Scouting filters">
          {FILTER_OPTIONS.map((opt) => {
            const active = filter === opt.id;
            return (
              <Button
                key={opt.id}
                variant={active ? 'primary' : 'outline'}
                size="xs"
                aria-pressed={active}
                onClick={() => {
                  audioEngine.playSfx('click');
                  setFilter(opt.id);
                  setVisibleCount(PAGE_SIZE);
                }}
              >
                {opt.label}
              </Button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2 text-xs text-muted-foreground tabular-nums">
          <span>
            Showing <strong className="text-foreground">{filtered.length}</strong> of{' '}
            <strong className="text-foreground">{candidates.length}</strong> available MCs
            {visible.length < filtered.length && ` (${visible.length} loaded)`}
            {sortBy === 'match' && ` · Target Lv.${targetLevel}`}
          </span>
          {hasActiveFilters && (
            <Button variant="ghost" size="xs" onClick={resetFilters}>
              Reset filters
            </Button>
          )}
        </div>
      </div>

      {candidates.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            {t('noFreeAgents')}
          </CardContent>
        </Card>
      ) : visible.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
            <p className="font-game text-sm font-bold text-foreground">
              No MCs match your scouting filters.
            </p>
            <Button variant="outline" size="xs" onClick={resetFilters}>
              Reset filters
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {visible.map(({ mc, profile, ovr, baseFee, salary, isRival, displayHometown }, index) => {
            const signingFee = Math.round(baseFee * (1 - managerDiscount));
            const cantAfford = state.finances.cash < signingFee;
            const leagueStatus =
              profile && profile.leagueStatus !== 'memoriam'
                ? STATUS_BADGE[profile.leagueStatus]
                : null;
            const topCrews = profile ? profile.crews.slice(0, 2) : [];
            const extraCrews = profile ? Math.max(0, profile.crews.length - topCrews.length) : 0;
            const firstTitle = profile?.titles[0];
            const extraTitles = profile ? Math.max(0, profile.titles.length - 1) : 0;
            const showRealName =
              mc.name && mc.name.toLowerCase() !== mc.stageName.toLowerCase();

            return (
              <Card key={mc.id}>
                <CardContent className="space-y-2.5 p-3.5 sm:p-4">
                  <div className="flex min-w-0 items-start gap-3">
                    <McPortrait mcId={mc.id} appearance={mc.appearance} size={48} />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-start justify-between gap-1.5">
                        <h3 className="font-[family-name:var(--font-game)] text-base font-bold leading-tight text-foreground [overflow-wrap:anywhere]">
                          {mc.stageName}
                        </h3>
                        <div className="flex shrink-0 items-center gap-1">
                          {isRival && <Badge variant="crimson">Rival</Badge>}
                          <Badge variant="gold">Lv.{mc.level}</Badge>
                          <Badge variant="teal">OVR {ovr}</Badge>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-muted-foreground">
                        {showRealName && <span>{mc.name}</span>}
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3 shrink-0 text-teal" aria-hidden="true" />
                          {displayHometown}
                          {profile?.division &&
                          profile.division !== 'Unlisted' &&
                          profile.division.toLowerCase() !== displayHometown.toLowerCase()
                            ? ` · ${profile.division}`
                            : ''}
                        </span>
                        <span>{ARCHETYPE_LABELS[mc.archetype]}</span>
                        {profile?.yearJoined !== null && profile?.yearJoined !== undefined && (
                          <span className="tabular-nums">Since {profile.yearJoined}</span>
                        )}
                      </div>

                      {profile && (
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {leagueStatus && (
                            <Badge variant={leagueStatus.variant}>{leagueStatus.label}</Badge>
                          )}
                          {profile.isFounderHost && (
                            <Badge variant="default" className="border-ink bg-primary text-ink">
                              <PixelIcon name="fame" size={11} />
                              Founder &amp; Host
                            </Badge>
                          )}
                          {profile.isUprising && <Badge variant="teal">Uprising</Badge>}
                          {profile.isBatch1 && <Badge variant="outline">Batch 1</Badge>}
                          {firstTitle && (
                            <Badge
                              variant={isChampionTitle(firstTitle) ? 'gold' : 'sky'}
                              className="max-w-full whitespace-normal text-left leading-tight"
                            >
                              <PixelIcon
                                name={isChampionTitle(firstTitle) ? 'trophy' : 'star'}
                                size={11}
                              />
                              {firstTitle}
                              {extraTitles > 0 ? ` +${extraTitles}` : ''}
                            </Badge>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {profile && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[4px] border border-border/80 bg-muted/85 px-2.5 py-1.5 text-xs tabular-nums">
                      <span>
                        <span className="text-muted-foreground">1v1 </span>
                        <strong className="font-game font-bold text-foreground">
                          {formatRecord1v1(profile.record1v1)}
                        </strong>
                      </span>
                      {profile.record2v2 && (
                        <span>
                          <span className="text-muted-foreground">2v2 </span>
                          <strong className="font-game font-bold text-foreground">
                            {profile.record2v2.wins}-{profile.record2v2.losses}
                          </strong>
                        </span>
                      )}
                      {topCrews.length > 0 && (
                        <span className="text-muted-foreground [overflow-wrap:anywhere]">
                          {topCrews.join(', ')}
                          {extraCrews > 0 ? ` +${extraCrews}` : ''}
                        </span>
                      )}
                    </div>
                  )}

                  {!profile && (
                    <p className="text-xs leading-snug text-foreground/85">{mc.bio}</p>
                  )}

                  <div className="grid grid-cols-6 gap-1 text-center text-[11px] tabular-nums">
                    {CORE_STAT_KEYS.map((key) => (
                      <div key={key} className="rounded border border-border/70 bg-secondary/40 py-1">
                        <div className="text-muted-foreground">{STAT_META[key].short}</div>
                        <div className="font-[family-name:var(--font-game)] font-bold text-foreground">
                          {mc.stats[key]}
                        </div>
                      </div>
                    ))}
                  </div>

                  {mc.traits.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {mc.traits.map((tid) => {
                        const trait = TRAITS[tid];
                        if (!trait) return null;
                        return (
                          <Badge
                            key={tid}
                            variant={trait.polarity === 'positive' ? 'gold' : 'crimson'}
                          >
                            <Sparkles className="h-3 w-3" aria-hidden="true" />
                            {trait.name}
                          </Badge>
                        );
                      })}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2.5">
                    <div className="min-w-0 text-xs tabular-nums">
                      <span className="text-muted-foreground">{t('signFee')} </span>
                      <strong className={cantAfford ? 'text-crimson' : 'text-gold'}>
                        {formatPeso(signingFee)}
                      </strong>
                      <span className="text-muted-foreground"> · {formatPeso(salary)}/wk</span>
                    </div>

                    <Button
                      variant="primary"
                      size="xs"
                      data-guide-target={index === 0 ? 'sign' : undefined}
                      disabled={rosterFull || cantAfford}
                      onClick={() => {
                        audioEngine.playSfx('click');
                        const res = actions.signMc(mc.id);
                        onActionFeedback(
                          res.ok,
                          res.ok ? t('signed', { name: mc.stageName }) : res.message,
                        );
                      }}
                    >
                      <UserPlus />
                      {t('signMC')}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {remaining > 0 && (
        <div className="flex justify-center pt-1">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              audioEngine.playSfx('click');
              setVisibleCount((count) => count + PAGE_SIZE);
            }}
          >
            Show more ({Math.min(PAGE_SIZE, remaining)} of {remaining} left)
          </Button>
        </div>
      )}
    </div>
  );
}
