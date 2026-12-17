import { VENUE_ART } from '@/assets/artManifest';
import { lazy, useDeferredValue, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Lock,
  MapPin,
  Search,
  X,
} from 'lucide-react';
import {
  BRACKET_ROUND_LABELS,
  MC_POOL_BY_ID,
  TOURNAMENTS_BY_ID,
  VENUES,
  VENUES_BY_ID,
  getFlipTopProfile,
} from '@/data';
import {
  getAllKnownMcs,
  getCatalogMc,
  getEffectiveStats,
  getMcById,
  getMcOverall,
  getNextPlayerMatch,
  getVenueById,
  useGame,
} from '@/engine';
import { audioEngine } from '@/audio';
import { cn, formatPeso } from '@/lib/utils';
import { McPortrait, McSprite, PixelIcon, VenueBackdrop } from '@/sprites';
import { Button } from '@/components/ui';
import {
  CORE_STAT_KEYS,
  type Archetype,
  type BattleFormat,
  type BattleResult,
  type BracketMatch,
  type CoreStatKey,
  type FlipTopDivision,
  type FlipTopProfile,
  type ID,
  type MC,
  type TournamentInstance,
} from '@/types/game';
import { ScorecardDetails, ScorecardModal } from './ScorecardModal';
import { useText } from '@/i18n';
import { ListBoundary } from '@/components/ui/ListFeedback';
import { ContextTip } from '@/components/ui/ContextTip';
import { PixelLoader } from '@/components/ui/PixelLoader';

const BattleHistory = lazy(() => import('./BattleHistory').then(({ BattleHistory }) => ({ default: BattleHistory })));
const BattleStage = lazy(() => import('./BattleStage').then(({ BattleStage }) => ({ default: BattleStage })));

export interface BattleHubProps {
  onOpenTournaments?: () => void;
  onSelectMc?: (mcId: ID) => void;
  className?: string;
}

const KAIRO_CARD =
  'rounded border-2 border-[#2a1d15] bg-[#fffdf5] shadow-[inset_0_2px_0_rgba(255,255,255,0.85),0_3px_0_#2a1d15]';

const ARCHETYPE_LABELS: Record<Archetype, string> = {
  lyricist: 'Lyricist',
  comedy: 'Comedy',
  speed_flow: 'Speed Flow',
  aggro: 'Aggro',
  freestyle: 'Freestyle',
  technical: 'Technical',
};

type OpponentFilter = 'all' | 'active' | 'inactive' | 'uprising' | '3gs' | 'batch1' | 'champs';

const OPPONENT_FILTERS: readonly { id: OpponentFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'inactive', label: 'Inactive' },
  { id: 'uprising', label: 'Uprising' },
  { id: '3gs', label: '3GS' },
  { id: 'batch1', label: 'Batch 1' },
  { id: 'champs', label: 'Champs' },
];

const OPPONENT_DIVISIONS: readonly FlipTopDivision[] = [
  'Metro Manila',
  'Central Luzon',
  'Calabarzon',
  'Visayas',
  'Mindanao',
  'International',
  'Unlisted',
];

const OPPONENT_PAGE_SIZE = 6;

interface OpponentEntry {
  mc: MC;
  profile: FlipTopProfile | undefined;
  ovr: number;
  isActive: boolean;
  isOfficial: boolean;
  isChamp: boolean;
  isUprising: boolean;
  is3gs: boolean;
  searchText: string;
  order: number;
}

function compareByLevelFit(a: OpponentEntry, b: OpponentEntry, targetLevel: number): number {
  const aDist = Math.abs(a.mc.level - targetLevel);
  const bDist = Math.abs(b.mc.level - targetLevel);
  if (aDist !== bDist) return aDist - bDist;
  if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
  if (a.isOfficial !== b.isOfficial) return a.isOfficial ? -1 : 1;
  return a.order - b.order;
}

function formatRecord1v1(mc: MC, profile?: FlipTopProfile): string {
  const wins = mc.record.wins;
  const losses = mc.record.losses;
  const draws = mc.record.draws ?? 0;
  const promo = profile?.record1v1.promo ?? 0;
  if (wins === 0 && losses === 0 && draws === 0 && promo > 0) {
    return `${promo} promo`;
  }
  return draws > 0 ? `${wins}-${losses}-${draws}` : `${wins}-${losses}`;
}

function getOpponentBadges(entry: OpponentEntry): { label: string; cls: string }[] {
  const { profile, isChamp, isUprising } = entry;
  const badges: { label: string; cls: string }[] = [];
  if (profile?.isFounderHost) {
    badges.push({ label: 'Founder', cls: 'border-[#824505] bg-[#ffbe2e] text-[#2a1d15]' });
  }
  if (isChamp) {
    badges.push({ label: 'Champ', cls: 'border-[#824505] bg-[#fff3d1] text-[#824505]' });
  }
  if (profile?.leagueStatus === 'retired') {
    badges.push({ label: 'Retired', cls: 'border-[#14628f] bg-[#e3f4fc] text-[#14628f]' });
  } else if (profile?.leagueStatus === 'inactive') {
    badges.push({ label: 'Inactive', cls: 'border-[#715235] bg-[#ede1c2] text-[#4a3928]' });
  }
  if (isUprising) {
    badges.push({ label: 'Uprising', cls: 'border-[#2a1d15] bg-[#2a1d15] text-[#ffd666]' });
  }
  return badges.slice(0, 3);
}

function getDifficultyBadge(playerOvr: number, oppOvr: number) {
  const diff = oppOvr - playerOvr;
  if (diff >= 15) return { label: 'Boss', cls: 'border-[#2a1d15] bg-[#a8292b] text-[#fffdf5]' };
  if (diff >= 5) return { label: 'Tough', cls: 'border-[#2a1d15] bg-[#ffbe2e] text-[#2a1d15]' };
  if (diff <= -8) return { label: 'Underdog', cls: 'border-[#2a1d15] bg-[#e0f3ec] text-[#0e5a50]' };
  return { label: 'Even', cls: 'border-[#715235] bg-[#f6efd9] text-[#2a1d15]' };
}

