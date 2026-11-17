import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

export const buttonVariants = cva(
  [
    'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded border font-[family-name:var(--font-game)] font-semibold tracking-wide',
    'transition-colors duration-150 select-none cursor-pointer',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
    'disabled:pointer-events-none disabled:opacity-45',
    'active:translate-y-px',
    '[&_svg]:pointer-events-none [&_svg]:shrink-0',
  ].join(' '),
  {
    variants: {
      variant: {
        primary: 'border-gold/80 bg-gold text-ink shadow-sm hover:bg-gold/90',
        secondary: 'border-border bg-secondary text-secondary-foreground shadow-sm hover:bg-accent',
        teal: 'border-teal/80 bg-teal text-ink shadow-sm hover:bg-teal/90',
        destructive: 'border-crimson/80 bg-crimson text-destructive-foreground shadow-sm hover:bg-crimson/90',
        outline: 'border-border bg-card/60 text-foreground hover:bg-secondary/70 hover:border-gold/50',
        ghost: 'border-transparent bg-transparent text-muted-foreground hover:bg-secondary/60 hover:text-foreground',
      },
      size: {
        xs: 'h-7 px-2.5 text-xs [&_svg]:size-3.5',
        sm: 'h-8 px-3 text-sm [&_svg]:size-4',
        md: 'h-9 px-4 text-sm [&_svg]:size-4',
        lg: 'h-11 px-5 text-base [&_svg]:size-5',
        icon: 'h-9 w-9 p-0 [&_svg]:size-4',
        'icon-sm': 'h-8 w-8 p-0 [&_svg]:size-4',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = 'button', ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      />
    );
  },
);
Button.displayName = 'Button';
