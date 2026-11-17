import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Calendar,
  Check,
  Coins,
  Crown,
  GitBranch,
  Lock,
  Swords,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { BRACKET_ROUND_LABELS, TOURNAMENTS, TOURNAMENTS_BY_ID } from '@/data';
import {
  getEligibleTournaments,
  getMcById,
  getMcOverall,
  getNextPlayerMatch,
  useGame,
} from '@/engine';
import { audioEngine } from '@/audio';
import { cn, formatPeso } from '@/lib/utils';
import { McSprite, TrophySprite } from '@/sprites';
import type {
  BattleResult,
  ID,
  MC,
  TournamentDef,
  TournamentInstance,
  TournamentTier,
} from '@/types/game';
import { ScorecardModal } from '@/components/battle';
import { BracketTree } from './BracketTree';

export interface TournamentViewProps {
  onBattleStarted?: () => void;
  className?: string;
}

type TournamentSubTab = 'leagues' | 'bracket' | 'trophies';

const TIER_STYLES: Record<TournamentTier, string> = {
  local: 'border-border bg-secondary text-foreground',
  regional: 'border-teal/50 bg-teal/15 text-teal',
  national: 'border-gold/50 bg-gold/15 text-gold',
  major: 'border-crimson/60 bg-crimson/15 text-crimson',
};

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function formatSchedule(month: number, week: number) {
  const mName = MONTH_NAMES[Math.max(0, Math.min(11, month - 1))] ?? `M${month}`;
  return `${mName} W${week}`;
}

/**
 * Seasonal FlipTop leagues, MC/Duo registration modal, interactive knockout bracket tree,
 * and Trophy Room / Hall of Fame.
 */