/**
 * Pre-battle Showcase Matchmaker, Ready Tournament Launcher, and Battle History.
 * Renders `<BattleStage />` seamlessly at full height when a battle is live.
 */
export function BattleHub({
  onOpenTournaments,
  onSelectMc,
  className,
}: BattleHubProps) {
  const t = useText();
  const state = useGame((s) => s.state);
  const actions = useGame((s) => s.actions);

  const [format, setFormat] = useState<BattleFormat>('1v1');
  const [selectedSideA, setSelectedSideA] = useState<ID[] | null>(null);
  const [selectedSideB, setSelectedSideB] = useState<ID[] | null>(null);
  const [selectedVenueId, setSelectedVenueId] = useState<ID>(
    VENUES[0]?.id ?? 'venue-barangay-court',
  );
  const [oppFilter, setOppFilter] = useState<OpponentFilter>('all');
  const [divisionFilter, setDivisionFilter] = useState<'all' | FlipTopDivision>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearch = useDeferredValue(searchQuery);
  const [opponentLimit, setOpponentLimit] = useState(OPPONENT_PAGE_SIZE);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [inspectResult, setInspectResult] = useState<BattleResult | null>(null);
  const [replayId, setReplayId] = useState<ID | null>(null);
  const [justFinishedResult, setJustFinishedResult] =
    useState<BattleResult | null>(null);

  const mcs = state?.mcs;
  const rosterOrder = state?.rosterOrder;
  const trainingActive = state?.training.active;

  const rosterSet = useMemo(() => new Set<ID>(rosterOrder ?? []), [rosterOrder]);

  const rosterMcs = useMemo(() => {
    if (!mcs || !rosterOrder) return [];
    return rosterOrder
      .map((id) => mcs[id] ?? getCatalogMc(id))
      .filter((mc): mc is MC => Boolean(mc));
  }, [mcs, rosterOrder]);

  const trainingMcIds = useMemo(() => {
    return new Set<ID>((trainingActive ?? []).map((s) => s.mcId));
  }, [trainingActive]);

  const healthyRosterMcs = useMemo(
    () =>
      rosterMcs.filter(
        (mc) => mc.restWeeks === 0 && !trainingMcIds.has(mc.id),
      ),
    [rosterMcs, trainingMcIds],
  );

  const requiredCount = format === '2v2' ? 2 : 1;

  const resolvedSideA = useMemo(
    () =>
      selectedSideA?.filter((id) => healthyRosterMcs.some((mc) => mc.id === id))
      ?? healthyRosterMcs.slice(0, requiredCount).map((mc) => mc.id),
    [selectedSideA, healthyRosterMcs, requiredCount],
  );

  const sideAMcs = useMemo(() => {
    if (!mcs) return [];
    return resolvedSideA
      .map((id) => mcs[id] ?? getCatalogMc(id))
      .filter((m): m is MC => Boolean(m));
  }, [mcs, resolvedSideA]);

  const targetLevel =
    sideAMcs.length > 0
      ? sideAMcs.reduce((sum, mc) => sum + mc.level, 0) / sideAMcs.length
      : (rosterMcs[0]?.level ?? 1);

  const opponentCatalog = useMemo<OpponentEntry[]>(() => {
    if (!mcs) return [];
    const known = getAllKnownMcs({ mcs });
    const entries: OpponentEntry[] = [];
    for (let i = 0; i < known.length; i += 1) {
      const mc = known[i]!;
      if (rosterSet.has(mc.id) || mc.status === 'signed' || mc.status === 'retired') {
        continue;
      }
      const profile = getFlipTopProfile(mc.id);
      if (
        profile?.leagueStatus === 'memoriam' ||
        MC_POOL_BY_ID[mc.id]?.leagueStatus === 'memoriam'
      ) {
        continue;
      }
      const isActive = !profile || profile.leagueStatus === 'active';
      const isOfficial = Boolean(
        profile && (profile.sources.includes('fliptop') || profile.officialUrl || profile.isFounderHost),
      );
      const isChamp = Boolean(
        mc.record.championships > 0 ||
        profile?.titles.some((title) => !/finalist/i.test(title)),
      );
      const isUprising = Boolean(
        profile?.isUprising || profile?.crews.some((crew) => crew.toLowerCase() === 'uprising'),
      );
      const is3gs = Boolean(
        profile?.crews.some((crew) => crew.toLowerCase() === '3gs'),
      );
      entries.push({
        mc,
        profile,
        ovr: getMcOverall(mc),
        isActive,
        isOfficial,
        isChamp,
        isUprising,
        is3gs,
        searchText: [
          mc.stageName,
          mc.name,
          profile?.hometown ?? mc.hometown,
          profile?.division ?? '',
          profile?.reppinRaw ?? '',
          ...(profile?.crews ?? []),
          ...(profile?.titles ?? []),
        ]
          .join(' ')
          .toLowerCase(),
        order: i,
      });
    }
    return entries;
  }, [mcs, rosterSet]);

  const opponentIdSet = useMemo(
    () => new Set<ID>(opponentCatalog.map((entry) => entry.mc.id)),
    [opponentCatalog],
  );

  const levelSortedOpponents = useMemo(
    () => [...opponentCatalog].sort((a, b) => compareByLevelFit(a, b, targetLevel)),
    [opponentCatalog, targetLevel],
  );

  const visibleOpponents = useMemo(() => {
    const query = deferredSearch.trim().toLowerCase();
    const tokens = query ? query.split(/\s+/) : [];
    const filtered = levelSortedOpponents.filter((entry) => {
      if (oppFilter === 'active' && !entry.isActive) return false;
      if (oppFilter === 'inactive' && entry.isActive) return false;
      if (oppFilter === 'uprising' && !entry.isUprising) return false;
      if (oppFilter === '3gs' && !entry.is3gs) return false;
      if (oppFilter === 'batch1' && !entry.profile?.isBatch1) return false;
      if (oppFilter === 'champs' && !entry.isChamp) return false;
      if (divisionFilter !== 'all') {
        const division = entry.profile?.division ?? 'Unlisted';
        if (division !== divisionFilter) return false;
      }
      if (tokens.length > 0 && !tokens.every((token) => entry.searchText.includes(token))) {
        return false;
      }
      return true;
    });

    if (!query) return filtered;

    return filtered.sort((a, b) => {
      const aName = a.mc.stageName.toLowerCase();
      const bName = b.mc.stageName.toLowerCase();
      const aRank = aName === query ? 0 : aName.startsWith(query) ? 1 : 2;
      const bRank = bName === query ? 0 : bName.startsWith(query) ? 1 : 2;
      if (aRank !== bRank) return aRank - bRank;
      if (a.isOfficial !== b.isOfficial) return a.isOfficial ? -1 : 1;
      if (a.mc.hidden.clout !== b.mc.hidden.clout) return b.mc.hidden.clout - a.mc.hidden.clout;
      return a.order - b.order;
    });
  }, [levelSortedOpponents, oppFilter, divisionFilter, deferredSearch]);

  const readyTournamentMatches = useMemo(() => {
    if (!state) return [];
    const list: { instance: TournamentInstance; match: BracketMatch }[] = [];
    for (const instance of Object.values(state.tournaments.instances)) {
      const match = getNextPlayerMatch(instance, state);
      if (match) list.push({ instance, match });
    }
    return list;
  }, [state]);

  if (!state) return null;

  // Render live battle stage full-height when a battle is active
  if (state.battles.live) {
    return (
      <ListBoundary fallback={<PixelLoader label="Loading the stage…" />} error="The battle stage could not load.">
        <BattleStage
          className={cn('h-full min-h-0', className)}
          onComplete={(result) => setJustFinishedResult(result)}
          onClose={() => setJustFinishedResult(null)}
        />
      </ListBoundary>
    );
  }

  const replayResult = replayId ? state.battles.results[replayId] : undefined;
  if (replayResult) {
    return (
      <ListBoundary fallback={<PixelLoader label="Loading replay…" />} error="The replay could not load.">
        <BattleStage
          key={replayResult.id}
          className={cn('h-full min-h-0', className)}
          replayResult={replayResult}
          onClose={() => setReplayId(null)}
        />
      </ListBoundary>
    );
  }

  // Show just-finished battle verdict cleanly if `finishBattle()` cleared `battles.live`
  if (justFinishedResult && state.battles.results[justFinishedResult.id]) {
    return (
      <div className={cn('h-full min-h-0 overflow-y-auto space-y-3.5 pb-4', className)}>
        <div className={cn(KAIRO_CARD, 'flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 sm:px-4')}>
          <h2 className="flex items-center gap-2 font-[family-name:var(--font-pixel)] text-sm font-bold text-[#85450b] sm:text-base">
            <PixelIcon name="trophy" size={16} />
            OFFICIAL BATTLE SCORECARD
          </h2>
          <button
            type="button"
            onClick={() => setJustFinishedResult(null)}
            className="min-h-11 rounded border-2 border-[#2a1d15] bg-[#ffbe2e] px-3.5 py-1.5 font-game text-sm font-bold text-[#2a1d15] shadow-[inset_0_2px_0_#ffe499,inset_0_-2px_0_#c9830c,0_2px_0_#2a1d15] hover:bg-[#ffc94d] active:translate-y-[1px]"
          >
            {t('backMatchmaking')}
          </button>
        </div>
        <ScorecardDetails result={justFinishedResult} state={state} />
      </div>
    );
  }

  const resolvedSideB =
    selectedSideB?.filter((id) => opponentIdSet.has(id))
    ?? levelSortedOpponents.slice(0, requiredCount).map((entry) => entry.mc.id);

  const sideBMcs = resolvedSideB
    .map((id) => getMcById(state, id))
    .filter((m): m is MC => Boolean(m));

  const hasOpponentFilters =
    oppFilter !== 'all' || divisionFilter !== 'all' || searchQuery.trim().length > 0;

  const avgAOvr =
    sideAMcs.length > 0
      ? Math.round(
          sideAMcs.reduce((acc, m) => acc + getMcOverall(m, state), 0) /
            sideAMcs.length,
        )
      : 40;
  const avgBOvr =
    sideBMcs.length > 0
      ? Math.round(
          sideBMcs.reduce((acc, m) => acc + getMcOverall(m, state), 0) /
            sideBMcs.length,
        )
      : 40;

  const selectedVenue =
    getVenueById(selectedVenueId) ?? VENUES_BY_ID[selectedVenueId] ?? VENUES[0];

  const isVenueUnlocked = (unlockFame: number) =>
    state.studio.labelFame >= unlockFame;

  const toggleSideA = (id: ID) => {
    setErrorMsg(null);
    if (format === '1v1') {
      setSelectedSideA([id]);
      return;
    }
    setSelectedSideA(resolvedSideA.includes(id)
      ? resolvedSideA.filter((mcId) => mcId !== id)
      : [...resolvedSideA.slice(-1), id]);
  };

  const toggleSideB = (id: ID) => {
    setErrorMsg(null);
    if (format === '1v1') {
      setSelectedSideB([id]);
      return;
    }
    setSelectedSideB(resolvedSideB.includes(id)
      ? resolvedSideB.filter((mcId) => mcId !== id)
      : [...resolvedSideB.slice(-1), id]);
  };

  const handleFormatChange = (nextFormat: BattleFormat) => {
    if (nextFormat === format) return;
    setErrorMsg(null);
    setFormat(nextFormat);
    setSelectedSideA(null);
    setSelectedSideB(null);
  };

  const handleBookAndEnter = () => {
    setErrorMsg(null);
    void audioEngine.unlock();

    if (resolvedSideA.length !== requiredCount) {
      setErrorMsg(
        format === '2v2'
          ? 'Select 2 healthy roster MCs for Dos Por Dos.'
          : 'Select an active MC from your roster.',
      );
      return;
    }
    if (resolvedSideB.length !== requiredCount) {
      setErrorMsg(
        format === '2v2'
          ? 'Select 2 distinct opponents for Dos Por Dos.'
          : 'Select an opponent to battle.',
      );
      return;
    }

    const setupRes = actions.scheduleShowcase(
      resolvedSideA,
      resolvedSideB,
      selectedVenue.id,
      format,
    );
    if (!setupRes.ok) {
      setErrorMsg(setupRes.message);
      return;
    }
    const startRes = actions.startBattle(setupRes.value, true);
    if (!startRes.ok) {
      setErrorMsg(startRes.message);
      return;
    }
    if (document.scrollingElement) document.scrollingElement.scrollTop = 0;
    audioEngine.playSfx('round_bell');
  };

  const handleLaunchTournamentMatch = (instanceId: ID) => {
    setErrorMsg(null);
    void audioEngine.unlock();
    const res = actions.nextTournamentMatch(instanceId);
    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }
    const startRes = actions.startBattle(res.value, true);
    if (!startRes.ok) {
      setErrorMsg(startRes.message);
      return;
    }
    audioEngine.playSfx('round_bell');
  };

  const canBook =
    resolvedSideA.length === requiredCount &&
    resolvedSideB.length === requiredCount &&
    isVenueUnlocked(selectedVenue.unlockFame) &&
    (selectedVenue.bookingCost === 0 || state.finances.cash >= selectedVenue.bookingCost);
  const bookingHint = resolvedSideA.length < requiredCount
    ? `Choose ${requiredCount === 1 ? 'an available MC' : 'two available MCs'}. Finish any active drills or let resting MCs recover.`
    : resolvedSideB.length < requiredCount
      ? `Choose ${requiredCount === 1 ? 'an opponent' : 'two opponents'}.`
      : !isVenueUnlocked(selectedVenue.unlockFame)
        ? `Reach ${selectedVenue.unlockFame} Fame to book this venue.`
        : selectedVenue.bookingCost > 0 && state.finances.cash < selectedVenue.bookingCost
          ? `You need ${formatPeso(selectedVenue.bookingCost)} to book this venue.`
          : null;

  return (
    <div className={cn('space-y-4', className)}>
      {/* Ready Tournament Matches Quick Launch */}
      {readyTournamentMatches.length > 0 && (
        <section
          aria-label="Ready Tournament Matches"
          className="space-y-2.5 rounded border-2 border-[#2a1d15] bg-[#fff5cf] p-3.5 shadow-[inset_0_2px_0_#ffffff,0_3px_0_#9a6308] sm:p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <PixelIcon name="trophy" size={18} />
              <h2 className="font-[family-name:var(--font-pixel)] text-sm font-bold text-[#85450b] sm:text-base">
                TOURNAMENT BOUT READY
              </h2>
            </div>
            {onOpenTournaments && (
              <button
                type="button"
                onClick={onOpenTournaments}
                className="font-game text-xs font-bold text-[#0e5a50] underline underline-offset-4 hover:opacity-80"
              >
                View Full Bracket
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {readyTournamentMatches.map(({ instance, match }) => {
              const def = TOURNAMENTS_BY_ID[instance.defId];
              const entA = instance.entrants.find((e) => e.id === match.entrantA);
              const entB = instance.entrants.find((e) => e.id === match.entrantB);
              const venueId = def?.venueByRound[match.round];
              const venue = venueId ? VENUES_BY_ID[venueId] : undefined;

              return (
                <div
                  key={match.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded border-2 border-[#2a1d15] bg-[#fffdf5] p-3 shadow-[0_2px_0_#2a1d15]"
                >
                  <div className="space-y-1">
                    <div className="font-game text-sm font-bold text-[#2a1d15]">
                      {def?.name ?? instance.defId} —{' '}
                      <span className="text-[#85450b]">
                        {BRACKET_ROUND_LABELS[match.round]}
                      </span>
                    </div>
                    <div className="text-xs text-[#2a1d15]">
                      <span className={entA?.isPlayer ? 'font-bold text-[#0e5a50]' : 'font-semibold'}>
                        {entA?.displayName ?? 'TBD'}
                      </span>{' '}
                      <span className="text-[#5a452e]">vs</span>{' '}
                      <span className={entB?.isPlayer ? 'font-bold text-[#0e5a50]' : 'font-bold text-[#992323]'}>
                        {entB?.displayName ?? 'TBD'}
                      </span>
                    </div>
                    {venue && (
                      <div className="flex items-center gap-1 text-[11px] text-[#5a452e]">
                        <MapPin className="h-3 w-3 text-[#0e5a50]" />
                        {venue.name} ({venue.city})
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleLaunchTournamentMatch(instance.id)}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded border-2 border-[#2a1d15] bg-[#ffbe2e] px-3.5 py-2 font-game text-xs font-bold text-[#2a1d15] shadow-[inset_0_2px_0_#ffe499,inset_0_-2px_0_#c9830c,0_2px_0_#2a1d15] hover:bg-[#ffc94d] active:translate-y-[1px]"
                  >
                    <PixelIcon name="battle" size={14} />
                    Battle Now!
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Showcase Matchmaker */}
      <section
        aria-label={t('showcase')}
        className={cn(KAIRO_CARD, 'space-y-4 p-3 sm:space-y-5 sm:p-5')}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#d4bc8c] pb-3">
          <div className="flex flex-wrap items-center gap-x-2">
            <h1 className="game-page-title">{t('showcase')}</h1>
            <ContextTip topic={t('showcase')}>{t('tipMatchmaking')}</ContextTip>
          </div>

          {/* 1v1 / 2v2 Format Toggle */}
          <div className="inline-flex gap-1 rounded border-2 border-[#2a1d15] bg-[#e9cf92] p-1">
            <button
              type="button"
              aria-pressed={format === '1v1'}
              onClick={() => handleFormatChange('1v1')}
              className={cn(
                'inline-flex min-h-11 items-center gap-1.5 rounded-xs border-2 px-3 py-1.5 font-game text-xs font-bold whitespace-nowrap transition-colors sm:text-sm',
                format === '1v1'
                  ? 'border-[#2a1d15] bg-[#ffbe2e] text-[#2a1d15] shadow-[inset_0_2px_0_#ffe499,inset_0_-2px_0_#c9830c]'
                  : 'border-transparent text-[#3f2d1f] hover:bg-[#fffdf5]/75',
              )}
            >
              <PixelIcon name="mic" size={14} />
              1v1 Solo
            </button>
            <button
              type="button"
              aria-pressed={format === '2v2'}
              onClick={() => handleFormatChange('2v2')}
              disabled={healthyRosterMcs.length < 2}
              title={
                healthyRosterMcs.length < 2
                  ? 'Sign at least 2 active MCs for 2v2 Dos Por Dos'
                  : '2v2 Dos Por Dos tag battle'
              }
              className={cn(
                'inline-flex min-h-11 items-center gap-1.5 rounded-xs border-2 px-3 py-1.5 font-game text-xs font-bold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm',
                format === '2v2'
                  ? 'border-[#2a1d15] bg-[#ffbe2e] text-[#2a1d15] shadow-[inset_0_2px_0_#ffe499,inset_0_-2px_0_#c9830c]'
                  : 'border-transparent text-[#3f2d1f] hover:bg-[#fffdf5]/75',
              )}
            >
              <PixelIcon name="crew" size={14} />
              2v2 Dos Por Dos
            </button>
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded border-2 border-[#2a1d15] bg-[#fde9e9] px-3 py-2 text-xs font-semibold text-[#992323]"
          >
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Matchup Banner with High-Contrast Opaque Badges */}
        <div className="grid overflow-hidden rounded border-2 border-[#2a1d15] bg-[#f6efd9] shadow-[0_3px_0_#2a1d15] md:grid-cols-[minmax(0,1fr)_auto]">
          <div className="relative isolate flex min-h-32 flex-col justify-end gap-2 overflow-hidden p-3 sm:min-h-36 sm:p-4">
            <div className="absolute inset-0 -z-10" aria-hidden="true">
              <VenueBackdrop backdrop={selectedVenue.backdrop} className="h-full w-full" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#1a100a]/88 via-[#1a100a]/50 to-[#1a100a]/25" />
            </div>
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-xs border-2 border-[#2a1d15] bg-[#fffdf5] px-2 py-0.5 font-game text-xs font-bold text-[#2a1d15] shadow-[2px_2px_0_#2a1d15]">
                <MapPin className="h-3.5 w-3.5 text-[#0e5a50]" />
                {selectedVenue.name}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 font-game text-lg font-bold sm:text-xl">
              <span className="inline-flex items-center rounded-xs border-2 border-[#2a1d15] bg-[#12645a] px-2.5 py-0.5 text-[#fffdf5] shadow-[2px_2px_0_#0f0906]">
                <span aria-hidden="true" className="side-shape" data-side="A" />
                {sideAMcs.map((mc) => mc.stageName).join(' & ') || 'Pick your MC'}
              </span>
              <span className="rounded-xs border-2 border-[#2a1d15] bg-[#ffbe2e] px-1.5 py-0.5 font-[family-name:var(--font-pixel)] text-[11px] font-bold text-[#2a1d15] shadow-[2px_2px_0_#0f0906]">
                VS
              </span>
              <span className="inline-flex items-center rounded-xs border-2 border-[#2a1d15] bg-[#a8292b] px-2.5 py-0.5 text-[#fffdf5] shadow-[2px_2px_0_#0f0906]">
                <span aria-hidden="true" className="side-shape" data-side="B" />
                {sideBMcs.map((mc) => mc.stageName).join(' & ') || 'Pick an opponent'}
              </span>
            </div>
          </div>
          <div className="flex flex-col justify-center gap-2 border-t-2 border-[#2a1d15] bg-[#fffdf5] p-3 md:max-w-72 md:border-l-2 md:border-t-0 md:p-4">
            <p className="text-xs font-semibold text-[#5a452e] sm:text-sm">
              {selectedVenue.bookingCost ? `${formatPeso(selectedVenue.bookingCost)} booking` : 'Free booking'}
              {' · '}
              <strong className="text-[#85450b]">{formatPeso(selectedVenue.basePurse)}</strong> win purse
            </p>
            <Button
              data-guide-target="book"
              className="min-h-11 border-2 border-[#2a1d15] bg-[#ffbe2e] font-bold text-[#2a1d15] shadow-[inset_0_2px_0_#ffe499,inset_0_-2px_0_#c9830c,0_2px_0_#2a1d15] hover:bg-[#ffc94d]"
              onClick={handleBookAndEnter}
              disabled={!canBook}
              aria-describedby={bookingHint ? 'showcase-booking-hint' : undefined}
            >
              <PixelIcon name="battle" size={16} />
              {t('book')}
            </Button>
            {bookingHint && (
              <p id="showcase-booking-hint" className="text-xs font-semibold text-[#85400c] sm:text-sm">
                {bookingHint}
              </p>
            )}
          </div>
        </div>

        {/* Side A & Side B Pickers */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Side A: Player Roster */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="font-game text-sm font-bold text-[#0e5a50]">
                <span className="side-shape" data-side="A" aria-hidden="true" />
                {t('sideA')} ({resolvedSideA.length}/{requiredCount})
              </h3>
              <span className="text-xs font-semibold tabular-nums text-[#5a452e]">
                {healthyRosterMcs.length} ready
              </span>
            </div>

            {rosterMcs.length === 0 ? (
              <div className="rounded border-2 border-[#2a1d15] bg-[#f6efd9] p-4 text-xs text-[#5a452e]">
                No MCs on your roster yet. Sign a free agent in the Roster tab first.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {rosterMcs.map((mc) => {
                  const selected = resolvedSideA.includes(mc.id);
                  const resting = mc.restWeeks > 0;
                  const training = trainingMcIds.has(mc.id);
                  const unavailable = resting || training;
                  const ovr = getMcOverall(mc, state);
                  const lowEnergy = mc.energy < 30;
                  return (
                    <div key={mc.id} className="relative">
                      <button
                        type="button"
                        aria-pressed={selected}
                        disabled={unavailable}
                        onClick={() => toggleSideA(mc.id)}
                        className={cn(
                          'flex h-full w-full items-center gap-2.5 rounded border-2 border-[#2a1d15] p-2 text-left transition-colors shadow-[0_2px_0_#2a1d15] focus-visible:outline-2 disabled:cursor-not-allowed disabled:opacity-50',
                          selected
                            ? 'bg-[#e0f3ec] ring-2 ring-[#148f82]'
                            : 'bg-[#f6efd9] hover:bg-[#fff3d1]',
                        )}
                      >
                        <div className="shrink-0 rounded-xs border border-[#2a1d15] bg-[#fffdf5] p-0.5">
                          <McSprite
                            appearance={mc.appearance}
                            anim={selected ? 'hype' : 'idle'}
                            facing="right"
                            scale={2}
                          />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="truncate font-game text-sm font-bold text-[#2a1d15]">
                              {mc.stageName}
                            </span>
                            {selected && <Check className="h-4 w-4 shrink-0 text-[#0e5a50]" />}
                          </div>
                          <div className="flex flex-wrap items-center gap-1 text-[11px] tabular-nums text-[#5a452e]">
                            <span className="rounded-xs border border-[#2a1d15] bg-[#fffdf5] px-1.5 py-0.5 font-bold text-[#2a1d15]">
                              OVR {ovr}
                            </span>
                            <span>{ARCHETYPE_LABELS[mc.archetype]}</span>
                            <span>
                              {mc.record.wins}W-{mc.record.losses}L
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-[11px] font-semibold tabular-nums">
                            <span className={lowEnergy ? 'text-[#85400c]' : 'text-[#5a452e]'}>
                              {resting
                                ? `Resting (${mc.restWeeks}w)`
                                : training
                                  ? 'In Training'
                                  : `NRG ${Math.round(mc.energy)}/${mc.maxEnergy}`}
                            </span>
                          </div>
                        </div>
                      </button>
                      {onSelectMc && (
                        <button
                          type="button"
                          className="absolute bottom-1 right-1 min-h-11 rounded bg-[#fffdf5] px-2 py-1 text-xs font-bold text-[#0e5a50] underline underline-offset-2"
                          aria-label={`Open dossier for ${mc.stageName}`}
                          onClick={() => onSelectMc(mc.id)}
                        >
                          Dossier
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Side B: Opponents */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-game text-sm font-bold text-[#992323]">
                <span className="side-shape" data-side="B" aria-hidden="true" />
                {t('sideB')} ({resolvedSideB.length}/{requiredCount})
              </h3>
              <span className="text-xs font-semibold tabular-nums text-[#5a452e]">
                {hasOpponentFilters
                  ? `${visibleOpponents.length} of ${opponentCatalog.length}`
                  : `${opponentCatalog.length} available`}
              </span>
            </div>

            {/* Search & Division Filter */}
            <div className="flex flex-col gap-1.5 sm:flex-row">
              <div className="relative min-w-0 flex-1">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5a452e]"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(event) => {
                    setSearchQuery(event.target.value);
                    setOpponentLimit(OPPONENT_PAGE_SIZE);
                  }}
                  placeholder="Search emcee, hometown, crew…"
                  aria-label="Search opponents"
                  className="min-h-11 w-full rounded border-2 border-[#2a1d15] bg-[#fffdf5] py-1.5 pl-8 pr-11 font-game text-[#2a1d15] placeholder:text-[#695338] focus-visible:outline-2 sm:text-xs md:min-h-9 md:pr-8 [&::-webkit-search-cancel-button]:hidden"
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="Clear opponent search"
                    onClick={() => {
                      setSearchQuery('');
                      setOpponentLimit(OPPONENT_PAGE_SIZE);
                    }}
                    className="absolute inset-y-0 right-0 inline-flex w-11 items-center justify-center rounded-r-xs text-[#5a452e] hover:bg-[#f6efd9] hover:text-[#2a1d15] md:w-8"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
              <select
                value={divisionFilter}
                onChange={(event) => {
                  setDivisionFilter(event.target.value as 'all' | FlipTopDivision);
                  setOpponentLimit(OPPONENT_PAGE_SIZE);
                }}
                aria-label="Filter opponents by division"
                className="min-h-11 shrink-0 rounded border-2 border-[#2a1d15] bg-[#fffdf5] px-2.5 py-1.5 font-game font-semibold text-[#2a1d15] focus-visible:outline-2 sm:w-40 sm:text-xs md:min-h-9"
              >
                <option value="all">All Divisions</option>
                {OPPONENT_DIVISIONS.map((division) => (
                  <option key={division} value={division}>
                    {division}
                  </option>
                ))}
              </select>
            </div>

            {/* Quick Filter Pills */}
            <div className="flex flex-wrap gap-1" role="group" aria-label="Filter opponents">
              {OPPONENT_FILTERS.map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  aria-pressed={oppFilter === pill.id}
                  onClick={() => {
                    setOppFilter(pill.id);
                    setOpponentLimit(OPPONENT_PAGE_SIZE);
                  }}
                  className={cn(
                    'min-h-11 rounded-xs border-2 px-2 py-1 font-game text-xs font-bold whitespace-nowrap transition-colors md:min-h-8',
                    oppFilter === pill.id
                      ? 'border-[#2a1d15] bg-[#ffbe2e] text-[#2a1d15] shadow-[inset_0_1px_0_#ffe499,0_1px_0_#2a1d15]'
                      : 'border-[#715235] bg-[#f6efd9] text-[#3f2d1f] hover:bg-[#fffdf5]',
                  )}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            {visibleOpponents.length === 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded border-2 border-[#2a1d15] bg-[#f6efd9] p-4 text-xs text-[#5a452e]">
                <span>No opponents match this filter.</span>
                {hasOpponentFilters && (
                  <button
                    type="button"
                    onClick={() => {
                      setOppFilter('all');
                      setDivisionFilter('all');
                      setSearchQuery('');
                      setOpponentLimit(OPPONENT_PAGE_SIZE);
                    }}
                    className="min-h-11 rounded border-2 border-[#2a1d15] bg-[#fffdf5] px-2.5 py-1 font-game text-xs font-bold text-[#2a1d15] hover:bg-[#ffbe2e] md:min-h-8"
                  >
                    Reset filters
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {visibleOpponents.slice(0, opponentLimit).map((entry) => {
                  const { mc, profile, ovr } = entry;
                  const selected = resolvedSideB.includes(mc.id);
                  const diff = getDifficultyBadge(avgAOvr, ovr);
                  const badges = getOpponentBadges(entry);
                  const hometown = profile?.hometown || mc.hometown;
                  const recordLabel = formatRecord1v1(mc, profile);
                  return (
                    <button
                      key={mc.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => toggleSideB(mc.id)}
                      className={cn(
                        'flex items-center gap-2.5 rounded border-2 border-[#2a1d15] p-2 text-left transition-colors shadow-[0_2px_0_#2a1d15] focus-visible:outline-2',
                        selected
                          ? 'bg-[#fde9e9] ring-2 ring-[#e0484c]'
                          : 'bg-[#f6efd9] hover:bg-[#fff3d1]',
                      )}
                    >
                      <McPortrait
                        mcId={mc.id}
                        appearance={mc.appearance}
                        facing="left"
                        size={48}
                        className="shrink-0"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate font-game text-sm font-bold text-[#2a1d15]">
                            {mc.stageName}
                          </span>
                          <span
                            className={cn(
                              'shrink-0 rounded-xs border px-1.5 py-0.5 text-[10px] font-bold',
                              diff.cls,
                            )}
                          >
                            {diff.label}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] tabular-nums text-[#5a452e]">
                          <span className="rounded-xs border border-[#2a1d15] bg-[#fffdf5] px-1.5 py-0.5 font-bold text-[#2a1d15]">
                            OVR {ovr}
                          </span>
                          <span className="font-semibold text-[#2a1d15]">{recordLabel}</span>
                          {profile?.yearJoined != null && (
                            <span>{profile.yearJoined}</span>
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-1 text-[11px] text-[#5a452e]">
                          <span className="truncate">{hometown}</span>
                          <span className="shrink-0 font-semibold text-[#3f2d1f]">
                            {ARCHETYPE_LABELS[mc.archetype]}
                          </span>
                        </div>
                        {badges.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {badges.map((badge) => (
                              <span
                                key={badge.label}
                                className={cn(
                                  'rounded-xs border px-1 py-px font-game text-[9px] font-bold leading-none',
                                  badge.cls,
                                )}
                              >
                                {badge.label}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
                {visibleOpponents.length > opponentLimit && (
                  <Button
                    variant="outline"
                    className="min-h-11 border-2 border-[#2a1d15] bg-[#fffdf5] font-bold tabular-nums text-[#2a1d15] sm:col-span-2"
                    onClick={() => setOpponentLimit((limit) => limit + OPPONENT_PAGE_SIZE)}
                  >
                    Show more opponents (+{Math.min(OPPONENT_PAGE_SIZE, visibleOpponents.length - opponentLimit)})
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Venue Ladder Selector with Crisp 2:1 Thumbnails */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-game text-sm font-bold text-[#2a1d15]">
              Select Venue
            </h3>
            <span className="inline-flex items-center gap-1 text-xs font-semibold tabular-nums text-[#5a452e]">
              <PixelIcon name="fame" size={13} />
              Label Fame: <strong className="text-[#85450b]">{state.studio.labelFame}</strong>
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {VENUES.map((venue) => {
              const unlocked = isVenueUnlocked(venue.unlockFame);
              const selected = selectedVenue.id === venue.id;
              const affordable = venue.bookingCost === 0 || state.finances.cash >= venue.bookingCost;
              return (
                <button
                  key={venue.id}
                  type="button"
                  aria-pressed={selected}
                  disabled={!unlocked}
                  onClick={() => {
                    setErrorMsg(null);
                    setSelectedVenueId(venue.id);
                  }}
                  className={cn(
                    'flex flex-col justify-between rounded border-2 border-[#2a1d15] p-2.5 text-left transition-colors shadow-[0_2px_0_#2a1d15] focus-visible:outline-2 disabled:cursor-not-allowed disabled:opacity-55',
                    selected
                      ? 'bg-[#fff5cf] ring-2 ring-[#ffbe2e]'
                      : 'bg-[#f6efd9] hover:bg-[#fffdf5]',
                  )}
                >
                  <div>
                    <img
                      className="pixel mb-2 block aspect-2/1 w-full rounded-xs border-2 border-[#2a1d15] object-cover"
                      src={VENUE_ART[venue.backdrop]}
                      alt=""
                      loading="lazy"
                    />
                    <div className="space-y-0.5">
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-game text-sm font-bold text-[#2a1d15]">
                          {venue.name}
                        </span>
                        {!unlocked ? (
                          <Lock className="h-3.5 w-3.5 shrink-0 text-[#5a452e]" />
                        ) : (
                          <span className="rounded-xs border border-[#2a1d15] bg-[#ffbe2e] px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-[#2a1d15]">
                            T{venue.tier}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#5a452e]">
                        {venue.city} • {venue.capacity.toLocaleString()} cap
                      </div>
                    </div>
                  </div>

                  <div className="mt-2 space-y-0.5 border-t border-[#d4bc8c] pt-1.5 text-[11px] tabular-nums">
                    {!unlocked ? (
                      <div className="font-semibold text-[#85400c]">
                        Unlocks at {venue.unlockFame} Label Fame
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center justify-between">
                          <span className="text-[#5a452e]">Purse</span>
                          <span className="font-bold text-[#85450b]">
                            {formatPeso(venue.basePurse)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-[#5a452e]">Booking</span>
                          <span className={cn('font-semibold', affordable ? 'text-[#2a1d15]' : 'text-[#992323]')}>
                            {venue.bookingCost === 0 ? 'Free' : formatPeso(venue.bookingCost)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[#5a452e]">
                          <span>Hype {venue.hypeMultiplier.toFixed(2)}x</span>
                          <span>+{venue.chokePressure}% choke</span>
                        </div>
                      </>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Tale of the Tape Summary */}
        <div className="space-y-2.5 rounded border-2 border-[#2a1d15] bg-[#f6efd9] p-3 sm:p-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 font-game text-sm">
              <span className="font-bold text-[#0e5a50]">
                {sideAMcs.map((m) => m.stageName).join(' & ') || 'Pick Side A'}
              </span>
              <span className="text-xs font-semibold tabular-nums text-[#5a452e]">
                (OVR {avgAOvr})
              </span>
              <span className="font-[family-name:var(--font-pixel)] text-xs font-bold text-[#85450b]">
                VS
              </span>
              <span className="font-bold text-[#992323]">
                {sideBMcs.map((m) => m.stageName).join(' & ') || 'Pick Side B'}
              </span>
              <span className="text-xs font-semibold tabular-nums text-[#5a452e]">
                (OVR {avgBOvr})
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums text-[#5a452e]">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-[#85450b]" />
                {selectedVenue.name}
              </span>
              <span className="inline-flex items-center gap-1">
                <PixelIcon name="cash" size={13} />
                Win Purse: {formatPeso(selectedVenue.basePurse)}
              </span>
              <span className="inline-flex items-center gap-1">
                <PixelIcon name="flame" size={13} />
                Hype {selectedVenue.hypeMultiplier.toFixed(2)}x
              </span>
              {selectedVenue.bookingCost > 0 && (
                <span>
                  Booking Fee:{' '}
                  <strong
                    className={
                      state.finances.cash >= selectedVenue.bookingCost
                        ? 'text-[#2a1d15]'
                        : 'text-[#992323]'
                    }
                  >
                    {formatPeso(selectedVenue.bookingCost)}
                  </strong>
                </span>
              )}
            </div>
          </div>

          {sideAMcs.length > 0 && sideBMcs.length > 0 && (
            <div className="grid grid-cols-3 gap-1.5 border-t border-[#d4bc8c] pt-2.5 text-[11px] tabular-nums sm:grid-cols-6">
              {CORE_STAT_KEYS.map((statKey: CoreStatKey) => {
                const aAvg = Math.round(
                  sideAMcs.reduce(
                    (s, m) => s + getEffectiveStats(m, state)[statKey],
                    0,
                  ) / sideAMcs.length,
                );
                const bAvg = Math.round(
                  sideBMcs.reduce(
                    (s, m) => s + getEffectiveStats(m, state)[statKey],
                    0,
                  ) / sideBMcs.length,
                );
                return (
                  <div
                    key={statKey}
                    className="rounded-xs border border-[#2a1d15] bg-[#fffdf5] px-2 py-1 text-center"
                  >
                    <div className="text-[10px] font-bold uppercase text-[#5a452e]">
                      {statKey}
                    </div>
                    <div className="font-game font-bold">
                      <span className={aAvg >= bAvg ? 'text-[#0e5a50]' : 'text-[#2a1d15]'}>
                        {aAvg}
                      </span>
                      <span className="mx-1 text-[#695338]">/</span>
                      <span className={bAvg > aAvg ? 'text-[#992323]' : 'text-[#2a1d15]'}>
                        {bAvg}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <ListBoundary error={t('brokenHistory')}>
        <BattleHistory
          state={state}
          onInspect={setInspectResult}
          onReplay={(id) => {
            void audioEngine.unlock();
            setReplayId(id);
            if (document.scrollingElement) document.scrollingElement.scrollTop = 0;
          }}
        />
      </ListBoundary>

      <ScorecardModal
        result={inspectResult}
        state={state}
        onClose={() => setInspectResult(null)}
      />
    </div>
  );
}
