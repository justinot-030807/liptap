import { useEffect, useState } from 'react';
import { useGame } from '@/engine';
import { audioEngine, bindAudioGestures } from '@/audio';
import {
  TitleScreen,
  GameHud,
  CareerLogView,
  type HudTabId,
} from '@/components/hud';
import { StudioView } from '@/components/studio';
import { RosterView } from '@/components/roster';
import { BattleHub } from '@/components/battle';
import { TournamentView } from '@/components/tournament';

export function App() {
  const state = useGame((s) => s.state);
  const [activeTab, setActiveTab] = useState<HudTabId>('studio');
  const [dossierId, setDossierId] = useState<string | null>(null);

  const hasLiveBattle = Boolean(state?.battles.live);
  const settings = state?.settings;
  const musicScreen = !state ? 'title' : activeTab === 'battle' || hasLiveBattle ? 'prebattle' : 'studio';

  useEffect(bindAudioGestures, []);

  useEffect(() => {
    audioEngine.applySettings(settings);
  }, [settings]);

  useEffect(() => {
    audioEngine.setScreen(musicScreen);
  }, [musicScreen]);
  useEffect(() => () => audioEngine.setScreen(null), []);

  // Auto-focus the Battle tab whenever a live battle starts (e.g. from TournamentView or loaded save).
  useEffect(() => {
    if (hasLiveBattle && activeTab !== 'battle') {
      setActiveTab('battle');
    }
  }, [hasLiveBattle, activeTab]);

  if (!state) {
    return <TitleScreen onGameStarted={() => setActiveTab('studio')} />;
  }

  const openTab = (tab: HudTabId) => {
    if (hasLiveBattle || tab === activeTab) return;
    setDossierId(null);
    setActiveTab(tab);
    if (document.scrollingElement) document.scrollingElement.scrollTop = 0;
  };

  return (
    <GameHud activeTab={hasLiveBattle ? 'battle' : activeTab} onTabChange={openTab}>
      {activeTab === 'studio' && <StudioView onOpenBattles={() => openTab('battle')} onOpenTournaments={() => openTab('tournament')} />}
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
      {activeTab === 'tournament' && (
        <TournamentView onBattleStarted={() => setActiveTab('battle')} />
      )}
      {activeTab === 'log' && <CareerLogView />}
    </GameHud>
  );
}

export default App;
