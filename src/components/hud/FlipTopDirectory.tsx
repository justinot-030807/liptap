import { useMemo, useState } from 'react';
import {
  FLIPTOP_APPEARANCE_BY_ID,
  FLIPTOP_COMMUNITY_MEMORIALS,
  FLIPTOP_DATA_META,
  FLIPTOP_DIRECTORY,
} from '@/data/fliptopRoster';
import { MC_POOL_BY_ID } from '@/data/mcPool';
import { audioEngine } from '@/audio';
import { McPortrait, PixelIcon } from '@/sprites';
import type {
  Appearance,
  FlipTopDivision,
  FlipTopLeagueStatus,
  FlipTopProfile,
  FlipTopRecordSplit,
} from '@/types/game';
import { Badge, Button, Card, CardContent, Modal, type ModalTone } from '@/components/ui';
import { PixelCloseIcon } from '@/components/ui/Modal';

const PAGE_SIZE = 16;

const DIVISIONS: readonly FlipTopDivision[] = [
  'Metro Manila',
  'Central Luzon',
  'Calabarzon',
  'Visayas',
  'Mindanao',
  'International',
  'Unlisted',
];

type DirectoryFilter =
  | 'all'
  | 'active'
  | 'inactive'
  | 'retired'
  | 'memoriam'
  | 'uprising'
  | '3gs'
  | 'batch1'
  | 'champions';

type DirectorySort = 'featured' | 'wins' | 'winRate' | 'yearJoined' | 'battles' | 'name';

const FILTER_OPTIONS: readonly { id: DirectoryFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'inactive', label: 'Inactive' },
  { id: 'retired', label: 'Retired' },
  { id: 'memoriam', label: 'In Memoriam' },
  { id: 'uprising', label: 'Uprising' },
  { id: '3gs', label: '3GS' },
  { id: 'batch1', label: 'Batch 1 (2010)' },
  { id: 'champions', label: 'Champions' },
];

const SORT_OPTIONS: readonly { id: DirectorySort; label: string }[] = [
  { id: 'featured', label: 'Featured' },
  { id: 'wins', label: 'Most Wins' },
  { id: 'winRate', label: 'Win Rate' },
  { id: 'yearJoined', label: 'Year Joined' },
  { id: 'battles', label: 'Most Battles' },
  { id: 'name', label: 'Name A–Z' },
];

const STATUS_BADGE: Record<
  FlipTopLeagueStatus,
  { label: string; variant: 'emerald' | 'muted' | 'sky' | 'gold' }
> = {
  active: { label: 'Active', variant: 'emerald' },
  inactive: { label: 'Inactive', variant: 'muted' },
  retired: { label: 'Retired', variant: 'sky' },
  memoriam: { label: 'In Memoriam', variant: 'gold' },
};

const SOURCE_LABELS: Record<FlipTopProfile['sources'][number], string> = {
  fliptop: 'fliptop.com.ph',
  prs: 'Project Rap Sheet',
  matchbox: 'Matchbox Stats',
  uprising: 'uprisingrecords.com.ph',
};

const FALLBACK_APPEARANCE: Appearance = {
  seed: 1,
  skin: 'kayumanggi',
  hair: 'fade',
  hairColor: '#1a1410',
  cap: 'none',
  capColor: '#1f1930',
  top: 'oversized_tee',
  topColor: '#2c2442',
  shades: 'none',
  mic: 'classic',
  accessory: 'none',
  body: 'regular',
  palette: 'barangay_night',
};

function isChampionTitle(title: string): boolean {
  return !/\bfinalist\b/i.test(title);
}

function isChampion(profile: FlipTopProfile): boolean {
  return profile.titles.some(isChampionTitle);
}

function is3gs(profile: FlipTopProfile): boolean {
  return profile.crews.some((crew) => crew.trim().toLowerCase() === '3gs');
}

