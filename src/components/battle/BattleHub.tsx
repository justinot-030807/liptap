import { VENUE_ART } from '@/assets/artManifest';
import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  Coins,
  Eye,
  Flame,
  History,
  Lock,
  MapPin,
  Mic,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import { BRACKET_ROUND_LABELS, TOURNAMENTS_BY_ID, VENUES, VENUES_BY_ID } from '@/data';
import {
  getEffectiveStats,
  getMcById,
  getMcOverall,
  getNextPlayerMatch,
  getVenueById,
  useGame,
} from '@/engine';
import { audioEngine } from '@/audio';
import { cn, formatPeso, formatViews } from '@/lib/utils';
import { McSprite, VenueBackdrop } from '@/sprites';
import { Button } from '@/components/ui';
import {
  CORE_STAT_KEYS,
  type Archetype,
  type BattleFormat,
  type BattleResult,
  type BracketMatch,
  type CoreStatKey,
  type ID,
  type MC,
  type TournamentInstance,
} from '@/types/game';
import { BattleStage } from './BattleStage';
import { ScorecardDetails, ScorecardModal } from './ScorecardModal';

export interface BattleHubProps {
  onOpenTournaments?: () => void;
  onSelectMc?: (mcId: ID) => void;
  className?: string;
}

const ARCHETYPE_LABELS: Record<Archetype, string> = {
  lyricist: 'Lyricist',
  comedy: 'Comedy',
  speed_flow: 'Speed Flow',
  aggro: 'Aggro',
  freestyle: 'Freestyle',
  technical: 'Technical',
};

function getDifficultyBadge(playerOvr: number, oppOvr: number) {
  const diff = oppOvr - playerOvr;
  if (diff >= 15) return { label: 'Boss', cls: 'border-crimson/60 bg-crimson/15 text-crimson' };
  if (diff >= 5) return { label: 'Tough', cls: 'border-warning/60 bg-warning/15 text-warning' };
  if (diff <= -8) return { label: 'Underdog', cls: 'border-teal/60 bg-teal/15 text-teal' };
  return { label: 'Even', cls: 'border-border bg-secondary text-foreground' };
}

/**
 * Pre-battle Showcase Matchmaker, Ready Tournament Launcher, and Battle History.
 * Renders `<BattleStage />` seamlessly when a battle is live.
 */
