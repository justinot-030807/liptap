import { useCallback, useState, useSyncExternalStore } from 'react';
import { Building2, Wrench, Users, BookOpen, AlertCircle, CheckCircle2, Disc3, Mic, Play, Trophy } from 'lucide-react';
import { useGame } from '@/engine';
import { audioEngine } from '@/audio';
import { STATION_DEFS } from '@/data';
import type { GridPoint, StationType } from '@/types/game';
import { Button, Modal } from '@/components/ui';
import { StudioFloor } from './StudioFloor';
import { StationPanel } from './StationPanel';
import { StudioUpgradesPanel, StudioStaffPanel, StudioCombosPanel } from './StudioMetaPanels';
import { useText } from '@/i18n';
import { ContextTip } from '@/components/ui/ContextTip';

type StudioDockTab = 'station' | 'upgrades' | 'staff' | 'combos';

const STUDIO_TOOLS = [
  { id: 'station', label: 'Build', title: 'Build stations', icon: Wrench },
  { id: 'upgrades', label: 'Expand', title: 'Expand your studio', icon: Building2 },
  { id: 'staff', label: 'Staff', title: 'Studio staff', icon: Users },
  { id: 'combos', label: 'Combos', title: 'Combo book', icon: BookOpen },
] as const;

const STUDIO_DESKTOP = '(min-width: 1024px)';

function subscribeToStudioLayout(update: () => void) {
  const query = window.matchMedia?.(STUDIO_DESKTOP);
  query?.addEventListener('change', update);
  return () => query?.removeEventListener('change', update);
}

function getStudioLayout() {
  return window.matchMedia?.(STUDIO_DESKTOP).matches ?? false;
}

