import { useMemo, useState } from 'react';
import {
  ArrowUpCircle,
  Move,
  Trash2,
  Play,
  X,
  Lock,
  Sparkles,
  Plus,
  Zap,
  AlertCircle,
} from 'lucide-react';
import { getMcById, getStationUpgradeCost, useGame } from '@/engine';
import { audioEngine } from '@/audio';
import { COMBOS, DRILLS, DRILLS_BY_ID, STATION_DEFS, STATION_LIST, STUDIO_TIERS } from '@/data';
import { formatPeso } from '@/lib/utils';
import { McSprite, StationSprite } from '@/sprites';
import type { GameState, GridPoint, StationType, StudioStation } from '@/types/game';
import { Badge, Button, Card, CardContent, Progress } from '@/components/ui';
import { STAT_META, TACTIC_SHORT_LABELS } from '@/components/ui/gameLabels';
import { useText } from '@/i18n';
import { ContextTip } from '@/components/ui/ContextTip';
import { findFirstOpenSpot } from './studioGrid';

export interface StationPanelProps {
  state: GameState;
  selectedStation: StudioStation | null;
  pendingBuildType: StationType | null;
  pendingBuildPos: GridPoint | null;
  movingStationId: string | null;
  onStartBuild: (type: StationType) => void;
  onCancelPlacement: () => void;
  onStartMove: (stationId: string) => void;
  onDrillStarted: () => void;
  onActionFeedback: (ok: boolean, message: string) => void;
}

