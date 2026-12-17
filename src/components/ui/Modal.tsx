import * as React from 'react';
import { cn } from '@/lib/utils';
import { useTitleText } from '@/i18n/titleText';

const SIZE_CLASSES = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
} as const;

export type ModalTone = 'teal' | 'gold' | 'sky' | 'emerald' | 'crimson';

const HEADER_TONES: Record<ModalTone, string> = {
  teal: 'kairo-header-teal text-cream',
  gold: 'kairo-header-gold text-ink',
  sky: 'kairo-header-sky text-cream',
  emerald: 'kairo-header-emerald text-cream',
  crimson: 'kairo-header-crimson text-cream',
};

export function PixelCloseIcon({ size = 12 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 12 12"
      aria-hidden="true"
      className="pixelated shrink-0"
      shapeRendering="crispEdges"
    >
      <path
        fill="#2a1d15"
        d="M1 1h2v1h1v1h1v1h2V3h1V2h1V1h2v2h-1v1H9v1H8v2h1v1h1v1h1v2H9v-1H8V9H7V8H5v1H4v1H3v1H1V9h1V8h1V7h1V5H3V4H2V3H1V1z"
      />
    </svg>
  );
}

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  size?: keyof typeof SIZE_CLASSES | 'full';
  tone?: ModalTone;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}

export function Modal({
  open,
  onClose,
  title,
  description,
  size = 'md',
  tone = 'teal',
  children,
  footer,
  className,
}: ModalProps) {
  const t = useTitleText();
  const titleId = React.useId();
  const descriptionId = React.useId();
  const dialogRef = React.useRef<HTMLDialogElement>(null);

  React.useEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;
    const previousFocus = document.activeElement;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    return () => {
      if (typeof dialog.close === 'function') dialog.close();
      else dialog.removeAttribute('open');
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected && document.activeElement !== previousFocus) {
        previousFocus.focus({ preventScroll: true });
      }
    };
  }, [open]);

  if (!open) return null;

  const isLightHeader = tone === 'gold';

  return (
    <dialog
      ref={dialogRef}
      className={cn(
        'fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none bg-transparent p-0 open:flex open:justify-center backdrop:bg-ink/60',
        size !== 'full' && 'p-2 open:items-center sm:p-4',
      )}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
    >
      <div
        className={cn(
          'flex w-full flex-col overflow-hidden bg-popover text-popover-foreground',
          size === 'full'
            ? 'h-full pb-[env(safe-area-inset-bottom)]'
            : cn('kairo-window max-h-[90dvh]', SIZE_CLASSES[size]),
          className,
        )}
      >
        <div
          className={cn(
            'kairo-header flex items-center justify-between gap-2.5 px-3.5 py-2 sm:px-4 sm:py-2.5',
            HEADER_TONES[tone],
          )}
        >
          <div className="min-w-0">
            <h2
              id={titleId}
              className="font-game text-lg font-extrabold leading-tight tracking-tight sm:text-xl"
            >
              {title}
            </h2>
            {description && (
              <p
                id={descriptionId}
                className={cn('mt-0.5 text-xs leading-snug', isLightHeader ? 'text-ink' : 'text-cream')}
              >
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('closeDialog')}
            className="game-key kairo-btn-outline inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-[6px] border-2 border-ink text-ink md:size-9"
          >
            <PixelCloseIcon />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto bg-card px-3.5 py-3.5 sm:px-5 sm:py-4">{children}</div>

        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t-2 border-ink/20 bg-muted px-3.5 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:px-5 sm:py-3">
            {footer}
          </div>
        )}
      </div>
    </dialog>
  );
}
