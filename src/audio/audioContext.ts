let context: AudioContext | null = null;

function contextConstructor(): typeof AudioContext | undefined {
  return globalThis.AudioContext
    ?? (globalThis as typeof globalThis & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
}

export function isWebAudioSupported(): boolean {
  return Boolean(contextConstructor());
}

export function getOrCreateAudioContext(): AudioContext | null {
  if (context?.state === 'closed') context = null;
  if (!context) {
    const Constructor = contextConstructor();
    if (Constructor) context = new Constructor();
  }
  return context;
}

/** Start the context during the gesture even when the mixer chunk is still loading. */
export async function resumeAudioContext(): Promise<boolean> {
  try {
    const ctx = getOrCreateAudioContext();
    if (!ctx) return false;
    if (ctx.state !== 'running') await ctx.resume();
    return ctx.state === 'running';
  } catch {
    return false;
  }
}

export function onAudioGesture(activate: () => void): () => void {
  const listener = (event: PointerEvent | KeyboardEvent) => {
    if (!event.isTrusted) return;
    if (event.type === 'keydown') {
      const key = event as KeyboardEvent;
      if (key.altKey || key.ctrlKey || key.metaKey || key.key === 'Escape') return;
    } else {
      const pointer = event as PointerEvent;
      const activation = pointer.pointerType === 'mouse' ? 'pointerdown' : 'pointerup';
      if (!pointer.isPrimary || pointer.type !== activation || pointer.button !== 0) return;
    }
    activate();
  };
  window.addEventListener('pointerdown', listener, { capture: true, passive: true });
  window.addEventListener('pointerup', listener, { capture: true, passive: true });
  window.addEventListener('keydown', listener, { capture: true, passive: true });
  return () => {
    window.removeEventListener('pointerdown', listener, true);
    window.removeEventListener('pointerup', listener, true);
    window.removeEventListener('keydown', listener, true);
  };
}
