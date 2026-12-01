import { lazy, useCallback, useEffect, useState } from 'react';
import { useGame } from '@/engine/store';
import { flushAutosave } from '@/engine/autosave';
import { audioEngine } from '@/audio';
import { GameHud, type HudTabId } from '@/components/hud/GameHud';
import { StudioView } from '@/components/studio/StudioView';
import { PixelLoader } from '@/components/ui/PixelLoader';
import { ListBoundary } from '@/components/ui/ListFeedback';
import { ReducedMotion } from '@/lib/pageActivity';
import './game.css';

const RosterView = lazy(() => import('@/components/roster/RosterView').then(({ RosterView }) => ({ default: RosterView })));
const BattleHub = lazy(() => import('@/components/battle/BattleHub').then(({ BattleHub }) => ({ default: BattleHub })));
const TournamentView = lazy(() => import('@/components/tournament/TournamentView').then(({ TournamentView }) => ({ default: TournamentView })));
const CareerLogView = lazy(() => import('@/components/hud/CareerLogView').then(({ CareerLogView }) => ({ default: CareerLogView })));

export default function GameSession({ initialTab }: { initialTab: HudTabId }) {
  const hasLiveBattle = useGame((store) => Boolean(store.state?.battles.live));
  const settings = useGame((store) => store.state?.settings);
  const [selectedTab, setSelectedTab] = useState(initialTab);
  const [dossierId, setDossierId] = useState<string | null>(null);
  const activeTab = hasLiveBattle ? 'battle' : selectedTab;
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
    if (document.scrollingElement) document.scrollingElement.scrollTop = 0;
  }, [hasLiveBattle, activeTab]);

  return (
    <ReducedMotion.Provider value={Boolean(settings?.reducedMotion)}>
      <GameHud activeTab={activeTab} onTabChange={openTab}>
        <ListBoundary key={activeTab} fallback={<PixelLoader />} error="This screen could not load.">
          {activeTab === 'studio' && (
            <StudioView onOpenBattles={() => openTab('battle')} onOpenTournaments={() => openTab('tournament')} />
          )}
          {activeTab === 'roster' && <RosterView initialMcId={dossierId} />}
          {activeTab === 'battle' && (
            <BattleHub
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
      </GameHud>
    </ReducedMotion.Provider>
  );
}
