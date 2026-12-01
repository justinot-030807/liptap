import { createContext, useContext, useSyncExternalStore } from 'react';

export const ReducedMotion = createContext(false);

function observeVisibility(notify: () => void) {
  document.addEventListener('visibilitychange', notify);
  return () => document.removeEventListener('visibilitychange', notify);
}

export function usePageVisible(): boolean {
  return useSyncExternalStore(observeVisibility, () => !document.hidden, () => true);
}

const motionQuery = '(prefers-reduced-motion: reduce)';

function observeMotionPreference(notify: () => void) {
  const query = window.matchMedia?.(motionQuery);
  query?.addEventListener('change', notify);
  return () => query?.removeEventListener('change', notify);
}

export function useMotionAllowed(): boolean {
  const visible = usePageVisible();
  const gamePrefersReducedMotion = useContext(ReducedMotion);
  const reduced = useSyncExternalStore(
    observeMotionPreference,
    () => Boolean(window.matchMedia?.(motionQuery).matches),
    () => false,
  );
  return visible && !reduced && !gamePrefersReducedMotion;
}