export function StationPanel({
  state,
  selectedStation,
  pendingBuildType,
  pendingBuildPos,
  movingStationId,
  onStartBuild,
  onCancelPlacement,
  onStartMove,
  onDrillStarted,
  onActionFeedback,
}: StationPanelProps) {
  const t = useText();
  const actions = useGame((s) => s.actions);
  const [selectedMcId, setSelectedMcId] = useState<string>(state.rosterOrder[0] ?? '');
  const [confirmSellId, setConfirmSellId] = useState<string | null>(null);

  const signedMcs = useMemo(
    () => state.rosterOrder.map((id) => getMcById(state, id)).filter((m): m is NonNullable<typeof m> => Boolean(m)),
    [state],
  );

  const activeMcId = signedMcs.some((m) => m.id === selectedMcId)
    ? selectedMcId
    : (signedMcs[0]?.id ?? '');

  const busyMcIds = useMemo(
    () => new Set(state.training.active.map((s) => s.mcId)),
    [state.training.active],
  );

  const activeSession = selectedStation
    ? state.training.active.find((s) => s.stationId === selectedStation.id)
    : undefined;

  const tierDef = STUDIO_TIERS.find((t) => t.tier === state.studio.tier) ?? STUDIO_TIERS[0]!;

  // Check if a drill forms an active combo window with the selected MC's previous drill
  const getComboReadyName = (mcId: string, drillId: string): string | null => {
    const last = state.training.lastDrillByMc[mcId];
    if (!last) return null;
    for (const combo of COMBOS) {
      const [a, b] = combo.drillIds;
      const matchesPair = (last.drillId === a && drillId === b) || (last.drillId === b && drillId === a);
      if (matchesPair && state.clock.totalTicks - last.finishedTick <= combo.windowTicks) {
        return state.training.discoveredCombos.includes(combo.id) ? combo.name : 'Combo Window Ready!';
      }
    }
    return null;
  };

  if (selectedStation) {
    const def = STATION_DEFS[selectedStation.type];
    const upgradeCost = getStationUpgradeCost(selectedStation);
    const isMaxLevel = selectedStation.level >= def.maxLevel || upgradeCost === null;
    const stationDrills = DRILLS.filter((d) => d.station === selectedStation.type);
    const sessionMc = activeSession ? getMcById(state, activeSession.mcId) : undefined;
    const sessionDrill = activeSession ? DRILLS_BY_ID[activeSession.drillId] : undefined;
    const selectedMc = activeMcId ? getMcById(state, activeMcId) : undefined;

    return (
      <Card>
        <CardContent className="p-4 space-y-4">
          {/* Station Header */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-[74px] w-[86px] shrink-0 items-center justify-center rounded-[6px] border-2 border-ink/25 bg-[#f6efd9]">
                <StationSprite
                  type={selectedStation.type}
                  level={selectedStation.level}
                  active={Boolean(activeSession)}
                  scale={2}
                />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-[family-name:var(--font-game)] text-base font-bold text-gold">
                    {def.name}
                  </h2>
                  <Badge variant="gold">
                    Lv.{selectedStation.level}/{def.maxLevel}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">{def.description}</p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-border/80 bg-secondary/40 px-3 py-2 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-muted-foreground">Focus:</span>
              {def.focus.map((f) => (
                <Badge key={f} variant="teal">
                  {STAT_META[f].short}
                </Badge>
              ))}
            </div>
            <span className="font-[family-name:var(--font-game)] text-teal tabular-nums">
              +{Math.round((selectedStation.level - 1) * def.gainBonusPerLevel * 100)}% drill bonus
            </span>
          </div>

          {/* Upgrade / Move / Sell Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="primary"
              size="xs"
              className="shrink-0 whitespace-nowrap"
              disabled={isMaxLevel || (upgradeCost !== null && state.finances.cash < upgradeCost)}
              onClick={() => {
                audioEngine.playSfx('click');
                const res = actions.upgradeStation(selectedStation.id);
                onActionFeedback(
                  res.ok,
                  res.ok ? `${def.name} upgraded!` : res.message,
                );
              }}
            >
              <ArrowUpCircle />
              {isMaxLevel ? 'Max Level' : `Upgrade (${formatPeso(upgradeCost ?? 0)})`}
            </Button>

            <Button
              variant={movingStationId === selectedStation.id ? 'teal' : 'outline'}
              size="xs"
              className="shrink-0 whitespace-nowrap"
              onClick={() => {
                audioEngine.playSfx('click');
                if (movingStationId === selectedStation.id) {
                  onCancelPlacement();
                } else {
                  onStartMove(selectedStation.id);
                }
              }}
            >
              <Move />
              {movingStationId === selectedStation.id ? 'Cancel Move' : 'Move'}
            </Button>

            {confirmSellId === selectedStation.id ? (
              <div className="flex items-center gap-1">
                <Button
                  variant="destructive"
                  size="xs"
                  onClick={() => {
                    audioEngine.playSfx('click');
                    const res = actions.sellStation(selectedStation.id);
                    setConfirmSellId(null);
                    onActionFeedback(res.ok, res.ok ? `${def.name} sold.` : res.message);
                  }}
                >
                  Confirm Sell
                </Button>
                <Button variant="ghost" size="xs" onClick={() => setConfirmSellId(null)}>
                  Cancel
                </Button>
              </div>
            ) : (
              <Button
                variant="ghost"
                size="xs"
                disabled={Boolean(activeSession)}
                onClick={() => setConfirmSellId(selectedStation.id)}
              >
                <Trash2 className="text-crimson" />
                Sell
              </Button>
            )}
          </div>

          {/* Active Session OR Training Dispatcher */}
          {activeSession && sessionMc && sessionDrill ? (
            <div className="rounded-md border border-teal/60 bg-secondary/50 p-3 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <McSprite
                    appearance={sessionMc.appearance}
                    anim="train"
                    station={selectedStation.type}
                    scale={2}
                  />
                  <div>
                    <div className="font-[family-name:var(--font-game)] text-sm font-bold text-foreground">
                      {sessionMc.stageName}
                    </div>
                    <div className="text-xs text-teal">{sessionDrill.name}</div>
                  </div>
                </div>
                <Button
                  variant="destructive"
                  size="xs"
                  onClick={() => {
                    audioEngine.playSfx('click');
                    const res = actions.cancelTraining(activeSession.id);
                    onActionFeedback(res.ok, res.ok ? 'Training cancelled.' : res.message);
                  }}
                >
                  <X />
                  Cancel
                </Button>
              </div>

              {(() => {
                const total = Math.max(1, activeSession.endTick - activeSession.startTick);
                const done = Math.max(0, state.clock.totalTicks - activeSession.startTick);
                const pct = Math.min(100, Math.round((done / total) * 100));
                const rem = Math.max(0, activeSession.endTick - state.clock.totalTicks);
                return (
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs text-muted-foreground tabular-nums">
                      <span>Progress</span>
                      <span>
                        {pct}% ({rem} ticks left)
                      </span>
                    </div>
                    <Progress value={pct} max={100} tone="teal" aria-label={t('drillProgress')} />
                  </div>
                );
              })()}
            </div>
          ) : (
            <div className="space-y-3 border-t border-border/70 pt-3">
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-muted-foreground">{t('selectMC')}</span>
                {signedMcs.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Sign an MC in Roster &amp; Gear first.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {signedMcs.map((mc) => {
                      const isBusy = busyMcIds.has(mc.id);
                      const isResting = mc.restWeeks > 0;
                      const active = mc.id === activeMcId;
                      return (
                        <button
                          key={mc.id}
                          type="button"
                          onClick={() => setSelectedMcId(mc.id)}
                          className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1.5 text-xs transition-colors cursor-pointer ${
                            active
                              ? 'border-gold bg-secondary text-foreground'
                              : 'border-border bg-background/60 text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          <span className="font-[family-name:var(--font-game)] font-semibold">
                            {mc.stageName}
                          </span>
                          <span className="tabular-nums text-[11px] text-teal">{mc.energy} EN</span>
                          {isBusy && <Badge variant="teal">Training</Badge>}
                          {!isBusy && isResting && <Badge variant="warning">Rest</Badge>}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-x-2">
                  <span className="text-xs font-medium text-muted-foreground">{t('drills')}</span>
                  <ContextTip topic={t('train')}>{t('tipTraining')}</ContextTip>
                </div>
                {stationDrills.map((drill) => {
                  const lockedByLevel = selectedStation.level < drill.minStationLevel;
                  const notEnoughCash = state.finances.cash < drill.cost;
                  const mcBusy = selectedMc ? busyMcIds.has(selectedMc.id) : true;
                  const mcResting = selectedMc ? selectedMc.restWeeks > 0 : false;
                  const lowEnergy = selectedMc ? selectedMc.energy < drill.energyCost : true;
                  const comboHint = selectedMc ? getComboReadyName(selectedMc.id, drill.id) : null;
                  const disabled =
                    !selectedMc || lockedByLevel || notEnoughCash || mcBusy || mcResting || lowEnergy;

                  return (
                    <div
                      key={drill.id}
                      className={`rounded-md border p-3 space-y-2 ${
                        comboHint
                          ? 'border-gold/70 bg-secondary/70'
                          : 'border-border bg-background/50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-[family-name:var(--font-game)] text-sm font-bold text-foreground">
                              {drill.name}
                            </span>
                            {comboHint && (
                              <Badge variant="gold">
                                <Sparkles className="h-3 w-3" />
                                {comboHint}
                              </Badge>
                            )}
                            {drill.unlocksTactic && (
                              <Badge variant="teal">
                                Unlocks {TACTIC_SHORT_LABELS[drill.unlocksTactic]}
                              </Badge>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-muted-foreground">{drill.description}</p>
                        </div>
                        <Button
                          variant="primary"
                          size="xs"
                          data-guide-target="train"
                          className="shrink-0 whitespace-nowrap"
                          disabled={disabled}
                          onClick={() => {
                            if (!selectedMc) return;
                            audioEngine.playSfx('click');
                            const res = actions.startTraining(selectedMc.id, drill.id, selectedStation.id);
                            if (res.ok) onDrillStarted();
                            else onActionFeedback(false, res.message);
                          }}
                        >
                          {lockedByLevel ? <Lock /> : <Play />}
                          {lockedByLevel ? `Lv.${drill.minStationLevel}` : t('train')}
                        </Button>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] tabular-nums">
                        <span className="text-gold font-semibold">{formatPeso(drill.cost)}</span>
                        <span className="inline-flex items-center gap-0.5 text-teal">
                          <Zap className="h-3 w-3" />
                          {drill.energyCost} EN
                        </span>
                        <span className="text-muted-foreground">{drill.durationTicks} ticks</span>
                        <span className="text-muted-foreground">
                          {Math.round(drill.greatChance * 100)}% GREAT
                        </span>
                        {Object.entries(drill.statGains).map(([k, v]) => (
                          <span key={k} className="text-success font-medium">
                            +{v} {STAT_META[k as keyof typeof STAT_META]?.short ?? k}
                          </span>
                        ))}
                      </div>

                      {selectedMc && (mcBusy || mcResting || lowEnergy || notEnoughCash) && !lockedByLevel && (
                        <div className="flex items-center gap-1 text-[11px] text-warning">
                          <AlertCircle className="h-3 w-3 shrink-0" />
                          <span>
                            {mcBusy
                              ? `${selectedMc.stageName} is already training elsewhere.`
                              : mcResting
                                ? `${selectedMc.stageName} is on forced rest.`
                                : notEnoughCash
                                  ? 'Not enough pesos.'
                                  : `Needs ${drill.energyCost} energy.`}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    );
  }

  // Build Station Catalog when no station is selected
  const atMaxStations = state.studio.stations.length >= tierDef.maxStations;

  return (
    <Card>
      <CardContent className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-[family-name:var(--font-game)] text-base font-bold text-gold">
              Build Studio Station
            </h2>
            <p className="text-xs text-muted-foreground">
              {pendingBuildPos
                ? `Selected tile (${pendingBuildPos.x + 1}, ${pendingBuildPos.y + 1}). Pick a station to place.`
                : `Slots used: ${state.studio.stations.length}/${tierDef.maxStations}`}
            </p>
          </div>
          {pendingBuildType && (
            <Button variant="ghost" size="xs" onClick={onCancelPlacement}>
              Cancel Placement
            </Button>
          )}
        </div>

        <div className="space-y-2.5">
          {STATION_LIST.map((def) => {
            const locked = state.studio.tier < def.unlockTier;
            const cantAfford = state.finances.cash < def.buildCost;
            const isPlacingThis = pendingBuildType === def.type;
            const autoSpot = findFirstOpenSpot(tierDef.gridSize, state.studio.stations, def.footprint);

            return (
              <div
                key={def.type}
                className={`rounded-md border p-2.5 space-y-2 ${
                  isPlacingThis ? 'border-teal bg-secondary/70' : 'border-border bg-background/50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <div className="flex h-[64px] w-[76px] shrink-0 items-center justify-center rounded-[6px] border-2 border-ink/25 bg-[#f6efd9]">
                      <StationSprite type={def.type} level={1} scale={2} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-[family-name:var(--font-game)] text-sm font-bold text-foreground">
                          {def.name}
                        </span>
                        <Badge variant="muted">
                          {def.footprint.w}×{def.footprint.h}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground leading-snug">{def.description}</p>
                    </div>
                  </div>

                  <div className="shrink-0 flex flex-col items-end gap-1">
                    {pendingBuildPos ? (
                      <Button
                        variant="primary"
                        size="xs"
                        className="shrink-0 whitespace-nowrap"
                        disabled={locked || cantAfford || atMaxStations}
                        onClick={() => {
                          audioEngine.playSfx('click');
                          const res = actions.buildStation(def.type, pendingBuildPos);
                          onActionFeedback(
                            res.ok,
                            res.ok ? `Built ${def.name}!` : res.message,
                          );
                        }}
                      >
                        {locked ? <Lock /> : <Plus />}
                        {locked ? `Tier ${def.unlockTier}` : 'Build Here'}
                      </Button>
                    ) : (
                      <Button
                        variant={isPlacingThis ? 'teal' : 'primary'}
                        size="xs"
                        className="shrink-0 whitespace-nowrap"
                        disabled={locked || cantAfford || atMaxStations || !autoSpot}
                        onClick={() => {
                          audioEngine.playSfx('click');
                          if (isPlacingThis) {
                            onCancelPlacement();
                          } else {
                            onStartBuild(def.type);
                          }
                        }}
                      >
                        {locked ? <Lock /> : <Plus />}
                        {locked
                          ? `Tier ${def.unlockTier}`
                          : isPlacingThis
                            ? 'Pick Tile...'
                            : 'Place'}
                      </Button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                  <span className="font-[family-name:var(--font-game)] font-semibold text-gold">
                    {formatPeso(def.buildCost)}
                  </span>
                  <div className="flex items-center gap-1">
                    {def.focus.map((f) => (
                      <Badge key={f} variant="outline">
                        {STAT_META[f].label}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
