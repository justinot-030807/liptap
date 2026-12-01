import { BookOpen, Check, Pencil, Search, Swords } from 'lucide-react';
import { JUDGE_PERSONAS, JUDGES, PEN_PREP, PEN_PREP_LIMIT } from '@/data/battle';
import type { BattlePrepChoice, BattleSetup } from '@/types/game';
import { Button } from '@/components/ui/Button';
import { ContextTip } from '@/components/ui/ContextTip';
import { useText } from '@/i18n';

const PREP_CHOICES = ['research', 'scheme', 'rebuttals'] as const;
const PREP_ICONS = { research: Search, scheme: Pencil, rebuttals: Swords };

export function JudgePanel({ ids }: { ids: BattleSetup['judgeIds'] }) {
  const t = useText();
  return (
    <section aria-label={t('judges')} className="min-w-0 space-y-2">
      <div className="flex flex-wrap items-center gap-x-2">
        <h3 className="font-game text-xl font-bold">{t('judges')}</h3>
        <ContextTip topic={t('judges')}>{t('tipJudges')}</ContextTip>
      </div>
      <ul className="divide-y divide-border border-y border-border sm:grid sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {ids.map((id, index) => {
          const judge = JUDGES.find((entry) => entry.id === id) ?? JUDGES[index]!;
          return (
            <li key={index} className="min-w-0 space-y-0.5 px-2 py-2">
              <p className="font-game font-bold">{judge.name} <span className="font-normal text-teal">· {JUDGE_PERSONAS[judge.persona]}</span></p>
              <p className="text-sm leading-snug text-muted-foreground">{judge.description}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function PenGamePrep({
  setup,
  onSpend,
  onEnter,
}: {
  setup: BattleSetup;
  onSpend: (choice: BattlePrepChoice) => void;
  onEnter: () => void;
}) {
  const t = useText();
  const prepared = setup.penPrep ?? [];
  const remaining = PEN_PREP_LIMIT - prepared.length;
  return (
    <div className="game-case min-w-0 space-y-4 p-3 sm:p-4">
      <section aria-labelledby="pen-prep-title" className="min-w-0 border-2 border-border bg-secondary/35">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-border bg-secondary px-3 py-2 sm:px-4">
          <h3 id="pen-prep-title" className="flex items-center gap-2 font-game text-2xl font-bold">
            <BookOpen aria-hidden="true" className="size-5 shrink-0 text-teal" />
            {t('prep')}
          </h3>
          <p className="font-game text-base tabular-nums text-teal" role="status">
            {t('prepDays', { remaining, total: PEN_PREP_LIMIT })}
          </p>
        </header>
        <div className="space-y-3 px-3 py-3 sm:px-4">
          <p className="text-sm text-muted-foreground">{t('prepHint')}</p>
          <ul className="divide-y divide-border border-y border-border">
            {PREP_CHOICES.map((choice) => {
              const prep = PEN_PREP[choice];
              const done = prepared.includes(choice);
              const Icon = PREP_ICONS[choice];
              return (
                <li key={choice} className="flex min-w-0 flex-wrap items-center justify-between gap-2 py-2">
                  <div className="flex min-w-0 flex-1 items-start gap-2">
                    <Icon aria-hidden="true" className="mt-1 size-4 shrink-0 text-teal" />
                    <div>
                      <p className="font-game text-base font-bold">{prep.name}</p>
                      <p className="text-sm leading-snug text-muted-foreground">Round {prep.round} · {prep.effect}</p>
                    </div>
                  </div>
                  {done ? (
                    <span className="inline-flex min-h-11 items-center gap-1.5 px-2 font-game text-sm font-bold text-teal">
                      <Check aria-hidden="true" className="size-4" /> {t('prepared')}
                    </span>
                  ) : (
                    <Button variant="outline" className="min-h-11 shrink-0" onClick={() => onSpend(choice)}
                      aria-label={t('spendDayFor', { activity: prep.name })} disabled={remaining === 0}>
                      {t('spendDay')}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </section>
      <JudgePanel ids={setup.judgeIds} />
      <Button className="w-full sm:w-auto" onClick={onEnter} data-guide-target="enter-stage">
        {t(prepared.length ? 'startRound' : 'enterStage')}
      </Button>
    </div>
  );
}
