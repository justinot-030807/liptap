import { lazy, useCallback, useEffect, useRef, useState } from 'react';
import { useGame } from '@/engine/store';
import { flushAutosave } from '@/engine/autosave';
import { audioEngine } from '@/audio';
import { GameHud, type HudTabId } from '@/components/hud/GameHud';
import { StudioView } from '@/components/studio/StudioView';
import { PixelLoader } from '@/components/ui/PixelLoader';
import { ListBoundary } from '@/components/ui/ListFeedback';
import { PixelCloseIcon } from '@/components/ui/Modal';
import { PixelIcon, type PixelIconName } from '@/sprites/PixelIcon';
import { ReducedMotion } from '@/lib/pageActivity';
import { useText } from '@/i18n';
import './game.css';

const RosterView = lazy(() => import('@/components/roster/RosterView').then(({ RosterView }) => ({ default: RosterView })));
const BattleHub = lazy(() => import('@/components/battle/BattleHub').then(({ BattleHub }) => ({ default: BattleHub })));
const TournamentView = lazy(() => import('@/components/tournament/TournamentView').then(({ TournamentView }) => ({ default: TournamentView })));
const CareerLogView = lazy(() => import('@/components/hud/CareerLogView').then(({ CareerLogView }) => ({ default: CareerLogView })));

type SheetTab = Exclude<HudTabId, 'studio'>;
type SheetTone = 'sky' | 'crimson' | 'gold' | 'teal';

const SHEET_META: Record<SheetTab, { icon: PixelIconName; tone: SheetTone; titleKey: 'rosterGear' | 'battles' | 'tournaments' | 'almanacCash' }> = {
  roster: { icon: 'crew', tone: 'sky', titleKey: 'rosterGear' },
  battle: { icon: 'battle', tone: 'crimson', titleKey: 'battles' },
  tournament: { icon: 'trophy', tone: 'gold', titleKey: 'tournaments' },
  log: { icon: 'log', tone: 'teal', titleKey: 'almanacCash' },
};

