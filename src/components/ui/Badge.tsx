import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

export const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-[5px] border-[1.5px] px-2 py-0.5 font-[family-name:var(--font-game)] text-xs font-bold leading-none tabular-nums whitespace-nowrap shadow-[inset_0_1px_0_rgba(255,255,255,0.65)]',
  {
    variants: {
      variant: {
        default: 'border-ink bg-secondary text-foreground',
        gold: 'border-[#824505] bg-[#fff3d1] text-[#824505]',
        teal: 'border-[#0d685e] bg-[#d7f2ec] text-[#0d685e]',
        sky: 'border-[#14628f] bg-[#e3f4fc] text-[#14628f]',
        emerald: 'border-[#19662a] bg-[#e4f7e8] text-[#19662a]',
        crimson: 'border-[#b02323] bg-[#fde8e8] text-[#b02323]',
        success: 'border-[#19662a] bg-[#e4f7e8] text-[#19662a]',
        warning: 'border-[#824505] bg-[#fff3d1] text-[#824505]',
        muted: 'border-border bg-muted text-muted-foreground',
        outline: 'border-ink bg-card text-foreground',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
