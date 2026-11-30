import { useState } from 'react';
import { FileText } from 'lucide-react';
import { Button, Modal } from '@/components/ui';
import { formatGameDate } from '@/components/ui/gameLabels';
import { useGame } from '@/engine';
import { getRenewalTerms, type RenewalChoice } from '@/engine/contracts';
import { formatPeso } from '@/lib/utils';
import type { GameState, MC } from '@/types/game';

export function ContractPanel({ state, mc }: { state: GameState; mc: MC }) {
  const [open, setOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const terms = getRenewalTerms(state, mc);
  const contract = mc.contract;
  if (!terms || !contract) return null;

  const { weeksLeft, reason, salaryAsk, fullTerm, counterSalary, counterTerm } = terms;

  const makeOffer = (choice: RenewalChoice) => {
    const result = useGame.getState().actions.renewContract(mc.id, choice);
    if (result.ok) setOpen(false);
    setFeedback({
      ok: result.ok,
      message: result.ok ? 'Kontrata signed. Tuloy ang laban.' : result.message,
    });
  };

  return (
    <section aria-label="MC contract" className="rounded-md border border-border bg-secondary/35 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-game text-base font-bold">Contract</h3>
          <p className="text-sm tabular-nums">
            {formatPeso(contract.salary)}/wk · {contract.lengthWeeks}-week term · {Math.round(contract.revenueShare * 100)}% share
          </p>
          <p className={`text-xs ${reason ? 'font-semibold text-crimson' : 'text-muted-foreground'}`}>
            {weeksLeft > 0 ? `${weeksLeft} weeks left` : 'Contract expired'}
            {reason === 'raise' ? ' · Raise requested' : ''}
          </p>
          <p className="text-xs text-muted-foreground">Signed {formatGameDate(contract.signedOn)}</p>
        </div>
        {reason && (
          <Button variant="outline" onClick={() => { setFeedback(null); setOpen(true); }}>
            <FileText aria-hidden="true" />
            Negotiate
          </Button>
        )}
      </div>
      {feedback?.ok && <p role="status" className="mt-2 text-sm text-teal">{feedback.message}</p>}

      <Modal
        open={open && Boolean(reason)}
        onClose={() => { setOpen(false); setFeedback(null); }}
        title={`Renew ${mc.stageName}’s contract`}
        size="sm"
        className="[&>div:first-child>button]:size-11"
      >
        <div className="space-y-3">
          <p className="rounded-md border border-border bg-card p-3 text-sm">
            {reason === 'raise' ? '“May ambag na ako sa wins. Pwede bang usapan ulit ang sweldo?”' : '“Tapos na halos ang deal. Anong alok mo para sa susunod?”'}
          </p>
          <p className="text-sm text-muted-foreground">The new rate starts this week. The revenue share stays at {Math.round(contract.revenueShare * 100)}%.</p>
          <Button className="min-h-12 w-full flex-wrap justify-between" onClick={() => makeOffer('accept')}>
            Accept asking salary <span className="tabular-nums">{formatPeso(salaryAsk)}/wk · {fullTerm} weeks</span>
          </Button>
          <Button variant="outline" className="min-h-12 w-full flex-wrap justify-between" onClick={() => makeOffer('counter')}>
            Make a counteroffer <span className="tabular-nums">{formatPeso(counterSalary)}/wk · {counterTerm} weeks</span>
          </Button>
          {feedback && !feedback.ok && <p role="alert" className="text-sm text-crimson">{feedback.message}</p>}
        </div>
      </Modal>
    </section>
  );
}