export default function GameSession({ initialTab }: { initialTab: HudTabId }) {
  const t = useText();
  const hasLiveBattle = useGame((store) => Boolean(store.state?.battles.live));
  const settings = useGame((store) => store.state?.settings);
  const [selectedTab, setSelectedTab] = useState(initialTab);
  const [dossierId, setDossierId] = useState<string | null>(null);
  const sheetBodyRef = useRef<HTMLDivElement>(null);

  const activeTab = hasLiveBattle ? 'battle' : selectedTab;
  const isOverlayOpen = !hasLiveBattle && activeTab !== 'studio';
  const sheetMeta = isOverlayOpen ? SHEET_META[activeTab] : null;
  const musicScreen = activeTab === 'battle' ? 'prebattle' : 'studio';

  useEffect(() => {
    audioEngine.applySettings(settings);
  }, [settings]);

  useEffect(() => {
    audioEngine.setScreen(musicScreen);
    return () => audioEngine.setScreen(null);
  }, [musicScreen]);

  useEffect(() => {
    if (hasLiveBattle) setSelectedTab('battle');
  }, [hasLiveBattle]);

  useEffect(() => {
    const saveWhenHidden = () => {
      if (document.hidden) flushAutosave();
    };
    window.addEventListener('pagehide', flushAutosave);
    document.addEventListener('visibilitychange', saveWhenHidden);
    return () => {
      window.removeEventListener('pagehide', flushAutosave);
      document.removeEventListener('visibilitychange', saveWhenHidden);
    };
  }, []);

  const openTab = useCallback((tab: HudTabId) => {
    if (hasLiveBattle || tab === activeTab) return;
    setDossierId(null);
    setSelectedTab(tab);
    if (sheetBodyRef.current) sheetBodyRef.current.scrollTop = 0;
  }, [hasLiveBattle, activeTab]);

  // Allow Escape to return from a floating Kairosoft sheet back to the live studio.
  useEffect(() => {
    if (!isOverlayOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (document.querySelector('dialog[open]')) return;
      audioEngine.playSfx('click');
      openTab('studio');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOverlayOpen, openTab]);

  return (
    <ReducedMotion.Provider value={Boolean(settings?.reducedMotion)}>
      <GameHud activeTab={activeTab} onTabChange={openTab}>
        {/* Persistent live isometric studio canvas whenever not in a live battle */}
        {!hasLiveBattle && (
          <div
            className="absolute inset-0 h-full w-full"
            aria-hidden={isOverlayOpen || undefined}
            inert={isOverlayOpen || undefined}
          >
            <ListBoundary key="studio" fallback={<PixelLoader />} error="This screen could not load.">
              <StudioView
                onOpenBattles={() => openTab('battle')}
                onOpenTournaments={() => openTab('tournament')}
              />
            </ListBoundary>
          </div>
        )}

        {/* Secondary tabs float in a glossy Kairosoft cream window; live battles expand full-bleed
            without altering the tree depth of <BattleHub /> so post-battle scorecard state stays intact. */}
        {activeTab !== 'studio' && (
          <div
            className={
              hasLiveBattle
                ? 'relative z-10 flex h-full w-full flex-col overflow-hidden bg-ink p-1 sm:p-2'
                : 'kairo-sheet-backdrop absolute inset-0 z-10 flex items-center justify-center p-1.5 sm:p-3.5 md:p-4'
            }
            onClick={
              !hasLiveBattle
                ? (event) => {
                    if (event.target === event.currentTarget) {
                      audioEngine.playSfx('click');
                      openTab('studio');
                    }
                  }
                : undefined
            }
          >
            <div
              role={!hasLiveBattle ? 'region' : undefined}
              aria-labelledby={!hasLiveBattle ? 'kairo-sheet-title' : undefined}
              className={
                hasLiveBattle
                  ? 'flex h-full min-h-0 w-full flex-col overflow-hidden'
                  : 'kairo-sheet flex h-full max-h-full w-full max-w-5xl flex-col overflow-hidden'
              }
            >
              {sheetMeta ? (
                <div
                  className={`kairo-header kairo-header-${sheetMeta.tone} flex shrink-0 items-center justify-between gap-2 px-3 py-1.5 sm:px-4 sm:py-2`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <PixelIcon name={sheetMeta.icon} size={18} />
                    <span
                      id="kairo-sheet-title"
                      className="truncate font-game text-base font-extrabold leading-tight tracking-tight sm:text-lg"
                    >
                      {t(sheetMeta.titleKey)}
                    </span>
                  </div>
                  <button
                    type="button"
                    aria-label={t('close')}
                    title={t('close')}
                    onClick={() => {
                      audioEngine.playSfx('click');
                      openTab('studio');
                    }}
                    className="game-key kairo-btn-outline inline-flex size-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[6px] border-2 border-ink text-ink md:size-8"
                  >
                    <PixelCloseIcon />
                  </button>
                </div>
              ) : null}

              <div
                ref={sheetBodyRef}
                className={
                  hasLiveBattle
                    ? 'flex min-h-0 flex-1 flex-col overflow-hidden'
                    : 'kairo-sheet-body min-h-0 flex-1 overflow-y-auto px-2.5 py-2.5 sm:px-4 sm:py-3.5'
                }
              >
                <ListBoundary key={activeTab} fallback={<PixelLoader />} error="This screen could not load.">
                  {activeTab === 'roster' && <RosterView initialMcId={dossierId} />}
                  {activeTab === 'battle' && (
                    <BattleHub
                      className={hasLiveBattle ? 'h-full' : undefined}
                      onOpenTournaments={() => openTab('tournament')}
                      onSelectMc={(id) => {
                        openTab('roster');
                        setDossierId(id);
                      }}
                    />
                  )}
                  {activeTab === 'tournament' && <TournamentView onBattleStarted={() => setSelectedTab('battle')} />}
                  {activeTab === 'log' && <CareerLogView />}
                </ListBoundary>
              </div>
            </div>
          </div>
        )}
      </GameHud>
    </ReducedMotion.Provider>
  );
}
