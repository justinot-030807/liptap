import { lazy, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Lock,
} from 'lucide-react';
import { BRACKET_ROUND_LABELS, TOURNAMENTS, TOURNAMENTS_BY_ID } from '@/data';
import {
  getEligibleTournaments,
  getEffectiveHidden,
  getMcById,
  getMcOverall,
  getNextPlayerMatch,
  useGame,
} from '@/engine';
import { audioEngine } from '@/audio';
import { cn, formatPeso } from '@/lib/utils';
import { McSprite, PixelIcon, TrophySprite } from '@/sprites';
import type {
  BattleResult,
  ID,
  MC,
  TournamentDef,
  TournamentInstance,
  TournamentTier,
} from '@/types/game';
import { ScorecardModal } from '@/components/battle';
import { Button, Modal } from '@/components/ui';
import { NewGamePlus } from './NewGamePlus';
import { useText } from '@/i18n';
import { ContextTip } from '@/components/ui/ContextTip';
import { ListBoundary, ListFeedback } from '@/components/ui/ListFeedback';

const BracketTree = lazy(() => import('./BracketTree').then(({ BracketTree }) => ({ default: BracketTree })));

export interface TournamentViewProps {
  onBattleStarted?: () => void;
  className?: string;
}

type TournamentSubTab = 'leagues' | 'bracket' | 'trophies';

const KAIRO_CARD =
  'rounded border-2 border-[#2a1d15] bg-[#fffdf5] shadow-[inset_0_2px_0_rgba(255,255,255,0.85),0_3px_0_#2a1d15]';

