import * as React from 'react';
import { cn } from '@/lib/utils';

export type ProgressTone = 'gold' | 'teal' | 'sky' | 'emerald' | 'crimson' | 'success' | 'warning';

const TONE_CLASSES: Record<ProgressTone, string> = {
  gold: 'bg-primary shadow-[inset_0_2px_0_rgba(255,255,255,0.65),inset_0_-1px_0_#c9830c]',
  teal: 'bg-[#148f82] shadow-[inset_0_2px_0_rgba(255,255,255,0.45),inset_0_-1px_0_#0b5b52]',
  sky: 'bg-[#38a1db] shadow-[inset_0_2px_0_rgba(255,255,255,0.45),inset_0_-1px_0_#125075]',
  emerald: 'bg-[#3cb858] shadow-[inset_0_2px_0_rgba(255,255,255,0.45),inset_0_-1px_0_#134f20]',
  crimson: 'bg-[#e64545] shadow-[inset_0_2px_0_rgba(255,255,255,0.42),inset_0_-1px_0_#9e2020]',
  success: 'bg-[#3cb858] shadow-[inset_0_2px_0_rgba(255,255,255,0.45),inset_0_-1px_0_#134f20]',
  warning: 'bg-primary shadow-[inset_0_2px_0_rgba(255,255,255,0.65),inset_0_-1px_0_#c9830c]',
};

export interface ProgressProps extends React.HTMLAttributes<HTMLDivElement> {
  value: number;
  max?: number;
  tone?: ProgressTone;
  /** Optional bonus portion beyond `value` (e.g. effective stat bonus). */
  bonusValue?: number;
  /** Optional ceiling marker (0..max), useful for MC stat potential. */
  ceilingValue?: number;
  heightClass?: string;
}

export function Progress({
  value,
  max = 100,
  tone = 'gold',
  bonusValue = 0,
  ceilingValue,
  heightClass = 'h-2.5',
  className,
  ...props
}: ProgressProps) {
  const safeMax = Math.max(1, max);
  const basePct = Math.max(0, Math.min(100, (value / safeMax) * 100));
  const totalPct = Math.max(basePct, Math.min(100, ((value + Math.max(0, bonusValue)) / safeMax) * 100));
  const bonusPct = Math.max(0, totalPct - basePct);
  const ceilingPct =
    ceilingValue !== undefined ? Math.max(0, Math.min(100, (ceilingValue / safeMax) * 100)) : null;

  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(Math.min(safeMax, Math.max(0, value + Math.max(0, bonusValue))))}
      aria-valuemin={0}
      aria-valuemax={safeMax}
      className={cn(
        'segment-track relative w-full overflow-hidden rounded-[4px] border-2 border-ink bg-[#e8dcc0] shadow-[inset_0_2px_0_rgba(42,29,21,0.14)]',
        heightClass,
        className,
      )}
      {...props}
    >
      {ceilingPct !== null && (
        <div
          className="absolute inset-y-0 left-0 bg-[#fff3d1]"
          style={{ width: `${ceilingPct}%` }}
          aria-hidden="true"
        />
      )}
      <div
        className={cn('relative h-full transition-[width] duration-200', TONE_CLASSES[tone])}
        style={{ width: `${basePct}%` }}
      />
      {bonusPct > 0 && (
        <div
          className="absolute inset-y-0 bg-[#38a1db] transition-[width] duration-200"
          style={{ left: `${basePct}%`, width: `${bonusPct}%` }}
          aria-hidden="true"
        />
      )}
      {ceilingPct !== null && ceilingPct < 100 && (
        <div
          className="absolute inset-y-0 w-0.5 bg-ink/70"
          style={{ left: `calc(${ceilingPct}% - 1px)` }}
          aria-hidden="true"
        />
      )}
    </div>
  );
}
