import { useState, useSyncExternalStore } from 'react';
import { RefreshCw, WifiOff } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { usePwaUpdate } from '@/lib/pwaUpdates';

function observeConnection(notify: () => void) {
  window.addEventListener('online', notify);
  window.addEventListener('offline', notify);
  return () => {
    window.removeEventListener('online', notify);
    window.removeEventListener('offline', notify);
  };
}

export function PwaStatus({ beforeReload }: { beforeReload: () => Promise<string | undefined> }) {
  const online = useSyncExternalStore(observeConnection, () => navigator.onLine, () => true);
  const update = usePwaUpdate();
  const [reloading, setReloading] = useState(false);
  const [error, setError] = useState<string>();

  async function reload() {
    if (!update) return;
    setReloading(true);
    setError(undefined);
    try {
      const saveError = await beforeReload();
      if (!saveError) {
        await update();
        return;
      }
      setError(saveError);
    } catch {
      setError('The update could not start. Try again.');
    }
    setReloading(false);
  }

  return (
    <>
      <div role="status" className={online ? 'sr-only' : 'flex items-center justify-center gap-2 bg-teal px-3 py-1 text-sm text-cream'}>
        {!online && <><WifiOff className="size-4" aria-hidden="true" /> Offline · Saves stay on this device</>}
      </div>
      {update && (
        <aside aria-label="App update"
          className="game-case fixed inset-x-3 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-40 space-y-2 p-3 shadow-lg sm:left-auto sm:max-w-sm md:bottom-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p role="status" className="font-game font-semibold text-foreground">New version available</p>
            <Button size="sm" className="min-h-11" disabled={reloading} onClick={() => void reload()}>
              <RefreshCw aria-hidden="true" /> {reloading ? 'Reloading…' : 'Reload'}
            </Button>
          </div>
          {error && <p role="alert" className="text-sm text-crimson">{error}</p>}
        </aside>
      )}
    </>
  );
}