const TIER_STYLES: Record<TournamentTier, string> = {
  local: 'border-[#2a1d15] bg-[#f6efd9] text-[#2a1d15]',
  regional: 'border-[#2a1d15] bg-[#e0f3ec] text-[#0e5a50]',
  national: 'border-[#2a1d15] bg-[#ffbe2e] text-[#2a1d15]',
  major: 'border-[#2a1d15] bg-[#a8292b] text-[#fffdf5]',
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
  const t = useText();
  const state = useGame((s) => s.state);
  const actions = useGame((s) => s.actions);

  const [subTab, setSubTab] = useState<TournamentSubTab>('leagues');
  const [selectedInstanceId, setSelectedInstanceId] = useState<ID | null>(null);
  const [registerModalDef, setRegisterModalDef] =
    useState<TournamentDef | null>(null);
  const [pickedMcIds, setPickedMcIds] = useState<ID[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [inspectResult, setInspectResult] = useState<BattleResult | null>(null);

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
  const hasReadyMatch = instancesList.some((i) => getNextPlayerMatch(i, state));

  const openRegistrationModal = (def: TournamentDef) => {
    setErrorMsg(null);
    const healthyMcs = rosterMcs
      .filter((mc) => mc.restWeeks === 0)
      .sort((a, b) => getEffectiveHidden(b, state).clout - getEffectiveHidden(a, state).clout);
    const needed = def.format === '2v2' ? 2 : 1;
    setPickedMcIds(healthyMcs.slice(0, needed).map((m) => m.id));
    setRegisterModalDef(def);
  };

  const closeRegistration = () => {
    setRegisterModalDef(null);
    setPickedMcIds([]);
    setErrorMsg(null);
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
    closeRegistration();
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
    const startRes = actions.startBattle(res.value, true);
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
    <div className={cn('space-y-4', className)}>
      {/* Header & Single-Line Kairosoft Sub-Navigation */}
      <div className={cn(KAIRO_CARD, 'flex flex-wrap items-center justify-between gap-3 px-3 py-3 sm:px-4')}>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2">
            <h1 className="game-page-title">{t('tournamentBrackets')}</h1>
            <ContextTip topic={t(subTab === 'bracket' ? 'bracket' : 'leagues')}>
              {t(subTab === 'bracket' ? 'tipBracket' : 'tipLeagues')}
            </ContextTip>
          </div>
          <p className="text-xs text-[#5a452e] sm:text-sm">
            Compete in seasonal FlipTop brackets from Barangay Cyphers up to Araneta Coliseum.
          </p>
        </div>

        <div
          className="grid w-full grid-cols-3 gap-1 rounded border-2 border-[#2a1d15] bg-[#e9cf92] p-1 shadow-[inset_0_2px_0_rgba(42,29,21,0.14)] sm:w-auto"
          role="group"
          aria-label="League sections"
        >
          <button
            type="button"
            onClick={() => setSubTab('leagues')}
            aria-pressed={subTab === 'leagues'}
            className={cn(
              'inline-flex min-h-11 min-w-0 items-center justify-center gap-1 rounded-xs border-2 px-1.5 py-1.5 font-game text-xs font-bold whitespace-nowrap transition-colors sm:gap-1.5 sm:px-3 sm:text-sm',
              subTab === 'leagues'
                ? 'border-[#2a1d15] bg-[#ffbe2e] text-[#2a1d15] shadow-[inset_0_2px_0_#ffe499,inset_0_-2px_0_#c9830c]'
                : 'border-transparent text-[#3f2d1f] hover:bg-[#fffdf5]/75',
            )}
          >
            <PixelIcon name="calendar" size={14} className="shrink-0" />
            <span>{t('leagues')}</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('bracket')}
            aria-pressed={subTab === 'bracket'}
            className={cn(
              'relative inline-flex min-h-11 min-w-0 items-center justify-center gap-1 rounded-xs border-2 px-1.5 py-1.5 font-game text-xs font-bold whitespace-nowrap transition-colors sm:gap-1.5 sm:px-3 sm:text-sm',
              subTab === 'bracket'
                ? 'border-[#2a1d15] bg-[#ffbe2e] text-[#2a1d15] shadow-[inset_0_2px_0_#ffe499,inset_0_-2px_0_#c9830c]'
                : 'border-transparent text-[#3f2d1f] hover:bg-[#fffdf5]/75',
            )}
          >
            <PixelIcon name="battle" size={14} className="shrink-0" />
            <span>{t('bracket')}</span>
            {hasReadyMatch && (
              <>
                <span
                  aria-hidden="true"
                  className="absolute right-1 top-1 size-2 rounded-full border border-[#2a1d15] bg-[#148f82]"
                />
                <span className="sr-only"> Match ready</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('trophies')}
            aria-pressed={subTab === 'trophies'}
            className={cn(
              'inline-flex min-h-11 min-w-0 items-center justify-center gap-1 rounded-xs border-2 px-1.5 py-1.5 font-game text-xs font-bold whitespace-nowrap transition-colors sm:gap-1.5 sm:px-3 sm:text-sm',
              subTab === 'trophies'
                ? 'border-[#2a1d15] bg-[#ffbe2e] text-[#2a1d15] shadow-[inset_0_2px_0_#ffe499,inset_0_-2px_0_#c9830c]'
                : 'border-transparent text-[#3f2d1f] hover:bg-[#fffdf5]/75',
            )}
          >
            <PixelIcon name="trophy" size={14} className="shrink-0" />
            <span>{t('trophies')}</span>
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

      <NewGamePlus state={state} />

      {/* SUB-TAB 1: Seasonal Leagues & Registration */}
      {subTab === 'leagues' && (
        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
          {TOURNAMENTS.map((def) => {
            const registeredInstanceId = state.tournaments.registrations[def.id];
            const currentInstance =
              (registeredInstanceId
                ? state.tournaments.instances[registeredInstanceId]
                : undefined) ??
              instancesList.find(
                (i) => i.defId === def.id && i.year === state.clock.date.year && i.status === 'completed',
              ) ??
              instancesList.find(
                (i) => i.defId === def.id && i.year === state.clock.date.year,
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
                  KAIRO_CARD,
                  'flex flex-col justify-between space-y-3.5 p-3.5 sm:p-4',
                  playerNextMatch && 'ring-2 ring-[#ffbe2e] bg-[#fff9e2]',
                  !playerNextMatch && isRegistered && 'ring-2 ring-[#148f82]',
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={cn(
                          'rounded-xs border px-2 py-0.5 font-game text-[11px] font-bold uppercase',
                          TIER_STYLES[def.tier],
                        )}
                      >
                        {def.tier}
                      </span>
                      <span className="rounded-xs border border-[#2a1d15] bg-[#f6efd9] px-2 py-0.5 font-game text-[11px] font-bold tabular-nums text-[#2a1d15]">
                        {def.format} • {def.bracketSize} MCs
                      </span>
                      {currentInstance && (
                        <span className="rounded-xs border border-[#2a1d15] bg-[#12645a] px-2 py-0.5 font-game text-[11px] font-bold capitalize text-[#fffdf5]">
                          {currentInstance.status.replace(/_/g, ' ')} (Y{currentInstance.year})
                        </span>
                      )}
                    </div>

                    <h3 className="font-[family-name:var(--font-pixel)] text-base font-bold text-[#2a1d15]">
                      {def.name}
                    </h3>
                    <p className="text-xs leading-relaxed text-[#5a452e]">
                      {def.description}
                    </p>
                  </div>

                  <div className="shrink-0 rounded border-2 border-[#2a1d15] bg-[#f6efd9] p-1.5 shadow-[inset_0_2px_0_rgba(255,255,255,0.65)]">
                    <TrophySprite
                      sprite={def.trophy.sprite}
                      scale={2}
                      locked={!isEligible}
                    />
                  </div>
                </div>

                {/* Prize Pool & Gates */}
                <div className="grid grid-cols-2 gap-1.5 text-xs tabular-nums sm:grid-cols-4">
                  <div className="rounded-xs border border-[#2a1d15] bg-[#f6efd9] px-2.5 py-1.5">
                    <div className="text-[11px] text-[#5a452e]">Champion</div>
                    <div className="font-game font-bold text-[#85450b]">
                      {formatPeso(def.prizes.champion)}
                    </div>
                  </div>
                  <div className="rounded-xs border border-[#2a1d15] bg-[#f6efd9] px-2.5 py-1.5">
                    <div className="text-[11px] text-[#5a452e]">Entry Fee</div>
                    <div
                      className={cn(
                        'font-game font-bold',
                        state.finances.cash >= def.entryFee
                          ? 'text-[#2a1d15]'
                          : 'text-[#992323]',
                      )}
                    >
                      {formatPeso(def.entryFee)}
                    </div>
                  </div>
                  <div className="rounded-xs border border-[#2a1d15] bg-[#f6efd9] px-2.5 py-1.5">
                    <div className="text-[11px] text-[#5a452e]">Opens</div>
                    <div className="font-game font-bold text-[#2a1d15]">
                      {formatSchedule(def.opensOn.month, def.opensOn.week)}
                    </div>
                  </div>
                  <div className="rounded-xs border border-[#2a1d15] bg-[#f6efd9] px-2.5 py-1.5">
                    <div className="text-[11px] text-[#5a452e]">Gates</div>
                    <div
                      className={cn(
                        'font-game font-bold',
                        fameMet ? 'text-[#0e5a50]' : 'text-[#85400c]',
                      )}
                    >
                      {def.minLabelFame}F / {def.minClout}C
                    </div>
                  </div>
                </div>

                {/* Actions Footer */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-[#d4bc8c] pt-2.5">
                  <div className="text-[11px] italic text-[#5a452e]">
                    “{def.tagline}”
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {currentInstance && currentInstance.matches.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedInstanceId(currentInstance.id);
                          setSubTab('bracket');
                        }}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded border-2 border-[#2a1d15] bg-[#f6efd9] px-3 py-1.5 font-game text-xs font-bold text-[#2a1d15] shadow-[0_2px_0_#2a1d15] hover:bg-[#ffbe2e] active:translate-y-[1px]"
                      >
                        <PixelIcon name="battle" size={13} />
                        View Bracket
                      </button>
                    )}

                    {playerNextMatch && currentInstance ? (
                      <button
                        type="button"
                        onClick={() =>
                          handlePlayTournamentMatch(currentInstance.id)
                        }
                        className="inline-flex min-h-11 items-center gap-1.5 rounded border-2 border-[#2a1d15] bg-[#ffbe2e] px-3.5 py-1.5 font-game text-xs font-bold text-[#2a1d15] shadow-[inset_0_2px_0_#ffe499,inset_0_-2px_0_#c9830c,0_2px_0_#2a1d15] hover:bg-[#ffc94d] active:translate-y-[1px]"
                      >
                        <PixelIcon name="battle" size={14} />
                        Battle Now!
                      </button>
                    ) : canWithdraw && currentInstance ? (
                      <button
                        type="button"
                        onClick={() => handleWithdraw(currentInstance.id)}
                        className="min-h-11 rounded border-2 border-[#2a1d15] bg-[#fde9e9] px-3 py-1.5 font-game text-xs font-bold text-[#992323] shadow-[0_2px_0_#2a1d15] hover:bg-[#fbd5d5]"
                      >
                        Withdraw
                      </button>
                    ) : currentInstance?.status === 'completed' ? (
                      <span className="text-xs font-medium text-[#5a452e]">
                        Next edition in Year {state.clock.date.year + 1}
                      </span>
                    ) : !fameMet ? (
                      <span className="inline-flex items-center gap-1.5 rounded border border-[#715235] bg-[#e9dfca] px-3 py-1.5 text-xs font-semibold text-[#5a452e]">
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
                        className="inline-flex min-h-11 items-center gap-1.5 rounded border-2 border-[#2a1d15] bg-[#ffbe2e] px-3.5 py-1.5 font-game text-xs font-bold text-[#2a1d15] shadow-[inset_0_2px_0_#ffe499,inset_0_-2px_0_#c9830c,0_2px_0_#2a1d15] hover:bg-[#ffc94d] active:translate-y-[1px] disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <PixelIcon name="crew" size={14} />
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
        <div className="space-y-3.5">
          {instancesList.length === 0 ? (
            <div className={cn(KAIRO_CARD, 'space-y-3 p-8 text-center')}>
              <div className="mx-auto inline-flex size-12 items-center justify-center rounded border-2 border-[#2a1d15] bg-[#f6efd9]">
                <PixelIcon name="battle" size={24} />
              </div>
              <ListFeedback kind="empty">{t('noBrackets')}</ListFeedback>
              <button
                type="button"
                onClick={() => setSubTab('leagues')}
                className="min-h-11 rounded border-2 border-[#2a1d15] bg-[#ffbe2e] px-4 py-2 font-game text-xs font-bold text-[#2a1d15] shadow-[inset_0_2px_0_#ffe499,0_2px_0_#2a1d15] hover:bg-[#ffc94d]"
              >
                {t('browseLeagues')}
              </button>
            </div>
          ) : (
            activeInstance &&
            activeDef && (
              <>
                {/* Bracket Selector & Action Bar */}
                <div className={cn(KAIRO_CARD, 'flex flex-wrap items-center justify-between gap-2.5 p-3')}>
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <label
                      htmlFor="bracket-select"
                      className="font-game text-xs font-bold text-[#5a452e]"
                    >
                      Tournament:
                    </label>
                    <select
                      id="bracket-select"
                      value={activeInstance.id}
                      onChange={(e) => setSelectedInstanceId(e.target.value)}
                      className="min-h-11 max-w-full rounded border-2 border-[#2a1d15] bg-[#f6efd9] px-2.5 py-1.5 font-game text-xs font-bold text-[#2a1d15] focus-visible:outline-2"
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

                    <span className="inline-flex items-center gap-1 rounded border border-[#2a1d15] bg-[#f6efd9] px-2 py-1 text-xs font-bold tabular-nums text-[#85450b]">
                      <PixelIcon name="cash" size={13} />
                      Champion Prize: {formatPeso(activeDef.prizes.champion)}
                    </span>
                  </div>

                  {activeNextMatch && (
                    <button
                      type="button"
                      onClick={() =>
                        handlePlayTournamentMatch(activeInstance.id)
                      }
                      className="inline-flex min-h-11 items-center gap-1.5 rounded border-2 border-[#2a1d15] bg-[#ffbe2e] px-4 py-2 font-game text-xs font-bold text-[#2a1d15] shadow-[inset_0_2px_0_#ffe499,inset_0_-2px_0_#c9830c,0_2px_0_#2a1d15] hover:bg-[#ffc94d] active:translate-y-[1px]"
                    >
                      <PixelIcon name="battle" size={14} />
                      Battle Now ({BRACKET_ROUND_LABELS[activeNextMatch.round]})
                    </button>
                  )}
                </div>

                <ListBoundary error={t('brokenBracket')}>
                  <BracketTree
                    instance={activeInstance}
                    tournamentDef={activeDef}
                    mcs={state.mcs}
                    nextPlayerMatchId={activeNextMatch?.id}
                    onPlayMatch={handlePlayTournamentMatch}
                    onInspectResult={handleInspectMatchResult}
                  />
                </ListBoundary>
              </>
            )
          )}
          {instancesList.length > 0 && (!activeInstance || !activeDef) && (
            <ListFeedback kind="error">{t('brokenBracket')}</ListFeedback>
          )}
        </div>
      )}

      {/* SUB-TAB 3: Trophy Room & Hall of Fame */}
      {subTab === 'trophies' && (
        <div className="space-y-4">
          {/* Trophy Shelf */}
          <section
            aria-label="Trophy Shelf"
            className={cn(KAIRO_CARD, 'space-y-3.5 p-3.5 sm:p-5')}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <PixelIcon name="trophy" size={18} />
                <h3 className="font-[family-name:var(--font-pixel)] text-base font-bold text-[#85450b]">
                  TROPHY SHELF
                </h3>
              </div>
              <span className="rounded border border-[#2a1d15] bg-[#f6efd9] px-2 py-0.5 text-xs font-bold tabular-nums text-[#5a452e]">
                {state.tournaments.trophies.length} total earned
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {TOURNAMENTS.map((def) => {
                const earnedList = state.tournaments.trophies.filter(
                  (tr) => tr.tournamentDefId === def.id,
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
                      'flex flex-col items-center space-y-2 rounded border-2 border-[#2a1d15] p-3.5 text-center shadow-[inset_0_2px_0_rgba(255,255,255,0.7),0_2px_0_#2a1d15]',
                      unlocked
                        ? 'bg-[#fff7d6] ring-2 ring-[#ffbe2e]'
                        : 'bg-[#f6efd9]',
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
                          'font-game text-sm font-bold',
                          unlocked ? 'text-[#85450b]' : 'text-[#5a452e]',
                        )}
                      >
                        {def.trophy.name}
                      </div>
                      <p className="text-[11px] leading-snug text-[#5a452e]">
                        {unlocked
                          ? def.trophy.description
                          : `Win ${def.name} to unlock.`}
                      </p>
                    </div>

                    {unlocked && latestWin && (
                      <div className="w-full border-t border-[#d4bc8c] pt-2 text-[11px] tabular-nums">
                        <div className="font-bold text-[#0e5a50]">
                          {champNames}
                        </div>
                        <div className="text-[#5a452e]">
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
            className={cn(KAIRO_CARD, 'space-y-3 p-3.5 sm:p-5')}
          >
            <div className="flex items-center gap-2">
              <PixelIcon name="star" size={16} />
              <h3 className="font-[family-name:var(--font-pixel)] text-base font-bold text-[#2a1d15]">
                HALL OF FAME
              </h3>
            </div>

            {completedInstances.length === 0 ? (
              <div className="rounded border-2 border-[#2a1d15] bg-[#f6efd9] p-5 text-center text-sm text-[#5a452e]">
                No completed tournaments recorded yet. Crown your first champion to enter the Hall of Fame.
              </div>
            ) : (
              <div className="divide-y divide-[#d4bc8c] overflow-hidden rounded border-2 border-[#2a1d15]">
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
                      className="flex flex-wrap items-center justify-between gap-3 bg-[#fffdf5] px-3.5 py-3"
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
                          <div className="font-game text-sm font-bold text-[#2a1d15]">
                            {def?.name ?? inst.defId}{' '}
                            <span className="font-normal tabular-nums text-[#5a452e]">
                              (Year {inst.year})
                            </span>
                          </div>
                          <div className="text-xs text-[#5a452e]">
                            Champion:{' '}
                            <strong
                              className={
                                champ?.isPlayer ? 'text-[#0e5a50]' : 'text-[#85450b]'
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
                        className="min-h-11 rounded border-2 border-[#2a1d15] bg-[#f6efd9] px-3 py-1.5 font-game text-xs font-bold text-[#2a1d15] shadow-[0_2px_0_#2a1d15] hover:bg-[#ffbe2e]"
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
        <Modal
          open
          title={`Enter ${registerModalDef.name}`}
          description={`Pick ${registerModalDef.format === '2v2' ? 'two MCs' : 'one MC'}. Required average clout ${registerModalDef.minClout} · Entry ${formatPeso(registerModalDef.entryFee)}`}
          size="lg"
          onClose={closeRegistration}
          footer={
            <>
              <Button variant="outline" onClick={closeRegistration}>Cancel</Button>
              <Button
                disabled={
                  pickedMcIds.length !== (registerModalDef.format === '2v2' ? 2 : 1) ||
                  state.finances.cash < registerModalDef.entryFee
                }
                onClick={handleConfirmRegister}
              >
                Confirm Entry
              </Button>
            </>
          }
        >
          <div className="space-y-3">
            {errorMsg && (
              <p role="alert" className="rounded border-2 border-[#2a1d15] bg-[#fde9e9] p-3 text-sm font-semibold text-[#992323]">
                {errorMsg}
              </p>
            )}

            {rosterMcs.length === 0 ? (
              <div className="rounded border-2 border-[#2a1d15] bg-[#f6efd9] p-4 text-xs text-[#5a452e]">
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
                      aria-pressed={picked}
                      disabled={!healthy}
                      onClick={() =>
                        toggleRegisterMc(mc.id, registerModalDef.format)
                      }
                      className={cn(
                        'flex items-center gap-3 rounded border-2 border-[#2a1d15] p-2.5 text-left transition-colors shadow-[0_2px_0_#2a1d15] disabled:cursor-not-allowed disabled:opacity-45',
                        picked
                          ? 'bg-[#e0f3ec] ring-2 ring-[#148f82]'
                          : 'bg-[#f6efd9] hover:bg-[#fff3d1]',
                      )}
                    >
                      <McSprite
                        appearance={mc.appearance}
                        anim={picked ? 'hype' : 'idle'}
                        scale={2}
                      />
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate font-game text-sm font-bold text-[#2a1d15]">
                            {mc.stageName}
                          </span>
                          {picked && <Check className="h-4 w-4 text-[#0e5a50]" />}
                        </div>
                        <div className="text-[11px] font-medium tabular-nums text-[#5a452e]">
                          OVR {getMcOverall(mc, state)} · Clout {getEffectiveHidden(mc, state).clout}
                        </div>
                        {!healthy && (
                          <div className="text-[11px] font-semibold text-[#85400c]">
                            Resting ({mc.restWeeks}w)
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </Modal>
      )}

      <ScorecardModal
        result={inspectResult}
        state={state}
        onClose={() => setInspectResult(null)}
      />
    </div>
  );
}
