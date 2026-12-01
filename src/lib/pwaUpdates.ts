import { useSyncExternalStore } from 'react';

let reload: (() => Promise<void>) | undefined;
const listeners = new Set<() => void>();

export function showPwaUpdate(update: NonNullable<typeof reload>): void {
  reload = update;
  for (const notify of listeners) notify();
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => { listeners.delete(notify); };
}

export function usePwaUpdate(): typeof reload {
  return useSyncExternalStore(subscribe, () => reload, () => undefined);
}
