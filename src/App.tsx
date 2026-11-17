import { useEffect, useState } from 'react';
import { useGame } from '@/engine';
import { audioEngine } from '@/audio';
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

  const hasLiveBattle = Boolean(state?.battles.live);
  const settings = state?.settings;

  // Unlock Web Audio cleanly on first pointer/key gesture (including on TitleScreen).
  useEffect(() => {
    const unlockOnce = () => {
      void audioEngine.unlock();
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
    window.addEventListener('pointerdown', unlockOnce, { passive: true });
    window.addEventListener('keydown', unlockOnce, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
  }, []);

  // Keep audio engine volume/mute synced with active save settings.
  useEffect(() => {
    if (settings) {
      audioEngine.applySettings(settings);
    }
  }, [settings]);

  // Auto-focus the Battle tab whenever a live battle starts (e.g. from TournamentView or loaded save).
  useEffect(() => {
    if (hasLiveBattle && activeTab !== 'battle') {
      setActiveTab('battle');
    }
  }, [hasLiveBattle, activeTab]);

  // Stop battle loop music if the user exits back to TitleScreen.
  useEffect(() => {
    if (!state) {
      audioEngine.stopBeat();
    }
  }, [state]);

  if (!state) {
    return <TitleScreen onGameStarted={() => setActiveTab('studio')} />;
  }

  return (
    <GameHud activeTab={activeTab} onTabChange={setActiveTab}>
      {activeTab === 'studio' && <StudioView />}
      {activeTab === 'roster' && <RosterView />}
      {activeTab === 'battle' && (
        <BattleHub
          onOpenTournaments={() => setActiveTab('tournament')}
          onSelectMc={() => setActiveTab('roster')}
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
