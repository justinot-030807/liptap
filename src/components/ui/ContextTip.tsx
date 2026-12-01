import type { ReactNode } from 'react';
import { useText } from '@/i18n';

export function ContextTip({ topic, children }: { topic: string; children: ReactNode }) {
  const t = useText();
  return (
    <details className="context-tip">
      <summary aria-label={t('tipLabel', { topic })}><span aria-hidden="true">?</span></summary>
      <p className="text-sm text-foreground">{children}</p>
    </details>
  );
}
