import { Component, Suspense, type ReactNode } from 'react';
import { useText } from '@/i18n';
import { Button } from './Button';

export function ListFeedback({ kind, children, retry }: {
  kind: 'loading' | 'empty' | 'error';
  children?: ReactNode;
  retry?: () => void;
}) {
  const t = useText();
  return (
    <div
      role={kind === 'error' ? 'alert' : 'status'}
      aria-busy={kind === 'loading' || undefined}
      className={
        kind === 'error'
          ? 'flex flex-wrap items-center gap-2 rounded-[6px] border-2 border-ink bg-[#fde8e8] p-3 text-sm font-medium text-[#b02323] shadow-[0_2px_0_var(--ink)]'
          : 'flex flex-wrap items-center gap-2 rounded-[6px] border-2 border-ink bg-card p-3 text-sm text-foreground shadow-[0_2px_0_var(--ink)]'
      }
    >
      {kind === 'loading' && (
        <span
          aria-hidden="true"
          className="inline-block size-3 rounded-[2px] border border-ink bg-primary motion-safe:animate-spin"
        />
      )}
      {kind === 'error' && (
        <span
          aria-hidden="true"
          className="grid size-5 shrink-0 place-items-center rounded-[4px] border border-ink bg-crimson font-pixel text-xs font-bold text-cream"
        >
          !
        </span>
      )}
      <span>{kind === 'loading' ? t('loading') : children}</span>
      {retry && <Button size="xs" variant="outline" onClick={retry}>{t('retry')}</Button>}
    </div>
  );
}

class ListErrorBoundary extends Component<{ children: ReactNode; error: string }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed
      ? <ListFeedback kind="error">{this.props.error}</ListFeedback>
      : this.props.children;
  }
}

export function ListBoundary({ children, error, fallback }: { children: ReactNode; error: string; fallback?: ReactNode }) {
  return (
    <ListErrorBoundary error={error}>
      <Suspense fallback={fallback ?? <ListFeedback kind="loading" />}>{children}</Suspense>
    </ListErrorBoundary>
  );
}