export function StudioView({ onOpenBattles, onOpenTournaments }: {
  onOpenBattles: () => void;
  onOpenTournaments: () => void;
}) {
  const t = useText();
  const state = useGame((s) => s.state);
  const actions = useGame((s) => s.actions);

  const [dockTab, setDockTab] = useState<StudioDockTab>('station');
  const [selectedStationId, setSelectedStationId] = useState<string | null>(null);
  const [pendingBuildType, setPendingBuildType] = useState<StationType | null>(null);
  const [pendingBuildPos, setPendingBuildPos] = useState<GridPoint | null>(null);
  const [movingStationId, setMovingStationId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [dockOpen, setDockOpen] = useState(false);
  const desktop = useSyncExternalStore(subscribeToStudioLayout, getStudioLayout, () => false);

  const showFeedback = useCallback((ok: boolean, message: string) => {
    setFeedback({ ok, message });
    if (ok) {
      setPendingBuildType(null);
      setPendingBuildPos(null);
      setMovingStationId(null);
    }
  }, []);

  const handleSelectStation = useCallback((stationId: string) => {
    audioEngine.playSfx('click');
    setSelectedStationId(stationId);
    setPendingBuildType(null);
    setPendingBuildPos(null);
    setMovingStationId(null);
    setDockTab('station');
    setFeedback(null);
    setDockOpen(true);
  }, []);

  const cancelPlacement = useCallback(() => {
    setPendingBuildType(null);
    setPendingBuildPos(null);
    setMovingStationId(null);
  }, []);

  const handleClickEmptyTile = useCallback((pos: GridPoint) => {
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
    setDockOpen(true);
  }, [actions, movingStationId, pendingBuildType, showFeedback]);

  if (!state) return null;

  const selectedStation = state.studio.stations.find((s) => s.id === selectedStationId) ?? null;
  const rehearsal = state.training.active[0];
  const trainingStation = state.studio.stations.find((station) => station.id === rehearsal?.stationId)
    ?? state.studio.stations.find((station) => station.type === 'writing_desk')
    ?? state.studio.stations[0];
  const hasTrained = Object.keys(state.training.lastDrillByMc).length > 0;
  const hasBattled = state.lifetime.battlesHosted > 0;

  const feedbackMessage = feedback ? (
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
        className="min-h-11 px-2 text-xs underline cursor-pointer"
      >
        {t('dismiss')}
      </button>
    </div>
  ) : null;

  const toolTitle = STUDIO_TOOLS.find(({ id }) => id === dockTab)?.title ?? 'Studio';
  const dock = (
    <div className="min-w-0 space-y-3">
      {dockTab === 'station' && (
        <>
          {selectedStation && desktop && (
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
              setDockOpen(false);
            }}
            onCancelPlacement={cancelPlacement}
            onStartMove={(id) => {
              setPendingBuildType(null);
              setPendingBuildPos(null);
              setMovingStationId(id);
              setDockOpen(false);
            }}
            onDrillStarted={() => setDockOpen(false)}
            onActionFeedback={showFeedback}
          />
        </>
      )}

      {dockTab === 'upgrades' && (
        <>
          <ContextTip topic={t('expand')}>{t('tipExpand')}</ContextTip>
          <StudioUpgradesPanel state={state} onActionFeedback={showFeedback} />
        </>
      )}

      {dockTab === 'staff' && (
        <>
          <ContextTip topic={t('staff')}>{t('tipStaff')}</ContextTip>
          <StudioStaffPanel state={state} onActionFeedback={showFeedback} />
        </>
      )}

      {dockTab === 'combos' && <StudioCombosPanel state={state} />}
    </div>
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-2">
        <h1 className="game-page-title">{t('studioFloor')}</h1>
        <ContextTip topic={t('studioFloor')}>{t('tipStudio')}</ContextTip>
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(20rem,1fr)] lg:items-start">
        <div className="min-w-0 space-y-3">
          {(!dockOpen || desktop) && feedbackMessage}
          <StudioFloor
            studio={state.studio}
            mcs={state.mcs}
            rosterOrder={state.rosterOrder}
            activeTraining={state.training.active}
            videos={state.videos}
            trophyCount={Math.min(3, state.tournaments.trophies.length)}
            tick={rehearsal ? state.clock.totalTicks : 0}
            walkersPaused={state.clock.paused || state.settings.reducedMotion}
            selectedStationId={selectedStationId}
            pendingBuildType={pendingBuildType}
            movingStationId={movingStationId}
            onSelectStation={handleSelectStation}
            onClickEmptyTile={handleClickEmptyTile}
            onCancelPlacement={cancelPlacement}
          />
          <div className="grid grid-cols-4 gap-1.5" aria-label="Studio tools" role="group">
            {STUDIO_TOOLS.map(({ id, title, icon: Icon }) => (
              <Button
                key={id}
                size="sm"
                variant={desktop && dockTab === id ? 'primary' : 'outline'}
                aria-pressed={desktop ? dockTab === id : undefined}
                title={title}
                className="min-w-0 flex-col gap-1 px-0.5 py-2 md:flex-row"
                onClick={() => {
                  audioEngine.playSfx('click');
                  cancelPlacement();
                  if (id === 'station') setSelectedStationId(null);
                  setDockTab(id);
                  setDockOpen(true);
                }}
              >
                <Icon />
                {t(id === 'station' ? 'build' : id === 'upgrades' ? 'expand' : id)}
              </Button>
            ))}
          </div>

          {(rehearsal || (state.settings.showTutorialTips && (!hasTrained || !hasBattled))) && (
            <section aria-label="Career objectives" className="session-board grid overflow-hidden rounded-md border border-border bg-card sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <div className="flex min-w-0 items-center gap-3 p-3 sm:p-4">
                <Disc3 aria-hidden="true" className="session-disc h-10 w-10 shrink-0 p-2 text-gold" />
                <div>
                  <h2 className="font-game text-lg font-bold leading-tight">
                    {t(rehearsal ? 'rehearsal' : !hasTrained ? 'firstRehearsal' : 'firstShowcase')}
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {rehearsal
                      ? state.clock.paused
                        ? t('pausedDrill')
                        : t('drillTime', { ticks: Math.max(1, rehearsal.endTick - state.clock.totalTicks) })
                      : !hasTrained
                        ? trainingStation
                          ? t('rehearsalHint')
                          : t('stationHint')
                        : t('firstBookingHint')}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 px-3 pb-3 sm:p-4">
                {rehearsal && state.clock.paused ? (
                  <Button size="sm" onClick={() => actions.setSpeed(1)}><Play />{t('runClock')}</Button>
                ) : (!hasTrained || rehearsal) && trainingStation ? (
                  <Button size="sm" onClick={() => handleSelectStation(trainingStation.id)}>
                    <Wrench />{rehearsal ? t('viewDrill') : t('openStation', { station: STATION_DEFS[trainingStation.type].name })}
                  </Button>
                ) : null}
                {!hasBattled && !rehearsal && (
                  <Button size="sm" variant={hasTrained || !trainingStation ? 'primary' : 'outline'} onClick={onOpenBattles}>
                    <Mic />{t('bookShowcase')}
                  </Button>
                )}
                {hasBattled && !hasTrained && !rehearsal && (
                  <Button size="sm" variant="outline" onClick={onOpenTournaments}><Trophy />Tournament calendar</Button>
                )}
              </div>
            </section>
          )}
        </div>
        {desktop ? dock : (
          <Modal
            open={dockOpen}
            onClose={() => setDockOpen(false)}
            title={selectedStation && dockTab === 'station' ? t('stationControls') : toolTitle}
            size="lg"
          >
            {feedbackMessage && <div className="mb-3">{feedbackMessage}</div>}
            {dock}
          </Modal>
        )}
      </div>
    </div>
  );
}