export function BattleHub({
  onOpenTournaments,
  onSelectMc,
  className,
}: BattleHubProps) {
  const state = useGame((s) => s.state);
  const actions = useGame((s) => s.actions);

  const [format, setFormat] = useState<BattleFormat>('1v1');
  const [selectedSideA, setSelectedSideA] = useState<ID[] | null>(null);
  const [selectedSideB, setSelectedSideB] = useState<ID[] | null>(null);
  const [selectedVenueId, setSelectedVenueId] = useState<ID>(
    VENUES[0]?.id ?? 'venue-barangay-court',
  );
  const [oppFilter, setOppFilter] = useState<'all' | 'rival' | 'free_agent'>('all');
  const [opponentLimit, setOpponentLimit] = useState(4);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [inspectResult, setInspectResult] = useState<BattleResult | null>(null);
  const [replayId, setReplayId] = useState<ID | null>(null);
  const [justFinishedResult, setJustFinishedResult] =
    useState<BattleResult | null>(null);

  const rosterMcs = useMemo(() => {
    if (!state) return [];
    return state.rosterOrder
      .map((id) => getMcById(state, id))
      .filter((mc): mc is MC => Boolean(mc));
  }, [state]);

  const trainingMcIds = useMemo(() => {
    if (!state) return new Set<ID>();
    return new Set(state.training.active.map((s) => s.mcId));
  }, [state]);

  const healthyRosterMcs = useMemo(
    () =>
      rosterMcs.filter(
        (mc) => mc.restWeeks === 0 && !trainingMcIds.has(mc.id),
      ),
    [rosterMcs, trainingMcIds],
  );

  const opponents = useMemo(() => {
    if (!state) return [];
    return Object.values(state.mcs)
      .filter((m) => m.status === 'rival' || m.status === 'free_agent')
      .sort((a, b) => getMcOverall(a, state) - getMcOverall(b, state));
  }, [state]);
  const visibleOpponents = opponents.filter((m) => oppFilter === 'all' || m.status === oppFilter);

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

  // Render live battle stage automatically if a battle is active
  if (state.battles.live) {
    return (
      <BattleStage
        className={className}
        onComplete={(result) => setJustFinishedResult(result)}
        onClose={() => setJustFinishedResult(null)}
      />
    );
  }

  const replayResult = replayId ? state.battles.results[replayId] : undefined;
  if (replayResult) {
    return <BattleStage key={replayResult.id} className={className} replayResult={replayResult}
      onClose={() => setReplayId(null)} />;
  }

  // Show just-finished battle verdict cleanly if `finishBattle()` cleared `battles.live`
  if (justFinishedResult && state.battles.results[justFinishedResult.id]) {
    return (
      <div className={cn('space-y-4', className)}>
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-gold/50 bg-card px-4 py-3">
          <h2 className="font-[family-name:var(--font-pixel)] text-base sm:text-lg text-gold">
            OFFICIAL BATTLE SCORECARD
          </h2>
          <button
            type="button"
            onClick={() => setJustFinishedResult(null)}
            className="rounded border border-gold/50 bg-primary px-4 py-2 font-[family-name:var(--font-game)] text-sm font-semibold text-primary-foreground hover:opacity-90"
          >
            Back to Matchmaker
          </button>
        </div>
        <ScorecardDetails result={justFinishedResult} state={state} />
      </div>
    );
  }

  const requiredCount = format === '2v2' ? 2 : 1;

  const resolvedSideA =
    selectedSideA?.filter((id) => healthyRosterMcs.some((mc) => mc.id === id))
    ?? healthyRosterMcs.slice(0, requiredCount).map((mc) => mc.id);
  const resolvedSideB =
    selectedSideB?.filter((id) => opponents.some((mc) => mc.id === id))
    ?? opponents.slice(0, requiredCount).map((mc) => mc.id);

  const sideAMcs = resolvedSideA
    .map((id) => getMcById(state, id))
    .filter((m): m is MC => Boolean(m));
  const sideBMcs = resolvedSideB
    .map((id) => getMcById(state, id))
    .filter((m): m is MC => Boolean(m));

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

  const historyResults = state.battles.history
    .map((id) => state.battles.results[id])
    .filter((r): r is BattleResult => Boolean(r));

  return (
    <div className={cn('space-y-6', className)}>
      {/* Ready Tournament Matches Quick Launch */}
      {readyTournamentMatches.length > 0 && (
        <section
          aria-label="Ready Tournament Matches"
          className="rounded-md border border-gold/60 bg-gold/10 p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Trophy className="h-5 w-5 text-gold" />
              <h2 className="font-[family-name:var(--font-pixel)] text-base text-gold">
                TOURNAMENT BOUT READY
              </h2>
            </div>
            {onOpenTournaments && (
              <button
                type="button"
                onClick={onOpenTournaments}
                className="text-xs font-[family-name:var(--font-game)] text-teal underline underline-offset-4 hover:opacity-80"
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
                  className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-card p-3"
                >
                  <div className="space-y-1">
                    <div className="font-[family-name:var(--font-game)] text-sm font-semibold text-foreground">
                      {def?.name ?? instance.defId} —{' '}
                      <span className="text-gold">
                        {BRACKET_ROUND_LABELS[match.round]}
                      </span>
                    </div>
                    <div className="text-xs text-foreground">
                      <span className={entA?.isPlayer ? 'text-teal font-semibold' : ''}>
                        {entA?.displayName ?? 'TBD'}
                      </span>{' '}
                      <span className="text-muted-foreground">vs</span>{' '}
                      <span className={entB?.isPlayer ? 'text-teal font-semibold' : 'text-crimson'}>
                        {entB?.displayName ?? 'TBD'}
                      </span>
                    </div>
                    {venue && (
                      <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                        <MapPin className="h-3 w-3" />
                        {venue.name} ({venue.city})
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleLaunchTournamentMatch(instance.id)}
                    className="inline-flex items-center gap-1.5 rounded border border-gold/60 bg-primary px-3.5 py-2 font-[family-name:var(--font-game)] text-xs font-semibold text-primary-foreground hover:opacity-90"
                  >
                    <Swords className="h-4 w-4" />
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
        aria-label="Showcase Matchmaking"
        className="game-case space-y-4 p-3 sm:space-y-5 sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
          <div>
            <h1 className="game-page-title">
              SHOWCASE MATCHMAKER
            </h1>
          </div>

          {/* 1v1 / 2v2 Format Toggle */}
          <div className="inline-flex rounded-md border border-border bg-secondary p-1 gap-1">
            <button
              type="button"
              aria-pressed={format === '1v1'}
              onClick={() => handleFormatChange('1v1')}
              className={cn(
                'inline-flex min-h-11 items-center gap-1.5 rounded px-3 py-1.5 font-game text-sm font-semibold transition-colors',
                format === '1v1'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Mic className="h-3.5 w-3.5" />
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
                'inline-flex min-h-11 items-center gap-1.5 rounded px-3 py-1.5 font-game text-sm font-semibold transition-colors disabled:opacity-45 disabled:cursor-not-allowed',
                format === '2v2'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Users className="h-3.5 w-3.5" />
              2v2 Dos Por Dos
            </button>
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-md border border-crimson/60 bg-crimson/15 px-3 py-2 text-xs text-crimson"
          >
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="grid overflow-hidden rounded-md border border-border bg-background md:grid-cols-[minmax(0,1fr)_auto]">
          <div className="relative isolate flex min-h-32 flex-col justify-end overflow-hidden p-3 sm:min-h-36 sm:p-4">
            <div className="absolute inset-0 -z-10" aria-hidden="true">
              <VenueBackdrop backdrop={selectedVenue.backdrop} className="h-full w-full" />
              <div className="absolute inset-0 bg-ink/65" />
            </div>
            <p className="mb-1 flex items-center gap-1.5 text-sm font-semibold text-cream"><MapPin className="h-4 w-4" />{selectedVenue.name}</p>
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 font-game text-xl font-bold">
              <span className="match-name bg-teal text-cream">{sideAMcs.map((mc) => mc.stageName).join(' & ') || 'Pick your MC'}</span>
              <span className="font-pixel text-xs text-cream">VS</span>
              <span className="match-name bg-crimson text-cream">{sideBMcs.map((mc) => mc.stageName).join(' & ') || 'Pick an opponent'}</span>
            </div>
          </div>
          <div className="flex flex-col justify-center gap-2 border-t border-border p-3 md:max-w-72 md:border-l md:border-t-0 md:p-4">
            <p className="text-sm text-muted-foreground">
              {selectedVenue.bookingCost ? `${formatPeso(selectedVenue.bookingCost)} booking` : 'Free booking'}
              {' · '}{formatPeso(selectedVenue.basePurse)} win purse
            </p>
            <Button onClick={handleBookAndEnter} disabled={!canBook} aria-describedby={bookingHint ? 'showcase-booking-hint' : undefined}>
              <Swords />Book &amp; Prepare
            </Button>
            {bookingHint && <p id="showcase-booking-hint" className="text-sm text-warning">{bookingHint}</p>}
          </div>
        </div>

        {/* Side A & Side B Pickers */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Side A: Player Roster */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="font-[family-name:var(--font-game)] text-sm font-semibold text-teal">
                Side A — Your Label ({resolvedSideA.length}/{requiredCount})
              </h3>
              <span className="text-xs text-muted-foreground tabular-nums">
                {healthyRosterMcs.length} ready
              </span>
            </div>

            {rosterMcs.length === 0 ? (
              <div className="rounded-md border border-border bg-secondary/40 p-4 text-xs text-muted-foreground">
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
                        'flex h-full w-full items-center gap-3 rounded-md border p-2.5 text-left transition-colors focus-visible:outline-2 disabled:opacity-50 disabled:cursor-not-allowed',
                        selected
                          ? 'border-teal bg-teal/15'
                          : 'border-border bg-secondary/40 hover:border-teal/50',
                      )}
                    >
                      <div className="shrink-0 rounded border border-border/80 bg-background/70 p-1">
                        <McSprite
                          appearance={mc.appearance}
                          anim={selected ? 'hype' : 'idle'}
                          facing="right"
                          scale={2}
                        />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate font-[family-name:var(--font-game)] text-sm font-semibold text-foreground">
                            {mc.stageName}
                          </span>
                          {selected && <Check className="h-4 w-4 shrink-0 text-teal" />}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground tabular-nums">
                          <span className="rounded bg-card px-1.5 py-0.5 text-foreground">
                            OVR {ovr}
                          </span>
                          <span>{ARCHETYPE_LABELS[mc.archetype]}</span>
                          <span>
                            {mc.record.wins}W-{mc.record.losses}L
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px] tabular-nums">
                          <span
                            className={cn(
                              lowEnergy ? 'text-warning font-medium' : 'text-muted-foreground',
                            )}
                          >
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
                      <button type="button" className="absolute bottom-1 right-1 rounded px-2 py-1 text-xs text-teal underline underline-offset-2" aria-label={`Open dossier for ${mc.stageName}`} onClick={() => onSelectMc(mc.id)}>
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
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-[family-name:var(--font-game)] text-sm font-semibold text-crimson">
                Side B — Opponents ({resolvedSideB.length}/{requiredCount})
              </h3>
              <div className="inline-flex rounded border border-border bg-secondary p-0.5 text-[11px]">
                {(['all', 'rival', 'free_agent'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    aria-pressed={oppFilter === tab}
                    onClick={() => {
                      setOppFilter(tab);
                      setOpponentLimit(4);
                    }}
                    className={cn(
                      'min-h-11 rounded px-2 font-game text-sm capitalize md:min-h-8',
                      oppFilter === tab
                        ? 'bg-card text-foreground'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {tab === 'free_agent' ? 'Free Agents' : tab === 'rival' ? 'Rivals' : 'All'}
                  </button>
                ))}
              </div>
            </div>

            {visibleOpponents.length === 0 ? (
              <div className="rounded-md border border-border bg-secondary/40 p-4 text-xs text-muted-foreground">
                No opponents match this filter.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {visibleOpponents.slice(0, opponentLimit).map((mc) => {
                  const selected = resolvedSideB.includes(mc.id);
                  const ovr = getMcOverall(mc, state);
                  const diff = getDifficultyBadge(avgAOvr, ovr);
                  return (
                    <button
                      key={mc.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => toggleSideB(mc.id)}
                      className={cn(
                        'flex items-center gap-3 rounded-md border p-2.5 text-left transition-colors focus-visible:outline-2',
                        selected
                          ? 'border-crimson bg-crimson/15'
                          : 'border-border bg-secondary/40 hover:border-crimson/50',
                      )}
                    >
                      <div className="shrink-0 rounded border border-border/80 bg-background/70 p-1">
                        <McSprite
                          appearance={mc.appearance}
                          anim={selected ? 'hype' : 'idle'}
                          facing="left"
                          scale={2}
                        />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate font-[family-name:var(--font-game)] text-sm font-semibold text-foreground">
                            {mc.stageName}
                          </span>
                          <span
                            className={cn(
                              'shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-medium',
                              diff.cls,
                            )}
                          >
                            {diff.label}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground tabular-nums">
                          <span className="rounded bg-card px-1.5 py-0.5 text-foreground">
                            OVR {ovr}
                          </span>
                          <span>{ARCHETYPE_LABELS[mc.archetype]}</span>
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-muted-foreground tabular-nums">
                          <span className="truncate">{mc.hometown}</span>
                          <span className="text-gold">{mc.hidden.clout} Clout</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
                {visibleOpponents.length > opponentLimit && (
                  <Button
                    variant="outline"
                    className="sm:col-span-2"
                    onClick={() => setOpponentLimit((limit) => limit + 4)}
                  >
                    Show more opponents
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Venue Ladder Selector */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-[family-name:var(--font-game)] text-sm font-semibold text-foreground">
              Select Venue
            </h3>
            <span className="text-xs text-muted-foreground tabular-nums">
              Label Fame: <strong className="text-gold">{state.studio.labelFame}</strong>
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
                    'flex flex-col justify-between rounded-md border p-3 text-left transition-colors focus-visible:outline-2 disabled:opacity-55 disabled:cursor-not-allowed',
                    selected
                      ? 'border-gold bg-gold/12'
                      : 'border-border bg-secondary/40 hover:border-gold/50',
                  )}
                >
                  <img className="venue-preview pixel" src={VENUE_ART[venue.backdrop]} alt="" loading="lazy" />
                  <div className="space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-[family-name:var(--font-game)] text-sm font-semibold text-foreground">
                        {venue.name}
                      </span>
                      {!unlocked ? (
                        <Lock className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                      ) : (
                        <span className="rounded bg-card px-1.5 py-0.5 text-[10px] text-gold tabular-nums">
                          T{venue.tier}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      {venue.city} • {venue.capacity.toLocaleString()} cap
                    </div>
                  </div>

                  <div className="mt-2.5 border-t border-border/70 pt-2 text-[11px] tabular-nums space-y-1">
                    {!unlocked ? (
                      <div className="text-warning font-medium">
                        Unlocks at {venue.unlockFame} Label Fame
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground">Purse</span>
                          <span className="font-semibold text-gold">
                            {formatPeso(venue.basePurse)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground">Booking</span>
                          <span className={affordable ? 'text-foreground' : 'text-crimson'}>
                            {venue.bookingCost === 0 ? 'Free' : formatPeso(venue.bookingCost)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-muted-foreground">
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

        {/* Matchup Preview, Tale of the Tape & Book CTA */}
        <div className="rounded-md border border-border bg-secondary/60 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 font-[family-name:var(--font-game)] text-sm">
                <span className="text-teal font-semibold">
                  {sideAMcs.map((m) => m.stageName).join(' & ') || 'Pick Side A'}
                </span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  (OVR {avgAOvr})
                </span>
                <span className="font-[family-name:var(--font-pixel)] text-xs text-gold">
                  VS
                </span>
                <span className="text-crimson font-semibold">
                  {sideBMcs.map((m) => m.stageName).join(' & ') || 'Pick Side B'}
                </span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  (OVR {avgBOvr})
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-gold" />
                  {selectedVenue.name}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Coins className="h-3.5 w-3.5 text-gold" />
                  Win Purse: {formatPeso(selectedVenue.basePurse)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Flame className="h-3.5 w-3.5 text-teal" />
                  Hype {selectedVenue.hypeMultiplier.toFixed(2)}x
                </span>
                {selectedVenue.bookingCost > 0 && (
                  <span>
                    Booking Fee:{' '}
                    <strong
                      className={
                        state.finances.cash >= selectedVenue.bookingCost
                          ? 'text-foreground'
                          : 'text-crimson'
                      }
                    >
                      {formatPeso(selectedVenue.bookingCost)}
                    </strong>
                  </span>
                )}
              </div>
            </div>

          </div>

          {sideAMcs.length > 0 && sideBMcs.length > 0 && (
            <div className="grid grid-cols-3 gap-2 border-t border-border/70 pt-2.5 sm:grid-cols-6 text-[11px] tabular-nums">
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
                    className="rounded border border-border/70 bg-card/70 px-2 py-1 text-center"
                  >
                    <div className="uppercase text-[10px] text-muted-foreground">
                      {statKey}
                    </div>
                    <div className="font-[family-name:var(--font-game)] font-semibold">
                      <span className={aAvg >= bAvg ? 'text-teal' : 'text-foreground'}>
                        {aAvg}
                      </span>
                      <span className="mx-1 text-muted-foreground">/</span>
                      <span className={bAvg > aAvg ? 'text-crimson' : 'text-foreground'}>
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

      {/* Recent Battle History */}
      <section
        aria-label="Recent Battle History"
        className="rounded-md border border-border bg-card p-4 sm:p-5 space-y-3"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-gold" />
            <h2 className="font-[family-name:var(--font-pixel)] text-base text-foreground">
              RECENT BATTLE HISTORY
            </h2>
          </div>
          <span className="text-xs text-muted-foreground tabular-nums">
            {historyResults.length} battles
          </span>
        </div>

        {historyResults.length === 0 ? (
          <div className="rounded-md border border-border bg-secondary/35 p-5 text-center text-sm text-muted-foreground">
            No completed battles yet. Book your first showcase above to build your label’s record.
          </div>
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
                    <Button className="min-h-11" variant="outline" onClick={() => setInspectResult(res)}>Scorecard</Button>
                    {res.rounds.some((round) => round.events.length > 0) && (
                      <Button onClick={() => {
                        void audioEngine.unlock();
                        setReplayId(res.id);
                        if (document.scrollingElement) document.scrollingElement.scrollTop = 0;
                      }}>Watch Replay</Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <ScorecardModal
        result={inspectResult}
        state={state}
        onClose={() => setInspectResult(null)}
      />
    </div>
  );
}
