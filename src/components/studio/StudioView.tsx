import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { audioEngine } from '@/audio';
import { Button, Modal, type ModalTone } from '@/components/ui';
import { PixelCloseIcon } from '@/components/ui/Modal';
import { ContextTip } from '@/components/ui/ContextTip';
import { STATION_DEFS, STUDIO_TIERS } from '@/data';
import { useGame } from '@/engine';
import { useText } from '@/i18n';
import { useTitleText } from '@/i18n/titleText';
import { PixelIcon, type PixelIconName } from '@/sprites/PixelIcon';
import type { GridPoint, StationType } from '@/types/game';
import { StationPanel } from './StationPanel';
import { StudioFloor } from './StudioFloor';
import { StudioCombosPanel, StudioStaffPanel, StudioUpgradesPanel } from './StudioMetaPanels';

type StudioDockTab = 'station' | 'upgrades' | 'staff' | 'combos';

const STUDIO_TOOLS: readonly {
  id: StudioDockTab;
  textKey: 'build' | 'expand' | 'staff' | 'combos';
  title: string;
  icon: PixelIconName;
  btnClass: string;
  tone: ModalTone;
}[] = [
  { id: 'station', textKey: 'build', title: 'Build stations', icon: 'build', btnClass: 'kairo-btn-primary', tone: 'gold' },
  { id: 'upgrades', textKey: 'expand', title: 'Expand your studio', icon: 'expand', btnClass: 'kairo-btn-emerald', tone: 'emerald' },
  { id: 'staff', textKey: 'staff', title: 'Studio staff', icon: 'staff', btnClass: 'kairo-btn-sky', tone: 'sky' },
  { id: 'combos', textKey: 'combos', title: 'Combo book', icon: 'combos', btnClass: 'kairo-btn-teal', tone: 'teal' },
];

const HEADER_TONE_CLASS: Record<ModalTone, string> = {
  teal: 'kairo-header-teal text-cream',
  gold: 'kairo-header-gold text-ink',
  sky: 'kairo-header-sky text-cream',
  emerald: 'kairo-header-emerald text-cream',
  crimson: 'kairo-header-crimson text-cream',
};

const STUDIO_DESKTOP = '(min-width: 1024px)';

function subscribeToStudioLayout(update: () => void) {
  const query = window.matchMedia?.(STUDIO_DESKTOP);
  query?.addEventListener('change', update);
  return () => query?.removeEventListener('change', update);
}

function getStudioLayout() {
  return window.matchMedia?.(STUDIO_DESKTOP).matches ?? false;
}

