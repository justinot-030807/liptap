import { useEffect, useRef } from 'react';
import { Button } from '@/components/ui/Button';
import { TIMING_TARGET } from '@/data/battle';
import type { BattleTimingInput, BattleTimingKind } from '@/types/game';
import { usePageVisible } from '@/lib/pageActivity';

interface RhythmWindowProps {
  kind: BattleTimingKind;
  beatPhase: number;
  beatStartedAt: { current: number };
  beatMs: number;
  reducedMotion: boolean;
  onResolve: (input: BattleTimingInput) => void;
}

export function RhythmWindow({ kind, beatPhase, beatStartedAt, beatMs, reducedMotion, onResolve }: RhythmWindowProps) {
  const firstBeat = useRef(beatPhase + 1);
  const openedAt = useRef(performance.now());
  const visible = usePageVisible();
  const marker = useRef<HTMLSpanElement>(null);
  const panel = useRef<HTMLElement>(null);
  const [targetStart, targetEnd] = TIMING_TARGET[kind];
  const isRebuttal = kind === 'rebuttal';

  const progressAt = (now: number) => {
    if (beatPhase < firstBeat.current) return 0;
    const beatProgress = Math.max(0, Math.min(1, (now - beatStartedAt.current) / beatMs));
    return (beatPhase - firstBeat.current + beatProgress) / 2;
  };
  const activate = () => {
    const position = progressAt(performance.now());
    onResolve(reducedMotion || (position >= targetStart && position <= targetEnd) ? 'hit' : 'miss');
  };

  useEffect(() => {
    panel.current?.scrollIntoView?.({ block: 'nearest' });
  }, []);

  useEffect(() => {
    let hiddenSince = document.hidden ? performance.now() : undefined;
    const updateClock = () => {
      const now = performance.now();
      if (document.hidden) hiddenSince = now;
      else if (hiddenSince !== undefined) {
        openedAt.current += now - hiddenSince;
        hiddenSince = undefined;
      }
    };
    document.addEventListener('visibilitychange', updateClock);
    return () => document.removeEventListener('visibilitychange', updateClock);
  }, []);

  useEffect(() => {
    if (!visible || reducedMotion) return;
    let frame = 0;
    const update = (now: number) => {
      if (document.hidden) return;
      const progress = progressAt(now);
      if (progress >= 1 || now - openedAt.current > beatMs * 4) {
        onResolve('skip');
        return;
      }
      if (marker.current) marker.current.style.left = `${progress * 100}%`;
      frame = window.requestAnimationFrame(update);
    };
    frame = window.requestAnimationFrame(update);
    return () => window.cancelAnimationFrame(frame);
  });

  useEffect(() => {
    const onSpace = (event: KeyboardEvent) => {
      if ((event.code !== 'Space' && event.key !== ' ') || event.repeat || event.defaultPrevented ||
        (event.target instanceof Element && event.target.closest('button, input, select, textarea, a, summary, [contenteditable]'))) return;
      event.preventDefault();
      activate();
    };
    window.addEventListener('keydown', onSpace);
    return () => window.removeEventListener('keydown', onSpace);
  });

  return (
    <section ref={panel} aria-label={isRebuttal ? 'Rebuttal window' : 'Punchline timing'}
      className="game-case min-w-0 scroll-mb-24 space-y-2 border-teal p-3 md:scroll-mb-4">
      <p role="status" className="font-game text-xl font-bold text-teal">
        {isRebuttal ? 'Rebuttal window' : 'Punchline timing'}
      </p>
      <p className="text-sm text-muted-foreground">
        {reducedMotion ? 'The window stays open. Press Space or tap when ready.'
          : 'Press Space or tap when the marker reaches the teal zone.'}
      </p>
      {!reducedMotion && (
        <div aria-hidden="true" className="relative h-5 overflow-hidden border-2 border-ink bg-secondary">
          <span className="absolute inset-y-0 border-x-2 border-ink bg-teal"
            style={{ left: `${targetStart * 100}%`, width: `${(targetEnd - targetStart) * 100}%` }} />
          <span ref={marker} className="absolute inset-y-0 left-0 w-1 bg-primary ring-1 ring-ink" />
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <Button className="min-h-11 flex-1 sm:flex-none" onClick={activate} aria-keyshortcuts="Space">
          {isRebuttal ? 'Flip the angle' : 'Land punchline'}
        </Button>
        <Button variant="outline" className="min-h-11" onClick={() => onResolve('skip')}>Skip timing</Button>
      </div>
    </section>
  );
}