export function TournamentView({
  onBattleStarted,
  className,
}: TournamentViewProps) {
  const state = useGame((s) => s.state);
  const actions = useGame((s) => s.actions);

  const [subTab, setSubTab] = useState<TournamentSubTab>('leagues');
  const [selectedInstanceId, setSelectedInstanceId] = useState<ID | null>(null);
  const [registerModalDef, setRegisterModalDef] =
    useState<TournamentDef | null>(null);
  const [pickedMcIds, setPickedMcIds] = useState<ID[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [inspectResult, setInspectResult] = useState<BattleResult | null>(null);

  useEffect(() => {
    if (!registerModalDef) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setRegisterModalDef(null);
        setPickedMcIds([]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [registerModalDef]);

  const instancesList = useMemo(() => {
    if (!state) return [];
    return Object.values(state.tournaments.instances).sort((a, b) => {
      const aPlayer = a.entrants.some((e) => e.isPlayer) ? 1 : 0;
      const bPlayer = b.entrants.some((e) => e.isPlayer) ? 1 : 0;
      if (aPlayer !== bPlayer) return bPlayer - aPlayer;
      if (a.year !== b.year) return b.year - a.year;
      return a.status === 'in_progress' ? -1 : 1;
    });
  }, [state]);

  const activeInstance: TournamentInstance | null = useMemo(() => {
    if (instancesList.length === 0) return null;
    if (selectedInstanceId) {
      const found = instancesList.find((i) => i.id === selectedInstanceId);
      if (found) return found;
    }
    return instancesList[0] ?? null;
  }, [instancesList, selectedInstanceId]);

  const rosterMcs = useMemo(() => {
    if (!state) return [];
    return state.rosterOrder
      .map((id) => getMcById(state, id))
      .filter((mc): mc is MC => Boolean(mc));
  }, [state]);

  if (!state) return null;

  const eligibleDefs = getEligibleTournaments(state);
  const eligibleIds = new Set(eligibleDefs.map((d) => d.id));

  const openRegistrationModal = (def: TournamentDef) => {
    setErrorMsg(null);
    const healthyMcs = rosterMcs
      .filter((mc) => mc.restWeeks === 0)
      .sort((a, b) => b.hidden.clout - a.hidden.clout);
    const needed = def.format === '2v2' ? 2 : 1;
    setPickedMcIds(healthyMcs.slice(0, needed).map((m) => m.id));
    setRegisterModalDef(def);
  };

  const toggleRegisterMc = (mcId: ID, format: TournamentDef['format']) => {
    if (format === '1v1') {
      setPickedMcIds([mcId]);
      return;
    }
    setPickedMcIds((prev) => {
      if (prev.includes(mcId)) return prev.filter((id) => id !== mcId);
      if (prev.length >= 2) return [prev[1]!, mcId];
      return [...prev, mcId];
    });
  };

  const handleConfirmRegister = () => {
    if (!registerModalDef) return;
    setErrorMsg(null);
    void audioEngine.unlock();

    const needed = registerModalDef.format === '2v2' ? 2 : 1;
    if (pickedMcIds.length !== needed) {
      setErrorMsg(
        needed === 2
          ? 'Select 2 eligible MCs for Dos Por Dos.'
          : 'Select an eligible MC to enter.',
      );
      return;
    }

    const res = actions.registerTournament(registerModalDef.id, pickedMcIds);
    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }

    audioEngine.playSfx('cash');
    setSelectedInstanceId(res.value);
    setRegisterModalDef(null);
    setPickedMcIds([]);
    setSubTab('bracket');
  };

  const handleWithdraw = (instanceId: ID) => {
    setErrorMsg(null);
    const res = actions.withdrawTournament(instanceId);
    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }
    audioEngine.playSfx('click');
  };

  const handlePlayTournamentMatch = (instanceId: ID) => {
    setErrorMsg(null);
    void audioEngine.unlock();
    const res = actions.nextTournamentMatch(instanceId);
    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }
    const startRes = actions.startBattle(res.value);
    if (!startRes.ok) {
      setErrorMsg(startRes.message);
      return;
    }
    audioEngine.playSfx('round_bell');
    onBattleStarted?.();
  };

  const handleInspectMatchResult = (battleResultId: ID) => {
    const res = state.battles.results[battleResultId];
    if (res) setInspectResult(res);
  };

  const completedInstances = instancesList.filter(
    (inst) => inst.status === 'completed' && inst.championId,
  );

  const activeDef = activeInstance
    ? TOURNAMENTS_BY_ID[activeInstance.defId]
    : undefined;
  const activeNextMatch = activeInstance
    ? getNextPlayerMatch(activeInstance, state)
    : null;

  return (
    <div className={cn('space-y-5', className)}>
      {/* Header & Sub-Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-card px-4 py-3">
        <div>
          <h2 className="font-[family-name:var(--font-pixel)] text-lg text-gold">
            TOURNAMENTS &amp; BRACKETS
          </h2>
          <p className="text-xs text-muted-foreground">
            Compete in seasonal FlipTop brackets from Barangay Cyphers up to Araneta Coliseum.
          </p>
        </div>

        <div className="inline-flex rounded-md border border-border bg-secondary p-1 gap-1">
          <button
            type="button"
            onClick={() => setSubTab('leagues')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-[family-name:var(--font-game)] text-xs font-semibold transition-colors',
              subTab === 'leagues'
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <Calendar className="h-3.5 w-3.5" />
            Leagues
          </button>
          <button
            type="button"
            onClick={() => setSubTab('bracket')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-[family-name:var(--font-game)] text-xs font-semibold transition-colors',
              subTab === 'bracket'
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <GitBranch className="h-3.5 w-3.5" />
            Bracket
            {instancesList.some((i) => getNextPlayerMatch(i, state)) && (
              <span className="h-2 w-2 rounded-full bg-teal" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('trophies')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-[family-name:var(--font-game)] text-xs font-semibold transition-colors',
              subTab === 'trophies'
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <Trophy className="h-3.5 w-3.5" />
            Trophy Room ({state.tournaments.trophies.length})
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

      {/* SUB-TAB 1: Seasonal Leagues & Registration */}
      {subTab === 'leagues' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {TOURNAMENTS.map((def) => {
            const registeredInstanceId = state.tournaments.registrations[def.id];
            const currentInstance =
              (registeredInstanceId
                ? state.tournaments.instances[registeredInstanceId]
                : undefined) ??
              instancesList.find(
                (i) => i.defId === def.id && i.status !== 'completed',
              );

            const fameMet = state.studio.labelFame >= def.minLabelFame;
            const isEligible = eligibleIds.has(def.id);
            const playerNextMatch = currentInstance
              ? getNextPlayerMatch(currentInstance, state)
              : null;
            const isRegistered = Boolean(
              currentInstance?.entrants.some((e) => e.isPlayer) ||
                state.tournaments.registrations[def.id],
            );
            const canWithdraw =
              isRegistered &&
              Boolean(currentInstance) &&
              currentInstance!.status !== 'completed' &&
              !currentInstance!.matches.some(
                (m) => m.status === 'done' || m.status === 'live',
              );
            const neededCount = def.format === '2v2' ? 2 : 1;
            const healthyRosterCount = rosterMcs.filter(
              (m) => m.restWeeks === 0,
            ).length;

            return (
              <article
                key={def.id}
                className={cn(
                  'flex flex-col justify-between rounded-md border bg-card p-4 space-y-4',
                  playerNextMatch
                    ? 'border-gold/70'
                    : isRegistered
                      ? 'border-teal/60'
                      : 'border-border',
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={cn(
                          'rounded border px-2 py-0.5 font-[family-name:var(--font-game)] text-[11px] uppercase',
                          TIER_STYLES[def.tier],
                        )}
                      >
                        {def.tier}
                      </span>
                      <span className="rounded border border-border bg-secondary px-2 py-0.5 font-[family-name:var(--font-game)] text-[11px] text-foreground tabular-nums">
                        {def.format} • {def.bracketSize} MCs
                      </span>
                      {currentInstance && (
                        <span className="rounded border border-teal/50 bg-teal/15 px-2 py-0.5 font-[family-name:var(--font-game)] text-[11px] text-teal capitalize">
                          {currentInstance.status.replace(/_/g, ' ')} (Y{currentInstance.year})
                        </span>
                      )}
                    </div>

                    <h3 className="font-[family-name:var(--font-pixel)] text-base text-foreground">
                      {def.name}
                    </h3>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {def.description}
                    </p>
                  </div>

                  <div className="shrink-0 rounded-md border border-border bg-secondary/50 p-2">
                    <TrophySprite
                      sprite={def.trophy.sprite}
                      scale={2}
                      locked={!isEligible}
                    />
                  </div>
                </div>

                {/* Prize Pool & Gates */}
                <div className="grid grid-cols-2 gap-2 text-xs tabular-nums sm:grid-cols-4">
                  <div className="rounded border border-border bg-secondary/40 px-2.5 py-1.5">
                    <div className="text-[11px] text-muted-foreground">Champion</div>
                    <div className="font-[family-name:var(--font-game)] font-semibold text-gold">
                      {formatPeso(def.prizes.champion)}
                    </div>
                  </div>
                  <div className="rounded border border-border bg-secondary/40 px-2.5 py-1.5">
                    <div className="text-[11px] text-muted-foreground">Entry Fee</div>
                    <div
                      className={cn(
                        'font-[family-name:var(--font-game)] font-semibold',
                        state.finances.cash >= def.entryFee
                          ? 'text-foreground'
                          : 'text-crimson',
                      )}
                    >
                      {formatPeso(def.entryFee)}
                    </div>
                  </div>
                  <div className="rounded border border-border bg-secondary/40 px-2.5 py-1.5">
                    <div className="text-[11px] text-muted-foreground">Opens</div>
                    <div className="font-[family-name:var(--font-game)] text-foreground">
                      {formatSchedule(def.opensOn.month, def.opensOn.week)}
                    </div>
                  </div>
                  <div className="rounded border border-border bg-secondary/40 px-2.5 py-1.5">
                    <div className="text-[11px] text-muted-foreground">Gates</div>
                    <div
                      className={cn(
                        'font-[family-name:var(--font-game)]',
                        fameMet ? 'text-teal' : 'text-warning',
                      )}
                    >
                      {def.minLabelFame}F / {def.minClout}C
                    </div>
                  </div>
                </div>

                {/* Actions Footer */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                  <div className="text-[11px] text-muted-foreground italic">
                    “{def.tagline}”
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {currentInstance && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedInstanceId(currentInstance.id);
                          setSubTab('bracket');
                        }}
                        className="inline-flex items-center gap-1.5 rounded border border-border bg-secondary px-3 py-1.5 font-[family-name:var(--font-game)] text-xs text-foreground hover:border-gold hover:text-gold"
                      >
                        <GitBranch className="h-3.5 w-3.5" />
                        View Bracket
                      </button>
                    )}

                    {playerNextMatch && currentInstance ? (
                      <button
                        type="button"
                        onClick={() =>
                          handlePlayTournamentMatch(currentInstance.id)
                        }
                        className="inline-flex items-center gap-1.5 rounded border border-gold/60 bg-primary px-3.5 py-1.5 font-[family-name:var(--font-game)] text-xs font-semibold text-primary-foreground hover:opacity-90"
                      >
                        <Swords className="h-3.5 w-3.5" />
                        Battle Now!
                      </button>
                    ) : canWithdraw && currentInstance ? (
                      <button
                        type="button"
                        onClick={() => handleWithdraw(currentInstance.id)}
                        className="rounded border border-crimson/50 bg-crimson/15 px-3 py-1.5 font-[family-name:var(--font-game)] text-xs text-crimson hover:bg-crimson/25"
                      >
                        Withdraw
                      </button>
                    ) : !fameMet ? (
                      <span className="inline-flex items-center gap-1.5 rounded border border-border bg-secondary/60 px-3 py-1.5 text-xs text-muted-foreground">
                        <Lock className="h-3.5 w-3.5" />
                        Need {def.minLabelFame} Fame
                      </span>
                    ) : !isRegistered ? (
                      <button
                        type="button"
                        disabled={
                          !isEligible ||
                          healthyRosterCount < neededCount ||
                          state.finances.cash < def.entryFee
                        }
                        onClick={() => openRegistrationModal(def)}
                        title={
                          !isEligible
                            ? `Need ${neededCount} MC(s) averaging ${def.minClout}+ effective clout`
                            : healthyRosterCount < neededCount
                              ? `Need ${neededCount} healthy MC(s)`
                              : state.finances.cash < def.entryFee
                                ? `Need ${formatPeso(def.entryFee)}`
                                : 'Register for this tournament'
                        }
                        className="inline-flex items-center gap-1.5 rounded border border-gold/50 bg-primary px-3.5 py-1.5 font-[family-name:var(--font-game)] text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed"
                      >
                        <Users className="h-3.5 w-3.5" />
                        Register ({def.format})
                      </button>
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* SUB-TAB 2: Interactive Knockout Bracket */}
      {subTab === 'bracket' && (
        <div className="space-y-4">
          {instancesList.length === 0 ? (
            <div className="rounded-md border border-border bg-card p-8 text-center space-y-3">
              <GitBranch className="mx-auto h-8 w-8 text-muted-foreground" />
              <h3 className="font-[family-name:var(--font-pixel)] text-base text-foreground">
                No Active Brackets Yet
              </h3>
              <p className="mx-auto max-w-md text-sm text-muted-foreground">
                Register an MC in the Leagues tab or advance calendar weeks for seasonal brackets to kick off.
              </p>
              <button
                type="button"
                onClick={() => setSubTab('leagues')}
                className="rounded border border-gold/50 bg-primary px-4 py-2 font-[family-name:var(--font-game)] text-xs font-semibold text-primary-foreground hover:opacity-90"
              >
                Browse Leagues
              </button>
            </div>
          ) : (
            activeInstance &&
            activeDef && (
              <>
                {/* Bracket Selector & Action Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-card p-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <label
                      htmlFor="bracket-select"
                      className="font-[family-name:var(--font-game)] text-xs text-muted-foreground"
                    >
                      Tournament:
                    </label>
                    <select
                      id="bracket-select"
                      value={activeInstance.id}
                      onChange={(e) => setSelectedInstanceId(e.target.value)}
                      className="rounded border border-border bg-secondary px-2.5 py-1.5 font-[family-name:var(--font-game)] text-xs text-foreground focus-visible:outline-2"
                    >
                      {instancesList.map((inst) => {
                        const d = TOURNAMENTS_BY_ID[inst.defId];
                        return (
                          <option key={inst.id} value={inst.id}>
                            {d?.name ?? inst.defId} — Year {inst.year} (
                            {inst.status.replace(/_/g, ' ')})
                          </option>
                        );
                      })}
                    </select>

                    <span className="rounded border border-border bg-secondary px-2 py-1 text-xs text-muted-foreground tabular-nums">
                      Champion Prize: {formatPeso(activeDef.prizes.champion)}
                    </span>
                  </div>

                  {activeNextMatch && (
                    <button
                      type="button"
                      onClick={() =>
                        handlePlayTournamentMatch(activeInstance.id)
                      }
                      className="inline-flex items-center gap-2 rounded border border-gold/60 bg-primary px-4 py-2 font-[family-name:var(--font-game)] text-xs font-semibold text-primary-foreground hover:opacity-90"
                    >
                      <Swords className="h-4 w-4" />
                      Battle Now ({BRACKET_ROUND_LABELS[activeNextMatch.round]})
                    </button>
                  )}
                </div>

                <BracketTree
                  instance={activeInstance}
                  tournamentDef={activeDef}
                  mcs={state.mcs}
                  nextPlayerMatchId={activeNextMatch?.id}
                  onPlayMatch={handlePlayTournamentMatch}
                  onInspectResult={handleInspectMatchResult}
                />
              </>
            )
          )}
        </div>
      )}

      {/* SUB-TAB 3: Trophy Room & Hall of Fame */}
      {subTab === 'trophies' && (
        <div className="space-y-6">
          {/* Trophy Shelf */}
          <section
            aria-label="Trophy Shelf"
            className="rounded-md border border-border bg-card p-4 sm:p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Award className="h-5 w-5 text-gold" />
                <h3 className="font-[family-name:var(--font-pixel)] text-base text-gold">
                  TROPHY SHELF
                </h3>
              </div>
              <span className="text-xs text-muted-foreground tabular-nums">
                {state.tournaments.trophies.length} total earned
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {TOURNAMENTS.map((def) => {
                const earnedList = state.tournaments.trophies.filter(
                  (t) => t.tournamentDefId === def.id,
                );
                const unlocked = earnedList.length > 0;
                const latestWin = earnedList[earnedList.length - 1];
                const champNames = latestWin
                  ? latestWin.mcIds
                      .map((id) => getMcById(state, id)?.stageName ?? id)
                      .join(' & ')
                  : null;

                return (
                  <div
                    key={def.id}
                    className={cn(
                      'flex flex-col items-center rounded-md border p-4 text-center space-y-2.5',
                      unlocked
                        ? 'border-gold/60 bg-gold/10'
                        : 'border-border bg-secondary/35',
                    )}
                  >
                    <TrophySprite
                      sprite={def.trophy.sprite}
                      scale={2}
                      locked={!unlocked}
                    />
                    <div className="space-y-1">
                      <div
                        className={cn(
                          'font-[family-name:var(--font-game)] text-sm font-semibold',
                          unlocked ? 'text-gold' : 'text-muted-foreground',
                        )}
                      >
                        {def.trophy.name}
                      </div>
                      <p className="text-[11px] text-muted-foreground leading-snug">
                        {unlocked
                          ? def.trophy.description
                          : `Win ${def.name} to unlock.`}
                      </p>
                    </div>

                    {unlocked && latestWin && (
                      <div className="w-full border-t border-border/70 pt-2 text-[11px] tabular-nums">
                        <div className="font-semibold text-teal">
                          {champNames}
                        </div>
                        <div className="text-muted-foreground">
                          Year {latestWin.year}
                          {earnedList.length > 1
                            ? ` • ${earnedList.length}x Won`
                            : ''}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Hall of Fame */}
          <section
            aria-label="Hall of Fame"
            className="rounded-md border border-border bg-card p-4 sm:p-5 space-y-3"
          >
            <div className="flex items-center gap-2">
              <Crown className="h-4 w-4 text-gold" />
              <h3 className="font-[family-name:var(--font-pixel)] text-base text-foreground">
                HALL OF FAME
              </h3>
            </div>

            {completedInstances.length === 0 ? (
              <div className="rounded-md border border-border bg-secondary/35 p-5 text-center text-sm text-muted-foreground">
                No completed tournaments recorded yet. Crown your first champion to enter the Hall of Fame.
              </div>
            ) : (
              <div className="divide-y divide-border rounded-md border border-border">
                {completedInstances.map((inst) => {
                  const def = TOURNAMENTS_BY_ID[inst.defId];
                  const champ = inst.entrants.find(
                    (e) => e.id === inst.championId,
                  );
                  const finalMatch = inst.matches.find(
                    (m) => m.round === 'finals',
                  );
                  const runnerUpId =
                    finalMatch && finalMatch.winner
                      ? finalMatch.entrantA === finalMatch.winner
                        ? finalMatch.entrantB
                        : finalMatch.entrantA
                      : null;
                  const runnerUp = runnerUpId
                    ? inst.entrants.find((e) => e.id === runnerUpId)
                    : undefined;

                  return (
                    <div
                      key={inst.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-3"
                    >
                      <div className="flex items-center gap-3">
                        {def && (
                          <TrophySprite
                            sprite={def.trophy.sprite}
                            scale={1}
                            locked={false}
                          />
                        )}
                        <div className="space-y-0.5">
                          <div className="font-[family-name:var(--font-game)] text-sm font-semibold text-foreground">
                            {def?.name ?? inst.defId}{' '}
                            <span className="text-muted-foreground tabular-nums">
                              (Year {inst.year})
                            </span>
                          </div>
                          <div className="text-xs text-muted-foreground">
                            Champion:{' '}
                            <strong
                              className={
                                champ?.isPlayer ? 'text-teal' : 'text-gold'
                              }
                            >
                              {champ?.displayName ?? 'Unknown'}
                            </strong>
                            {runnerUp && (
                              <>
                                {' '}
                                • Runner-Up: <span>{runnerUp.displayName}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedInstanceId(inst.id);
                          setSubTab('bracket');
                        }}
                        className="rounded border border-border bg-secondary px-3 py-1.5 font-[family-name:var(--font-game)] text-xs text-foreground hover:border-gold hover:text-gold"
                      >
                        Bracket Archive
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Tournament Registration Modal */}
      {registerModalDef && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-3 sm:p-6 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={`Register for ${registerModalDef.name}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setRegisterModalDef(null);
              setPickedMcIds([]);
            }
          }}
        >
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-md border border-border bg-card p-4 sm:p-5 shadow-lg space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
              <div>
                <h3 className="font-[family-name:var(--font-pixel)] text-base text-gold">
                  ENTER {registerModalDef.name.toUpperCase()}
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5 tabular-nums">
                  Select {registerModalDef.format === '2v2' ? '2 MCs' : '1 MC'} with{' '}
                  {registerModalDef.minClout}+ Clout • Entry Fee:{' '}
                  {formatPeso(registerModalDef.entryFee)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setRegisterModalDef(null);
                  setPickedMcIds([]);
                }}
                className="inline-flex h-8 w-8 items-center justify-center rounded border border-border bg-secondary text-foreground hover:bg-accent"
                aria-label="Close registration modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {rosterMcs.length === 0 ? (
              <div className="rounded border border-border bg-secondary/40 p-4 text-xs text-muted-foreground">
                No MCs on your roster.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {rosterMcs.map((mc) => {
                  const healthy = mc.restWeeks === 0;
                  const picked = pickedMcIds.includes(mc.id);

                  return (
                    <button
                      key={mc.id}
                      type="button"
                      disabled={!healthy}
                      onClick={() =>
                        toggleRegisterMc(mc.id, registerModalDef.format)
                      }
                      className={cn(
                        'flex items-center gap-3 rounded-md border p-2.5 text-left transition-colors disabled:opacity-45 disabled:cursor-not-allowed',
                        picked
                          ? 'border-teal bg-teal/15'
                          : 'border-border bg-secondary/40 hover:border-teal/60',
                      )}
                    >
                      <McSprite
                        appearance={mc.appearance}
                        anim={picked ? 'hype' : 'idle'}
                        scale={2}
                      />
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate font-[family-name:var(--font-game)] text-sm font-semibold text-foreground">
                            {mc.stageName}
                          </span>
                          {picked && <Check className="h-4 w-4 text-teal" />}
                        </div>
                        <div className="text-[11px] text-muted-foreground tabular-nums">
                          OVR {getMcOverall(mc, state)} • Base Clout {mc.hidden.clout}
                        </div>
                        {!healthy && (
                          <div className="text-[11px] text-warning">
                            Resting ({mc.restWeeks}w)
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
              <div className="inline-flex items-center gap-1.5 text-xs text-muted-foreground tabular-nums">
                <Coins className="h-3.5 w-3.5 text-gold" />
                Entry Fee: {formatPeso(registerModalDef.entryFee)}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setRegisterModalDef(null);
                    setPickedMcIds([]);
                  }}
                  className="rounded border border-border bg-secondary px-3 py-1.5 font-[family-name:var(--font-game)] text-xs text-foreground hover:bg-accent"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={
                    pickedMcIds.length !==
                      (registerModalDef.format === '2v2' ? 2 : 1) ||
                    state.finances.cash < registerModalDef.entryFee
                  }
                  onClick={handleConfirmRegister}
                  className="rounded border border-gold/60 bg-primary px-4 py-1.5 font-[family-name:var(--font-game)] text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  Confirm Entry
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ScorecardModal
        result={inspectResult}
        state={state}
        onClose={() => setInspectResult(null)}
      />
    </div>
  );
}
