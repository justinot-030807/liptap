import { EmoteSprite } from '@/sprites/EmoteSprite';
import { PixelIcon, type PixelIconName } from '@/sprites/PixelIcon';
import type { EmoteKind } from '@/types/media';
import { cn } from '@/lib/utils';
import { PixelCloseIcon } from './Modal';

export type ToastTone = 'gold' | 'teal' | 'crimson' | 'success' | 'default';

export interface ToastItem {
  id: string;
  title: string;
  subtitle?: string;
  tone?: ToastTone;
  emote?: EmoteKind;
}

const TONE_ICON_BG: Record<ToastTone, string> = {
  gold: 'bg-[#ffbe2e]',
  teal: 'bg-[#148f82]',
  crimson: 'bg-[#e64545]',
  success: 'bg-[#3cb858]',
  default: 'bg-[#38a1db]',
};

const TONE_TITLE: Record<ToastTone, string> = {
  gold: 'text-gold',
  teal: 'text-teal',
  crimson: 'text-crimson',
  success: 'text-success',
  default: 'text-foreground',
};

function iconForTone(tone: ToastTone, title: string): PixelIconName {
  if (title.includes('₱')) return 'cash';
  switch (tone) {
    case 'gold':
      return 'trophy';
    case 'teal':
      return 'star';
    case 'crimson':
      return 'flame';
    case 'success':
      return 'cash';
    default:
      return 'bell';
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
        'pointer-events-none fixed left-2 top-[calc(6.5rem+env(safe-area-inset-top))] z-40 flex w-[calc(100vw-1rem)] max-w-xs flex-col gap-1.5 sm:left-3 sm:max-w-sm md:top-[calc(3.75rem+env(safe-area-inset-top))]',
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
              'pointer-events-auto flex items-center gap-2 rounded-[6px] border-2 border-ink bg-popover py-1.5 pl-1.5 pr-1 text-foreground shadow-[inset_0_2px_0_rgba(255,255,255,0.85),0_3px_0_var(--ink)]',
              'animate-in fade-in slide-in-from-left-4 duration-200',
            )}
          >
            <div className={cn('flex size-8 shrink-0 items-center justify-center rounded-[5px] border-2 border-ink shadow-[inset_0_2px_0_rgba(255,255,255,0.45)]', TONE_ICON_BG[tone])}>
              {toast.emote ? (
                <EmoteSprite kind={toast.emote} scale={1} />
              ) : (
                <PixelIcon name={iconForTone(tone, toast.title)} size={16} />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div
                className={cn(
                  'truncate font-[family-name:var(--font-game)] text-sm font-bold leading-tight',
                  TONE_TITLE[tone],
                )}
              >
                {toast.title}
              </div>
              {toast.subtitle && (
                <p className="mt-0.5 line-clamp-2 text-xs leading-tight text-muted-foreground">{toast.subtitle}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-[5px] text-ink hover:bg-muted md:size-8"
            >
              <PixelCloseIcon size={10} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
