import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

export const buttonVariants = cva(
  [
    'inline-flex items-center justify-center gap-1.5 rounded-[6px] border-2 px-3 text-center font-game font-bold leading-tight',
    'select-none cursor-pointer',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card',
    'disabled:pointer-events-none disabled:opacity-45',
    'game-key',
    '[&_svg]:pointer-events-none [&_svg]:shrink-0',
  ].join(' '),
  {
    variants: {
      variant: {
        primary: 'kairo-btn-primary',
        secondary: 'kairo-btn-secondary',
        teal: 'kairo-btn-teal',
        sky: 'kairo-btn-sky',
        emerald: 'kairo-btn-emerald',
        destructive: 'kairo-btn-crimson',
        outline: 'kairo-btn-outline',
        ghost: 'kairo-btn-ghost',
      },
      size: {
        xs: 'min-h-11 px-2.5 py-1 text-sm md:min-h-8 [&_svg]:size-4',
        sm: 'min-h-11 px-3 py-1 text-base md:min-h-9 [&_svg]:size-4',
        md: 'min-h-11 px-4 py-1.5 text-base [&_svg]:size-5',
        lg: 'min-h-12 px-5 py-2 text-lg [&_svg]:size-5',
        icon: 'size-11 shrink-0 p-0 [&_svg]:size-5',
        'icon-sm': 'size-11 shrink-0 p-0 md:size-9 [&_svg]:size-5',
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
