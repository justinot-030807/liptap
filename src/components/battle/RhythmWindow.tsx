import { useEffect, useRef } from 'react';
import { Button } from '@/components/ui/Button';
import { TIMING_TARGET } from '@/data/battle';
import type { BattleTimingInput, BattleTimingKind } from '@/types/game';
import { usePageVisible } from '@/lib/pageActivity';
import { PixelIcon } from '@/sprites';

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
    <section
      ref={panel}
      aria-label={isRebuttal ? 'Rebuttal window' : 'Punchline timing'}
      className="min-w-0 space-y-1.5 rounded border-2 border-[#2a1d15] bg-[#e6f5f0] p-2 shadow-[inset_0_2px_0_rgba(255,255,255,0.85),0_2px_0_#2a1d15]"
    >
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <p role="status" className="inline-flex items-center gap-1.5 font-game text-sm font-bold text-[#0e5a50] sm:text-base">
          <PixelIcon name={isRebuttal ? 'flame' : 'star'} size={14} />
          {isRebuttal ? 'Rebuttal window' : 'Punchline timing'}
        </p>
        <p className="text-[11px] leading-tight text-[#4a3928] sm:text-xs">
          {reducedMotion
            ? 'The window stays open. Press Space or tap when ready.'
            : 'Press Space or tap when the marker reaches the teal zone.'}
        </p>
      </div>
      {!reducedMotion && (
        <div
          aria-hidden="true"
          className="relative h-4 overflow-hidden rounded-xs border-2 border-[#2a1d15] bg-[#f6efd9] shadow-[inset_0_2px_0_rgba(42,29,21,0.18)]"
        >
          <span
            className="absolute inset-y-0 border-x-2 border-[#2a1d15] bg-[#148f82]"
            style={{ left: `${targetStart * 100}%`, width: `${(targetEnd - targetStart) * 100}%` }}
          />
          <span ref={marker} className="absolute inset-y-0 left-0 w-1.5 -translate-x-1/2 bg-[#ffbe2e] ring-1 ring-[#2a1d15]" />
        </div>
      )}
      <div className="flex items-center gap-1.5">
        <Button
          className="min-h-11 flex-1 border-2 border-[#2a1d15] bg-[#ffbe2e] px-3 text-sm font-bold text-[#2a1d15] shadow-[inset_0_2px_0_#ffe499,inset_0_-2px_0_#c9830c,0_2px_0_#2a1d15] hover:bg-[#ffc94d] sm:flex-none"
          onClick={activate}
          aria-keyshortcuts="Space"
        >
          <PixelIcon name="mic" size={14} />
          {isRebuttal ? 'Flip the angle' : 'Land punchline'}
        </Button>
        <Button
          variant="outline"
          className="min-h-11 border-2 border-[#2a1d15] bg-[#fffdf5] px-2.5 text-xs font-semibold text-[#2a1d15]"
          onClick={() => onResolve('skip')}
        >
          Skip timing
        </Button>
      </div>
    </section>
  );
}
