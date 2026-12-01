import * as React from 'react';
import { cn } from '@/lib/utils';

export type ProgressTone = 'gold' | 'teal' | 'crimson' | 'success' | 'warning';

const TONE_CLASSES: Record<ProgressTone, string> = {
  gold: 'bg-gold',
  teal: 'bg-teal',
  crimson: 'bg-crimson',
  success: 'bg-success',
  warning: 'bg-warning',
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
  heightClass = 'h-2',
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
        'segment-track relative w-full overflow-hidden rounded-sm border border-border/80 bg-background/80',
        heightClass,
        className,
      )}
      {...props}
    >
      {ceilingPct !== null && (
        <div
          className="absolute inset-y-0 left-0 bg-secondary/70"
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
          className="absolute inset-y-0 bg-teal/85 transition-[width] duration-200"
          style={{ left: `${basePct}%`, width: `${bonusPct}%` }}
          aria-hidden="true"
        />
      )}
      {ceilingPct !== null && ceilingPct < 100 && (
        <div
          className="absolute inset-y-0 w-0.5 bg-foreground/55"
          style={{ left: `calc(${ceilingPct}% - 1px)` }}
          aria-hidden="true"
        />
      )}
    </div>
  );
}