function formatRecord1v1(rec: FlipTopRecordSplit): string {
  const draws = rec.draws ?? 0;
  const base = draws > 0 ? `${rec.wins}-${rec.losses}-${draws}` : `${rec.wins}-${rec.losses}`;
  const promo = rec.promo ?? 0;
  return promo > 0 ? `${base} · ${promo} promo` : base;
}

function getDecided1v1(rec: FlipTopRecordSplit): number {
  return rec.wins + rec.losses + (rec.draws ?? 0);
}

function getTotalBattles(profile: FlipTopProfile): number {
  const r1 = profile.record1v1;
  const r2 = profile.record2v2;
  return r1.wins + r1.losses + (r1.draws ?? 0) + (r1.promo ?? 0) + (r2 ? r2.wins + r2.losses : 0);
}

function getWinRate(rec: FlipTopRecordSplit): number {
  const decided = getDecided1v1(rec);
  return decided > 0 ? rec.wins / decided : -1;
}

function getAppearance(profile: FlipTopProfile): Appearance {
  return (
    FLIPTOP_APPEARANCE_BY_ID.get(profile.id) ??
    MC_POOL_BY_ID[profile.id]?.appearance ??
    FALLBACK_APPEARANCE
  );
}

function getModalTone(profile: FlipTopProfile): ModalTone {
  if (profile.leagueStatus === 'memoriam' || profile.isFounderHost) return 'gold';
  if (profile.leagueStatus === 'retired') return 'sky';
  if (profile.leagueStatus === 'active') return 'teal';
  return 'teal';
}

function formatLocation(profile: FlipTopProfile): string {
  const hasHome = Boolean(profile.hometown) && profile.hometown !== 'Unlisted';
  const hasDiv = profile.division !== 'Unlisted';
  if (hasHome && hasDiv && profile.hometown.toLowerCase() !== profile.division.toLowerCase()) {
    return `${profile.hometown} · ${profile.division}`;
  }
  if (hasHome) return profile.hometown;
  if (hasDiv) return profile.division;
  return 'Hometown unlisted';
}

interface IndexedProfile {
  profile: FlipTopProfile;
  featuredIndex: number;
  searchText: string;
  isChamp: boolean;
  is3gsMember: boolean;
  winRate: number;
  totalBattles: number;
}

function PixelSearchGlyph() {
  return (
    <svg
      width={14}
      height={14}
      viewBox="0 0 14 14"
      aria-hidden="true"
      shapeRendering="crispEdges"
      className="pointer-events-none shrink-0"
    >
      <path
        fill="#5b4631"
        fillRule="evenodd"
        d="M4 1h4v1h2v2h1v4h-1v1h1v1h1v1h1v2h-2v-1h-1v-1H9v-1H8v1H4v-1H2V8H1V4h1V2h2V1zm0 2v1H3v4h1v1h4V8h1V4H8V3H4z"
      />
    </svg>
  );
}

