import { useState } from 'react';
import { Building2, Wrench, Users, BookOpen, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useGame } from '@/engine';
import { audioEngine } from '@/audio';
import { STATION_DEFS } from '@/data';
import type { GridPoint, StationType } from '@/types/game';
import { Button } from '@/components/ui';
import { StudioFloor } from './StudioFloor';
import { StationPanel } from './StationPanel';
import { StudioUpgradesPanel, StudioStaffPanel, StudioCombosPanel } from './StudioMetaPanels';

type StudioDockTab = 'station' | 'upgrades' | 'staff' | 'combos';

export function StudioView() {
  const state = useGame((s) => s.state);
  const actions = useGame((s) => s.actions);

  const [dockTab, setDockTab] = useState<StudioDockTab>('station');
  const [selectedStationId, setSelectedStationId] = useState<string | null>(null);
  const [pendingBuildType, setPendingBuildType] = useState<StationType | null>(null);
  const [pendingBuildPos, setPendingBuildPos] = useState<GridPoint | null>(null);
  const [movingStationId, setMovingStationId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  if (!state) return null;

  const selectedStation =
    state.studio.stations.find((s) => s.id === selectedStationId) ?? null;

  const showFeedback = (ok: boolean, message: string) => {
    setFeedback({ ok, message });
    if (ok) {
      setPendingBuildType(null);
      setPendingBuildPos(null);
      setMovingStationId(null);
    }
  };

  const handleSelectStation = (stationId: string) => {
    audioEngine.playSfx('click');
    setSelectedStationId(stationId);
    setPendingBuildType(null);
    setPendingBuildPos(null);
    setMovingStationId(null);
    setDockTab('station');
    setFeedback(null);
  };

  const handleClickEmptyTile = (pos: GridPoint) => {
    audioEngine.playSfx('click');
    setFeedback(null);

    if (movingStationId) {
      const res = actions.moveStation(movingStationId, pos);
      showFeedback(res.ok, res.ok ? 'Station relocated.' : res.message);
      return;
    }

    if (pendingBuildType) {
      const res = actions.buildStation(pendingBuildType, pos);
      showFeedback(
        res.ok,
        res.ok ? `Built ${STATION_DEFS[pendingBuildType].name}!` : res.message,
      );
      if (res.ok) setSelectedStationId(res.value);
      return;
    }

    // Clicked an empty tile directly -> switch to build catalog at that tile
    setSelectedStationId(null);
    setPendingBuildPos(pos);
    setDockTab('station');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-[family-name:var(--font-pixel)] text-lg sm:text-xl text-gold tracking-wide">
            Studio Floor
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Place training stations, drill MCs for stat bursts &amp; combos, and expand your label HQ.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              {
                id: 'station',
                label: selectedStation ? 'Station & Drills' : 'Build Station',
                icon: Wrench,
              },
              { id: 'upgrades', label: `HQ Tier ${state.studio.tier}`, icon: Building2 },
              { id: 'staff', label: `Staff (${state.studio.staff.length})`, icon: Users },
              {
                id: 'combos',
                label: `Combos (${state.training.discoveredCombos.length})`,
                icon: BookOpen,
              },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <Button
              key={id}
              variant={dockTab === id ? 'primary' : 'outline'}
              size="xs"
              onClick={() => {
                audioEngine.playSfx('click');
                if (id === 'station' && dockTab === 'station' && selectedStation) {
                  setSelectedStationId(null);
                  setPendingBuildPos(null);
                }
                setDockTab(id);
              }}
            >
              <Icon />
              {label}
            </Button>
          ))}
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-xs ${
            feedback.ok
              ? 'border-teal/60 bg-teal/10 text-teal'
              : 'border-crimson/60 bg-crimson/10 text-crimson'
          }`}
        >
          <span className="flex items-center gap-2">
            {feedback.ok ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertCircle className="h-4 w-4 shrink-0" />}
            {feedback.message}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-12 lg:items-start">
        <div className="min-w-0 lg:col-span-7">
          <StudioFloor
            state={state}
            selectedStationId={selectedStationId}
            pendingBuildType={pendingBuildType}
            movingStationId={movingStationId}
            onSelectStation={handleSelectStation}
            onClickEmptyTile={handleClickEmptyTile}
          />
        </div>

        <div className="min-w-0 lg:col-span-5 space-y-3">
          {dockTab === 'station' && (
            <>
              {selectedStation && (
                <div className="flex justify-end">
                  <Button
                    variant="ghost"
                    size="xs"
                    onClick={() => {
                      setSelectedStationId(null);
                      setMovingStationId(null);
                    }}
                  >
                    Back to Build Catalog
                  </Button>
                </div>
              )}
              <StationPanel
                state={state}
                selectedStation={selectedStation}
                pendingBuildType={pendingBuildType}
                pendingBuildPos={pendingBuildPos}
                movingStationId={movingStationId}
                onStartBuild={(type) => {
                  setSelectedStationId(null);
                  setPendingBuildPos(null);
                  setMovingStationId(null);
                  setPendingBuildType(type);
                }}
                onCancelPlacement={() => {
                  setPendingBuildType(null);
                  setPendingBuildPos(null);
                  setMovingStationId(null);
                }}
                onStartMove={(id) => {
                  setPendingBuildType(null);
                  setPendingBuildPos(null);
                  setMovingStationId(id);
                }}
                onActionFeedback={showFeedback}
              />
            </>
          )}

          {dockTab === 'upgrades' && (
            <StudioUpgradesPanel state={state} onActionFeedback={showFeedback} />
          )}

          {dockTab === 'staff' && (
            <StudioStaffPanel state={state} onActionFeedback={showFeedback} />
          )}

          {dockTab === 'combos' && <StudioCombosPanel state={state} />}
        </div>
      </div>
    </div>
  );
}
