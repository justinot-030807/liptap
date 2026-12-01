import { X, Sparkles, Trophy, Coins, AlertTriangle, TrendingUp, Flame } from 'lucide-react';
import { EmoteSprite } from '@/sprites';
import type { EmoteKind } from '@/types/media';
import { cn } from '@/lib/utils';

export type ToastTone = 'gold' | 'teal' | 'crimson' | 'success' | 'default';

export interface ToastItem {
  id: string;
  title: string;
  subtitle?: string;
  tone?: ToastTone;
  emote?: EmoteKind;
}

const TONE_STYLES: Record<ToastTone, string> = {
  gold: 'border-gold/70 bg-popover text-foreground',
  teal: 'border-teal/70 bg-popover text-foreground',
  crimson: 'border-crimson/70 bg-popover text-foreground',
  success: 'border-success/70 bg-popover text-foreground',
  default: 'border-border bg-popover text-foreground',
};

const TONE_TITLE: Record<ToastTone, string> = {
  gold: 'text-gold',
  teal: 'text-teal',
  crimson: 'text-crimson',
  success: 'text-success',
  default: 'text-foreground',
};

function ToastIcon({ tone = 'default' }: { tone?: ToastTone }) {
  switch (tone) {
    case 'gold':
      return <Trophy className="h-4 w-4 text-gold" />;
    case 'teal':
      return <Sparkles className="h-4 w-4 text-teal" />;
    case 'crimson':
      return <AlertTriangle className="h-4 w-4 text-crimson" />;
    case 'success':
      return <TrendingUp className="h-4 w-4 text-success" />;
    default:
      return <Flame className="h-4 w-4 text-gold" />;
  }
}

export interface ToastStackProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
  className?: string;
}

export function ToastStack({ toasts, onDismiss, className }: ToastStackProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-label="Game alerts"
      className={cn(
        'pointer-events-none fixed right-3 top-16 z-40 flex w-[calc(100vw-1.5rem)] max-w-sm flex-col gap-2 sm:right-4 sm:top-20',
        className,
      )}
    >
      {toasts.map((toast) => {
        const tone = toast.tone ?? 'default';
        return (
          <div
            key={toast.id}
            role="status"
            className={cn(
              'pointer-events-auto flex items-start gap-2.5 rounded-md border px-3 py-2.5 shadow-lg',
              'animate-in fade-in slide-in-from-right-4 duration-200',
              TONE_STYLES[tone],
            )}
          >
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded border border-border bg-secondary/80">
              {toast.emote ? (
                <EmoteSprite kind={toast.emote} scale={1} />
              ) : tone === 'gold' && toast.title.includes('₱') ? (
                <Coins className="h-4 w-4 text-gold" />
              ) : (
                <ToastIcon tone={tone} />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div
                className={cn(
                  'font-[family-name:var(--font-game)] text-sm font-semibold leading-tight',
                  TONE_TITLE[tone],
                )}
              >
                {toast.title}
              </div>
              {toast.subtitle && (
                <p className="mt-0.5 text-xs text-muted-foreground leading-snug">{toast.subtitle}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="grid size-11 shrink-0 cursor-pointer place-items-center rounded text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
