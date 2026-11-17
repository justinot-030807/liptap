import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

export const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded border px-2 py-0.5 font-[family-name:var(--font-game)] text-xs font-medium leading-none tabular-nums whitespace-nowrap',
  {
    variants: {
      variant: {
        default: 'border-border bg-secondary text-foreground',
        gold: 'border-gold/50 bg-gold/15 text-gold',
        teal: 'border-teal/50 bg-teal/15 text-teal',
        crimson: 'border-crimson/50 bg-crimson/15 text-crimson',
        success: 'border-success/50 bg-success/15 text-success',
        warning: 'border-warning/50 bg-warning/15 text-warning',
        muted: 'border-border/70 bg-muted/70 text-muted-foreground',
        outline: 'border-border bg-transparent text-foreground',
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