export function FlipTopDirectory() {
  const [query, setQuery] = useState('');
  const [division, setDivision] = useState<FlipTopDivision | 'All'>('All');
  const [filter, setFilter] = useState<DirectoryFilter>('all');
  const [sortBy, setSortBy] = useState<DirectorySort>('featured');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [selected, setSelected] = useState<FlipTopProfile | null>(null);

  const indexed = useMemo<readonly IndexedProfile[]>(
    () =>
      FLIPTOP_DIRECTORY.map((profile, featuredIndex) => ({
        profile,
        featuredIndex,
        searchText: [
          profile.stageName,
          profile.hometown,
          profile.division,
          profile.reppinRaw ?? '',
          profile.crews.join(' '),
          profile.titles.join(' '),
          profile.slug ?? '',
          profile.isFounderHost ? 'founder host' : '',
          profile.isUprising ? 'uprising' : '',
          profile.isBatch1 ? 'batch 1 2010' : '',
        ]
          .join(' ')
          .toLowerCase(),
        isChamp: isChampion(profile),
        is3gsMember: is3gs(profile),
        winRate: getWinRate(profile.record1v1),
        totalBattles: getTotalBattles(profile),
      })),
    [],
  );

  const normalizedQuery = query.trim().toLowerCase();

  const filtered = useMemo(() => {
    const matches = indexed.filter((entry) => {
      const p = entry.profile;
      if (division !== 'All' && p.division !== division) return false;
      if (filter === 'active' && p.leagueStatus !== 'active') return false;
      if (filter === 'inactive' && p.leagueStatus !== 'inactive') return false;
      if (filter === 'retired' && p.leagueStatus !== 'retired') return false;
      if (filter === 'memoriam' && p.leagueStatus !== 'memoriam') return false;
      if (filter === 'uprising' && !p.isUprising) return false;
      if (filter === '3gs' && !entry.is3gsMember) return false;
      if (filter === 'batch1' && !p.isBatch1) return false;
      if (filter === 'champions' && !entry.isChamp) return false;
      if (normalizedQuery && !entry.searchText.includes(normalizedQuery)) return false;
      return true;
    });

    if (sortBy === 'featured') return matches;

    return [...matches].sort((a, b) => {
      const pa = a.profile;
      const pb = b.profile;
      if (sortBy === 'wins') {
        return (
          pb.record1v1.wins - pa.record1v1.wins ||
          pa.record1v1.losses - pb.record1v1.losses ||
          (pb.record2v2?.wins ?? 0) - (pa.record2v2?.wins ?? 0) ||
          a.featuredIndex - b.featuredIndex
        );
      }
      if (sortBy === 'winRate') {
        return (
          b.winRate - a.winRate ||
          pb.record1v1.wins - pa.record1v1.wins ||
          pa.record1v1.losses - pb.record1v1.losses ||
          a.featuredIndex - b.featuredIndex
        );
      }
      if (sortBy === 'yearJoined') {
        const ya = pa.yearJoined ?? Number.POSITIVE_INFINITY;
        const yb = pb.yearJoined ?? Number.POSITIVE_INFINITY;
        return (
          ya - yb ||
          pb.record1v1.wins - pa.record1v1.wins ||
          pa.stageName.localeCompare(pb.stageName, 'en', { sensitivity: 'base' })
        );
      }
      if (sortBy === 'battles') {
        return (
          b.totalBattles - a.totalBattles ||
          pb.record1v1.wins - pa.record1v1.wins ||
          a.featuredIndex - b.featuredIndex
        );
      }
      return pa.stageName.localeCompare(pb.stageName, 'en', { sensitivity: 'base' });
    });
  }, [indexed, division, filter, normalizedQuery, sortBy]);

  const matchingCommunityMemorials = useMemo(() => {
    if (filter !== 'memoriam' && (filter !== 'all' || division !== 'All')) return [];
    if (!normalizedQuery) return FLIPTOP_COMMUNITY_MEMORIALS;
    return FLIPTOP_COMMUNITY_MEMORIALS.filter((entry) =>
      [entry.name, entry.realName ?? '', entry.role, entry.date]
        .join(' ')
        .toLowerCase()
        .includes(normalizedQuery),
    );
  }, [filter, division, normalizedQuery]);

  const totalEmcees = FLIPTOP_DIRECTORY.length || FLIPTOP_DATA_META.totalEmcees;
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
    <div className="space-y-3.5">
      {/* Header & Controls */}
      <Card>
        <CardContent className="space-y-3 p-3.5 sm:p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <PixelIcon name="mic" size={20} />
              <div className="min-w-0">
                <h2 className="font-game text-base font-extrabold leading-tight text-foreground sm:text-lg">
                  FlipTop Emcee Archive
                </h2>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {FLIPTOP_DATA_META.totalEmcees} verified emcees · {FLIPTOP_DATA_META.activeCount} active ·{' '}
                  {FLIPTOP_DATA_META.batch1Count} Batch 1 · {FLIPTOP_DATA_META.uprisingCount} Uprising
                </p>
              </div>
            </div>
            <Badge variant="teal" className="tabular-nums">
              {FLIPTOP_DATA_META.officialCount} official profiles
            </Badge>
          </div>

          <div className="grid gap-2 md:grid-cols-[minmax(0,1fr)_12rem_11rem]">
            <div className="flex min-w-0 items-center gap-1.5">
              <div className="relative min-w-0 flex-1">
                <label htmlFor="fliptop-dir-search" className="sr-only">
                  Search emcee, hometown, or crew
                </label>
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2">
                  <PixelSearchGlyph />
                </span>
                <input
                  id="fliptop-dir-search"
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
                  aria-label="Clear search"
                  onClick={() => {
                    setQuery('');
                    setVisibleCount(PAGE_SIZE);
                  }}
                >
                  <PixelCloseIcon size={10} />
                </Button>
              )}
            </div>

            <div className="min-w-0">
              <label htmlFor="fliptop-dir-division" className="sr-only">
                Filter by division
              </label>
              <select
                id="fliptop-dir-division"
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
              <label htmlFor="fliptop-dir-sort" className="sr-only">
                Sort emcees
              </label>
              <select
                id="fliptop-dir-sort"
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value as DirectorySort);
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

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Quick filters">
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
              <strong className="text-foreground">{totalEmcees}</strong> emcees
              {visible.length < filtered.length && ` (${visible.length} loaded)`}
            </span>
            {hasActiveFilters && (
              <Button variant="ghost" size="xs" onClick={resetFilters}>
                Reset filters
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Emcee Grid */}
      {visible.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2.5 py-10 text-center">
            <PixelIcon name="mic" size={24} />
            <p className="font-game text-sm font-bold text-foreground">
              No emcees match your current filters.
            </p>
            <p className="text-xs text-muted-foreground">
              Try clearing the search query or switching divisions.
            </p>
            {hasActiveFilters && (
              <Button variant="outline" size="xs" onClick={resetFilters}>
                Reset filters
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {visible.map(({ profile }) => {
            const isMemoriam = profile.leagueStatus === 'memoriam';
            const status = STATUS_BADGE[profile.leagueStatus];
            const appearance = getAppearance(profile);
            const topCrews = profile.crews.slice(0, 2);
            const extraCrews = Math.max(0, profile.crews.length - topCrews.length);
            const topTitles = profile.titles.slice(0, 2);
            const extraTitles = Math.max(0, profile.titles.length - topTitles.length);

            return (
              <button
                key={profile.id}
                type="button"
                onClick={() => {
                  audioEngine.playSfx('click');
                  setSelected(profile);
                }}
                className={`flex w-full min-w-0 cursor-pointer flex-col items-stretch gap-2.5 rounded-[6px] border-2 p-3 text-left transition-transform duration-100 hover:-translate-y-0.5 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary active:translate-y-0 ${
                  isMemoriam
                    ? 'border-[#824505] bg-[#fffaf0] text-foreground shadow-[inset_0_2px_0_rgba(255,243,209,0.9),0_3px_0_#5c3104]'
                    : 'paper-frame text-card-foreground'
                }`}
              >
                <span className="flex min-w-0 items-start gap-3">
                  <McPortrait size={48} appearance={appearance} mcId={profile.id} />
                  <span className="block min-w-0 flex-1 space-y-1">
                    <span className="flex flex-wrap items-start justify-between gap-1.5">
                      <span className="font-game text-base font-extrabold leading-tight text-foreground [overflow-wrap:anywhere]">
                        {profile.stageName}
                      </span>
                      <Badge variant={status.variant}>{status.label}</Badge>
                    </span>

                    <span className="block text-xs text-muted-foreground [overflow-wrap:anywhere]">
                      {formatLocation(profile)}
                    </span>

                    {(profile.isFounderHost || profile.isUprising || profile.isBatch1) && (
                      <span className="flex flex-wrap gap-1 pt-0.5">
                        {profile.isFounderHost && (
                          <Badge
                            variant="default"
                            className="border-ink bg-primary text-ink"
                          >
                            <PixelIcon name="fame" size={12} />
                            FOUNDER &amp; HOST
                          </Badge>
                        )}
                        {profile.isUprising && <Badge variant="teal">UPRISING</Badge>}
                        {profile.isBatch1 && <Badge variant="outline">BATCH 1</Badge>}
                      </span>
                    )}
                  </span>
                </span>

                {topTitles.length > 0 && (
                  <span className="flex flex-wrap gap-1">
                    {topTitles.map((title) => {
                      const champ = isChampionTitle(title);
                      return (
                        <Badge
                          key={title}
                          variant={champ ? 'gold' : 'sky'}
                          className="max-w-full whitespace-normal text-left leading-tight"
                        >
                          <PixelIcon name={champ ? 'trophy' : 'star'} size={12} />
                          {title}
                        </Badge>
                      );
                    })}
                    {extraTitles > 0 && (
                      <Badge variant="gold">+{extraTitles}</Badge>
                    )}
                  </span>
                )}

                <span
                  className={`flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[4px] border px-2.5 py-1.5 text-xs tabular-nums ${
                    isMemoriam
                      ? 'border-[#824505]/35 bg-[#fff3d1]/65'
                      : 'border-border bg-muted/90'
                  }`}
                >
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
                  <span className="ml-auto text-muted-foreground">
                    {profile.yearJoined !== null ? profile.yearJoined : '—'}
                  </span>
                </span>

                {(topCrews.length > 0 || (isMemoriam && profile.memoriamNote)) && (
                  <span className="block space-y-1">
                    {topCrews.length > 0 && (
                      <span className="flex flex-wrap items-center gap-1 text-xs">
                        {topCrews.map((crew) => (
                          <Badge
                            key={crew}
                            variant="muted"
                            className="max-w-full whitespace-normal text-left font-semibold"
                          >
                            {crew}
                          </Badge>
                        ))}
                        {extraCrews > 0 && (
                          <span className="font-game text-xs font-bold text-muted-foreground tabular-nums">
                            +{extraCrews}
                          </span>
                        )}
                      </span>
                    )}
                    {isMemoriam && profile.memoriamNote && (
                      <span className="block text-xs font-semibold text-gold">
                        {profile.memoriamNote}
                      </span>
                    )}
                  </span>
                )}
              </button>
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

      {/* Community In Memoriam */}
      {matchingCommunityMemorials.length > 0 && (
        <section
          aria-label="Community In Memoriam"
          className="rounded-[6px] border-2 border-[#824505] bg-[#fffaf0] p-3.5 shadow-[inset_0_2px_0_rgba(255,243,209,0.9),0_3px_0_#5c3104] sm:p-4"
        >
          <div className="flex items-center gap-2">
            <PixelIcon name="star" size={16} />
            <h3 className="font-game text-sm font-extrabold text-gold sm:text-base">
              Community In Memoriam
            </h3>
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Remembering pillars of the FlipTop and Pinoy hip-hop community beyond the 1v1 roster.
          </p>
          <ul className="mt-2.5 grid gap-2 sm:grid-cols-2">
            {matchingCommunityMemorials.map((member) => (
              <li
                key={member.name}
                className="rounded-[4px] border border-[#824505]/35 bg-[#fff3d1]/55 px-3 py-2 text-xs"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                  <span className="font-game text-sm font-bold text-foreground">
                    {member.name}
                    {member.realName ? (
                      <span className="ml-1 font-sans text-xs font-normal text-muted-foreground">
                        ({member.realName})
                      </span>
                    ) : null}
                  </span>
                  <span className="font-semibold text-gold tabular-nums">{member.date}</span>
                </div>
                <p className="mt-0.5 text-muted-foreground">{member.role}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Attribution footnote */}
      <p className="px-1 text-center text-xs leading-relaxed text-muted-foreground">
        1v1 W-L-D: Project Rap Sheet (MIT, Dec 2026) · Profiles: fliptop.com.ph &amp; uprisingrecords.com.ph · 2v2: Matchbox Stats
      </p>

      {/* Emcee Detail Modal */}
      {selected && (() => {
        const isMemoriam = selected.leagueStatus === 'memoriam';
        const status = STATUS_BADGE[selected.leagueStatus];
        const r1 = selected.record1v1;
        const decided = getDecided1v1(r1);
        const winPct = decided > 0 ? `${Math.round((r1.wins / decided) * 100)}%` : '—';
        const hasSafeUrl = Boolean(selected.officialUrl?.startsWith('https://'));

        return (
          <Modal
            open
            onClose={() => setSelected(null)}
            title={selected.stageName}
            description={
              selected.isFounderHost
                ? 'Founder & Host · FlipTop Battle League'
                : formatLocation(selected)
            }
            tone={getModalTone(selected)}
            size="md"
            footer={
              <Button variant="outline" size="sm" onClick={() => setSelected(null)}>
                Close
              </Button>
            }
          >
            <div className="space-y-4">
              <div className="flex items-start gap-3.5">
                <McPortrait
                  size={72}
                  appearance={getAppearance(selected)}
                  mcId={selected.id}
                />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant={status.variant}>{status.label}</Badge>
                    {selected.isFounderHost && (
                      <Badge variant="default" className="border-ink bg-primary text-ink">
                        <PixelIcon name="fame" size={12} />
                        FOUNDER &amp; HOST
                      </Badge>
                    )}
                    {selected.isUprising && <Badge variant="teal">UPRISING</Badge>}
                    {selected.isBatch1 && <Badge variant="outline">BATCH 1 (2010)</Badge>}
                    {selected.isOriginalStarter && (
                      <Badge variant="sky">Original Starter</Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {selected.division}
                    {selected.hometown !== 'Unlisted' ? ` · ${selected.hometown}` : ''}
                  </p>
                  {selected.reppinRaw &&
                    selected.reppinRaw.toLowerCase() !== selected.hometown.toLowerCase() &&
                    selected.reppinRaw.trim().toLowerCase() !==
                      selected.crews.join(', ').trim().toLowerCase() && (
                      <p className="text-xs text-muted-foreground [overflow-wrap:anywhere]">
                        Reppin&apos;: <span className="text-foreground">{selected.reppinRaw}</span>
                      </p>
                    )}
                </div>
              </div>

              {isMemoriam && (
                <div className="rounded-[6px] border-2 border-[#824505] bg-[#fff3d1]/75 px-3 py-2.5 text-xs">
                  <div className="flex items-center gap-1.5 font-game text-sm font-bold text-gold">
                    <PixelIcon name="star" size={14} />
                    {selected.memoriamNote ?? 'In Memoriam'}
                  </div>
                  <p className="mt-1 text-foreground">
                    Honored in the FlipTop archive. Preserved strictly in tribute and excluded from
                    scouting and battle matchmaking.
                  </p>
                </div>
              )}

              {selected.statusNote && (
                <div className="rounded-[5px] border border-border bg-muted px-3 py-2 text-xs leading-relaxed text-foreground">
                  {selected.statusNote}
                </div>
              )}

              {/* Records & Years */}
              <div className="grid grid-cols-2 gap-2 text-xs tabular-nums sm:grid-cols-4">
                <div className="rounded-[5px] border border-border bg-muted/85 p-2.5">
                  <div className="text-muted-foreground">1v1 Standing</div>
                  <div className="mt-0.5 font-game text-base font-extrabold text-foreground">
                    {(r1.draws ?? 0) > 0
                      ? `${r1.wins}-${r1.losses}-${r1.draws}`
                      : `${r1.wins}-${r1.losses}`}
                  </div>
                  <div className="text-muted-foreground">
                    {r1.wins}W · {r1.losses}L
                    {(r1.draws ?? 0) > 0 ? ` · ${r1.draws}D` : ''}
                    {(r1.promo ?? 0) > 0 ? ` · ${r1.promo} promo` : ''}
                  </div>
                </div>

                <div className="rounded-[5px] border border-border bg-muted/85 p-2.5">
                  <div className="text-muted-foreground">1v1 Win Rate</div>
                  <div className="mt-0.5 font-game text-base font-extrabold text-teal">
                    {winPct}
                  </div>
                  <div className="text-muted-foreground">{decided} decided</div>
                </div>

                <div className="rounded-[5px] border border-border bg-muted/85 p-2.5">
                  <div className="text-muted-foreground">2v2 Standing</div>
                  <div className="mt-0.5 font-game text-base font-extrabold text-foreground">
                    {selected.record2v2
                      ? `${selected.record2v2.wins}-${selected.record2v2.losses}`
                      : '—'}
                  </div>
                  <div className="text-muted-foreground">
                    {selected.record2v2 ? `${selected.record2v2.wins + selected.record2v2.losses} logged` : 'None logged'}
                  </div>
                </div>

                <div className="rounded-[5px] border border-border bg-muted/85 p-2.5">
                  <div className="text-muted-foreground">Timeline</div>
                  <div className="mt-0.5 font-game text-base font-extrabold text-foreground">
                    {selected.yearJoined ?? '—'}
                  </div>
                  <div className="text-muted-foreground">
                    Latest: {selected.latestYear ?? '—'}
                  </div>
                </div>
              </div>

              {selected.titles.length > 0 && (
                <div className="space-y-1.5">
                  <h3 className="flex items-center gap-1.5 font-game text-xs font-extrabold uppercase tracking-wide text-muted-foreground">
                    <PixelIcon name="trophy" size={14} />
                    Titles &amp; Honors
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {selected.titles.map((title) => {
                      const champ = isChampionTitle(title);
                      return (
                        <Badge
                          key={title}
                          variant={champ ? 'gold' : 'sky'}
                          className="max-w-full whitespace-normal text-left leading-tight"
                        >
                          <PixelIcon name={champ ? 'trophy' : 'star'} size={12} />
                          {title}
                        </Badge>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <h3 className="flex items-center gap-1.5 font-game text-xs font-extrabold uppercase tracking-wide text-muted-foreground">
                  <PixelIcon name="crew" size={14} />
                  Crews &amp; Affiliations
                </h3>
                {selected.crews.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {selected.crews.map((crew) => (
                      <Badge
                        key={crew}
                        variant="default"
                        className="max-w-full whitespace-normal text-left"
                      >
                        {crew}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">No crews listed.</p>
                )}
              </div>

              {selected.bioShort && (
                <div className="space-y-1">
                  <h3 className="flex items-center gap-1.5 font-game text-xs font-extrabold uppercase tracking-wide text-muted-foreground">
                    <PixelIcon name="log" size={14} />
                    Profile Bio
                  </h3>
                  <p className="text-sm leading-relaxed text-foreground [overflow-wrap:anywhere]">
                    {selected.bioShort}
                  </p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs text-muted-foreground">Sources:</span>
                  {selected.sources.map((src) => (
                    <Badge key={src} variant="outline">
                      {SOURCE_LABELS[src]}
                    </Badge>
                  ))}
                </div>
                {hasSafeUrl && (
                  <a
                    href={selected.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center gap-1 rounded-[5px] border-2 border-ink bg-secondary px-2.5 text-xs font-bold text-foreground hover:bg-accent focus-visible:outline-3 focus-visible:outline-primary md:min-h-8"
                  >
                    Official profile
                  </a>
                )}
              </div>
            </div>
          </Modal>
        );
      })()}
    </div>
  );
}
