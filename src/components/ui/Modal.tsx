import * as React from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useTitleText } from '@/i18n/titleText';

const SIZE_CLASSES = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
} as const;

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  size?: keyof typeof SIZE_CLASSES | 'full';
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

  return (
    <dialog
      ref={dialogRef}
      className={cn(
        'fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none bg-transparent p-0 open:flex open:justify-center backdrop:bg-ink/80',
        size !== 'full' && 'open:items-end sm:p-4 sm:open:items-center',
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
          'flex w-full flex-col bg-popover pb-[env(safe-area-inset-bottom)] text-popover-foreground',
          size === 'full'
            ? 'h-full'
            : cn('max-h-[90dvh] rounded-t-lg border-2 border-gold/75 shadow-[3px_4px_0_var(--frame)] sm:rounded-lg sm:pb-0', SIZE_CLASSES[size]),
          className,
        )}
      >
        <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <h2
              id={titleId}
              className="font-game text-xl font-bold leading-tight text-foreground"
            >
              {title}
            </h2>
            {description && <p id={descriptionId} className="mt-0.5 text-xs sm:text-sm text-muted-foreground">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('closeDialog')}
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-md border border-border bg-secondary/70 text-foreground transition-colors hover:bg-accent cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5">{children}</div>

        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border bg-card/60 px-4 py-3 sm:px-5">
            {footer}
          </div>
        )}
      </div>
    </dialog>
  );
}
