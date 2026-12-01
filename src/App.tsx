import { lazy, Suspense, useEffect, useState } from 'react';
import { audioEngine, bindAudioGestures } from '@/audio';
import { TitleScreen } from '@/components/hud/TitleScreen';
import { PixelLoader } from '@/components/ui/PixelLoader';
import { PwaStatus } from '@/components/hud/PwaStatus';
import type { HudTabId } from '@/components/hud/GameHud';

const GameSession = lazy(() => import('./GameSession'));
const AudioRuntime = lazy(() => import('@/audio/AudioRuntime'));

export function App() {
  const [initialTab, setInitialTab] = useState<HudTabId | null>(null);
  const [audioRequested, setAudioRequested] = useState(false);
  useEffect(() => bindAudioGestures(() => setAudioRequested(true)), []);
  useEffect(() => {
    if (initialTab) return;
    audioEngine.setScreen('title');
    return () => audioEngine.setScreen(null);
  }, [initialTab]);

  async function saveBeforeReload() {
    if (!initialTab) return;
    const { flushAutosave } = await import('@/engine/autosave');
    const result = flushAutosave();
    if (result && !result.ok) return result.message;
  }

  return (
    <>
      <PwaStatus beforeReload={saveBeforeReload} />
      {initialTab ? (
        <Suspense fallback={<main><PixelLoader label="Loading career…" /></main>}>
          <GameSession initialTab={initialTab} />
        </Suspense>
      ) : (
        <TitleScreen onGameStarted={setInitialTab} />
      )}
      {(audioRequested || initialTab) && (
        <Suspense fallback={<div className="sr-only"><PixelLoader label="Loading audio…" /></div>}>
          <AudioRuntime />
        </Suspense>
      )}
    </>
  );
}

export default App;
