import { Component, Suspense, type ReactNode } from 'react';
import { AlertCircle, LoaderCircle } from 'lucide-react';
import { useText } from '@/i18n';
import { Button } from './Button';

export function ListFeedback({ kind, children, retry }: {
  kind: 'loading' | 'empty' | 'error';
  children?: ReactNode;
  retry?: () => void;
}) {
  const t = useText();
  return (
    <div role={kind === 'error' ? 'alert' : 'status'} aria-busy={kind === 'loading' || undefined}
      className="flex flex-wrap items-center gap-2 rounded-md border border-border bg-card p-3 text-sm">
      {kind === 'loading' && <LoaderCircle aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />}
      {kind === 'error' && <AlertCircle aria-hidden="true" className="size-4 shrink-0 text-crimson" />}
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