export function StudioView({
  onOpenBattles,
  onOpenTournaments: _onOpenTournaments,
}: {
  onOpenBattles: () => void;
  onOpenTournaments: () => void;
}) {
  void _onOpenTournaments;
  const t = useText();
  const tt = useTitleText();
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

  const closeDock = useCallback(() => {
    setDockOpen(false);
  }, []);

  const showFeedback = useCallback((ok: boolean, message: string) => {
    setFeedback({ ok, message });
    if (ok) {
      setPendingBuildType(null);
      setPendingBuildPos(null);
      setMovingStationId(null);
    }
  }, []);

  // Auto-clear transient status banner when floating over the studio floor.
  useEffect(() => {
    if (!feedback || dockOpen) return;
    const timer = window.setTimeout(() => setFeedback(null), 3200);
    return () => window.clearTimeout(timer);
  }, [feedback, dockOpen]);

  // Allow Escape to close the docked floating Kairosoft side window on desktop.
  useEffect(() => {
    if (!desktop || !dockOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (document.querySelector('dialog[open]')) return;
      event.stopPropagation();
      audioEngine.playSfx('click');
      setDockOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [desktop, dockOpen]);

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

  const handleClickEmptyTile = useCallback(
    (pos: GridPoint) => {
      audioEngine.playSfx('click');
      setFeedback(null);

      if (movingStationId) {
        const res = actions.moveStation(movingStationId, pos);
        showFeedback(res.ok, res.ok ? 'Station relocated.' : res.message);
        return;
      }

      if (pendingBuildType) {
        const res = actions.buildStation(pendingBuildType, pos);
        showFeedback(res.ok, res.ok ? `Built ${STATION_DEFS[pendingBuildType].name}!` : res.message);
        if (res.ok) setSelectedStationId(res.value);
        return;
      }

      // Clicking an empty tile directly opens the build catalog targeting that tile.
      setSelectedStationId(null);
      setPendingBuildPos(pos);
      setDockTab('station');
      setDockOpen(true);
    },
    [actions, movingStationId, pendingBuildType, showFeedback],
  );

  if (!state) return null;

  const tierDef = STUDIO_TIERS.find((item) => item.tier === state.studio.tier) ?? STUDIO_TIERS[0]!;
  const shortTierName = tierDef.name.replace(/\s+(Setup|Studio|Annex|Tower)$/i, '');
  const selectedStation = state.studio.stations.find((s) => s.id === selectedStationId) ?? null;
  const rehearsal = state.training.active[0];
  const trainingStation =
    state.studio.stations.find((station) => station.id === rehearsal?.stationId) ??
    state.studio.stations.find((station) => station.type === 'writing_desk') ??
    state.studio.stations[0];
  const hasTrained = Object.keys(state.training.lastDrillByMc).length > 0;
  const hasBattled = state.lifetime.battlesHosted > 0;
  const isPlacing = Boolean(pendingBuildType || movingStationId);

  const activeTool = STUDIO_TOOLS.find((tool) => tool.id === dockTab) ?? STUDIO_TOOLS[0]!;
  const inspectingStation = Boolean(selectedStation && dockTab === 'station');
  const panelTitle = inspectingStation ? t('stationControls') : activeTool.title;
  const panelTone: ModalTone = inspectingStation ? 'teal' : activeTool.tone;
  const panelIcon: PixelIconName = inspectingStation ? 'mic' : activeTool.icon;

  const feedbackMessage = feedback ? (
    <div
      role="status"
      className={`pointer-events-auto flex items-center justify-between gap-2 rounded-[6px] border-2 border-ink bg-card px-2.5 py-1.5 text-xs font-semibold shadow-[0_2px_0_var(--ink)] ${
        feedback.ok ? 'text-teal' : 'text-crimson'
      }`}
    >
      <span className="flex min-w-0 items-center gap-1.5">
        {feedback.ok ? <CheckCircle2 className="size-4 shrink-0" /> : <AlertCircle className="size-4 shrink-0" />}
        <span className="truncate">{feedback.message}</span>
      </span>
      <button
        type="button"
        onClick={() => setFeedback(null)}
        className="shrink-0 cursor-pointer px-1.5 text-xs underline"
      >
        {t('dismiss')}
      </button>
    </div>
  ) : null;

  const dockContent = (
    <div className="min-w-0 space-y-3">
      {feedbackMessage}
      {dockTab === 'station' && (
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
    <div className="relative isolate h-full w-full overflow-hidden">
      <h1 className="sr-only">{t('studioFloor')}</h1>

      {/* Full-bleed interactive 2:1 isometric Kairosoft studio */}
      <StudioFloor
        studio={state.studio}
        mcs={state.mcs}
        rosterOrder={state.rosterOrder}
        activeTraining={state.training.active}
        videos={state.videos}
        trophyCount={Math.min(3, state.tournaments.trophies.length)}
        tick={rehearsal ? state.clock.totalTicks : 0}
        walkersPaused={state.clock.paused || state.settings.reducedMotion}
        selectedStationId={dockOpen ? selectedStationId : null}
        pendingBuildType={pendingBuildType}
        movingStationId={movingStationId}
        onSelectStation={handleSelectStation}
        onClickEmptyTile={handleClickEmptyTile}
        onCancelPlacement={cancelPlacement}
      />

      {/* Top-left unobtrusive Kairosoft room pill + tiny first-drill badge */}
      <div
        className={`pointer-events-none absolute left-2.5 top-2.5 z-10 flex max-w-[calc(100%-1.25rem)] flex-col items-start gap-1.5 sm:left-3 sm:top-3 ${
          isPlacing ? 'hidden sm:flex' : ''
        }`}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="kairo-pill inline-flex h-8 items-center gap-1.5 rounded-[6px] border-2 border-ink bg-card px-2.5 font-game text-xs font-bold leading-none text-ink shadow-[inset_0_2px_0_rgba(255,255,255,0.85),0_2px_0_var(--ink)] tabular-nums">
            <PixelIcon name="studio" size={14} />
            <span className="whitespace-nowrap">{shortTierName}</span>
            <span aria-hidden="true" className="text-muted-foreground">·</span>
            <span className="whitespace-nowrap text-teal">
              {state.studio.stations.length}/{tierDef.maxStations}
            </span>
          </div>

          {rehearsal ? (
            <div
              className={`inline-flex h-8 items-center gap-1 rounded-[6px] border-2 border-ink px-2 font-game text-xs font-bold leading-none shadow-[inset_0_2px_0_rgba(255,255,255,0.45),0_2px_0_var(--ink)] tabular-nums ${
                state.clock.paused ? 'bg-primary text-ink' : 'bg-teal text-cream'
              }`}
            >
              <PixelIcon name={state.clock.paused ? 'play' : 'flame'} size={13} />
              <span className="whitespace-nowrap">
                {state.clock.paused ? 'Hit 1x' : `${state.training.active.length} active`}
              </span>
            </div>
          ) : !hasTrained && trainingStation && state.settings.showTutorialTips ? (
            <span className="inline-flex h-7 animate-bounce items-center gap-1 rounded-[6px] border-2 border-ink bg-primary px-2 font-pixel text-[10px] font-bold leading-none text-ink shadow-[inset_0_2px_0_rgba(255,255,255,0.65),0_2px_0_var(--ink)] motion-reduce:animate-none">
              TAP DESK!
            </span>
          ) : hasTrained && !hasBattled && state.settings.showTutorialTips ? (
            <button
              type="button"
              onClick={() => {
                audioEngine.playSfx('click');
                onOpenBattles();
              }}
              className="game-key kairo-btn-crimson pointer-events-auto inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-[6px] border-2 border-ink px-2.5 py-1 font-game text-xs font-bold leading-none text-cream"
            >
              <PixelIcon name="battle" size={14} />
              <span className="whitespace-nowrap">{t('bookShowcase')}</span>
            </button>
          ) : null}
        </div>

        {!dockOpen && feedbackMessage}
      </div>

      {/* Floating Kairosoft Tool Strip: bottom-left on mobile, left-edge vertical on desktop */}
      <div
        role="group"
        aria-label="Studio tools"
        className="pointer-events-auto absolute bottom-2.5 left-2.5 z-10 flex items-center gap-1.5 lg:bottom-auto lg:left-3 lg:top-14 lg:flex-col lg:gap-2"
      >
        {STUDIO_TOOLS.map(({ id, textKey, title, icon, btnClass }) => {
          const isOpen = dockOpen && dockTab === id && (id !== 'station' || !selectedStation);
          return (
            <button
              key={id}
              type="button"
              title={title}
              aria-pressed={desktop ? isOpen : undefined}
              onClick={() => {
                audioEngine.playSfx('click');
                cancelPlacement();
                if (desktop && isOpen) {
                  setDockOpen(false);
                  return;
                }
                if (id === 'station') setSelectedStationId(null);
                setDockTab(id);
                setDockOpen(true);
              }}
              className={`game-key ${btnClass} inline-flex min-h-[44px] min-w-[56px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-[7px] border-2 px-2 py-1 font-game text-[11px] font-bold leading-none lg:min-h-[54px] lg:w-[76px] lg:gap-1 lg:px-2 lg:py-1.5 lg:text-xs ${
                isOpen ? 'ring-2 ring-cream ring-offset-1 ring-offset-ink' : ''
              }`}
            >
              <PixelIcon name={icon} size={18} />
              <span className="whitespace-nowrap">{t(textKey)}</span>
            </button>
          );
        })}
      </div>

      {/* Contextual Floating Kairosoft Cream Window: docked side panel on desktop, bottom sheet Modal on mobile */}
      {desktop ? (
        dockOpen ? (
          <aside
            aria-label={panelTitle}
            className="kairo-sheet pointer-events-auto absolute bottom-3 right-3 top-3 z-20 flex w-[400px] max-w-[calc(100%-7rem)] flex-col overflow-hidden"
          >
            <div
              className={`kairo-header ${HEADER_TONE_CLASS[panelTone]} flex shrink-0 items-center justify-between gap-2 px-3 py-2`}
            >
              <div className="flex min-w-0 items-center gap-2">
                <PixelIcon name={panelIcon} size={18} />
                <span className="truncate font-game text-base font-bold leading-tight">{panelTitle}</span>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {inspectingStation && (
                  <Button
                    variant="outline"
                    size="xs"
                    className="h-8 min-h-8 px-2 text-xs"
                    onClick={() => {
                      audioEngine.playSfx('click');
                      setSelectedStationId(null);
                      setMovingStationId(null);
                    }}
                  >
                    {t('build')}
                  </Button>
                )}
                <button
                  type="button"
                  aria-label={tt('closeDialog')}
                  title={tt('closeDialog')}
                  onClick={() => {
                    audioEngine.playSfx('click');
                    closeDock();
                  }}
                  className="game-key kairo-btn-outline inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-[6px] border-2 border-ink font-pixel text-base font-bold leading-none text-ink"
                >
                  <PixelCloseIcon />
                </button>
              </div>
            </div>
            <div className="kairo-sheet-body min-h-0 flex-1 overflow-y-auto p-3">{dockContent}</div>
          </aside>
        ) : null
      ) : (
        <Modal
          open={dockOpen}
          onClose={closeDock}
          title={panelTitle}
          tone={panelTone}
          size="lg"
        >
          {dockContent}
        </Modal>
      )}
    </div>
  );
}
