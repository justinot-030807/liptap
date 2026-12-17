import { Check } from 'lucide-react';
import { JUDGE_PERSONAS, JUDGES, PEN_PREP, PEN_PREP_LIMIT } from '@/data/battle';
import type { BattlePrepChoice, BattleSetup } from '@/types/game';
import { Button } from '@/components/ui/Button';
import { ContextTip } from '@/components/ui/ContextTip';
import { PixelIcon } from '@/sprites';
import { useText } from '@/i18n';

const PREP_CHOICES = ['research', 'scheme', 'rebuttals'] as const;
const PREP_ICONS = { research: 'log', scheme: 'build', rebuttals: 'battle' } as const;

export function JudgePanel({ ids }: { ids: BattleSetup['judgeIds'] }) {
  const t = useText();
  return (
    <section aria-label={t('judges')} className="min-w-0 space-y-2">
      <div className="flex flex-wrap items-center gap-x-2">
        <PixelIcon name="star" size={16} />
        <h3 className="font-game text-lg font-bold text-[#2a1d15] sm:text-xl">{t('judges')}</h3>
        <ContextTip topic={t('judges')}>{t('tipJudges')}</ContextTip>
      </div>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {ids.map((id, index) => {
          const judge = JUDGES.find((entry) => entry.id === id) ?? JUDGES[index]!;
          return (
            <li
              key={index}
              className="min-w-0 space-y-0.5 rounded border-2 border-[#2a1d15] bg-[#f6efd9] px-2.5 py-2 shadow-[inset_0_2px_0_rgba(255,255,255,0.65)]"
            >
              <p className="font-game text-sm font-bold text-[#2a1d15]">
                {judge.name}{' '}
                <span className="font-semibold text-[#0e5a50]">· {JUDGE_PERSONAS[judge.persona]}</span>
              </p>
              <p className="text-xs leading-snug text-[#5a452e]">{judge.description}</p>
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
    <div className="min-w-0 space-y-4 rounded border-2 border-[#2a1d15] bg-[#fffdf5] p-3 shadow-[inset_0_2px_0_rgba(255,255,255,0.85),0_3px_0_#2a1d15] sm:p-4">
      <section
        aria-labelledby="pen-prep-title"
        className="min-w-0 overflow-hidden rounded border-2 border-[#2a1d15] bg-[#f6efd9]"
      >
        <header className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#2a1d15] bg-[#12645a] px-3 py-2 text-[#fffdf5] shadow-[inset_0_2px_0_#2c9e90] sm:px-4">
          <h3 id="pen-prep-title" className="flex items-center gap-2 font-game text-xl font-bold sm:text-2xl">
            <PixelIcon name="log" size={18} />
            {t('prep')}
          </h3>
          <p
            className="rounded border border-[#2a1d15] bg-[#fffdf5] px-2 py-0.5 font-game text-sm font-bold tabular-nums text-[#0e5a50]"
            role="status"
          >
            {t('prepDays', { remaining, total: PEN_PREP_LIMIT })}
          </p>
        </header>
        <div className="space-y-3 px-3 py-3 sm:px-4">
          <p className="text-sm text-[#5a452e]">{t('prepHint')}</p>
          <ul className="space-y-2">
            {PREP_CHOICES.map((choice) => {
              const prep = PEN_PREP[choice];
              const done = prepared.includes(choice);
              const icon = PREP_ICONS[choice];
              return (
                <li
                  key={choice}
                  className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded border-2 border-[#2a1d15] bg-[#fffdf5] px-2.5 py-2 shadow-[inset_0_2px_0_rgba(255,255,255,0.7)]"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-2">
                    <span className="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded border border-[#2a1d15] bg-[#f6efd9]">
                      <PixelIcon name={icon} size={16} />
                    </span>
                    <div className="min-w-0">
                      <p className="font-game text-base font-bold text-[#2a1d15]">{prep.name}</p>
                      <p className="text-xs leading-snug text-[#5a452e] sm:text-sm">
                        Round {prep.round} · {prep.effect}
                      </p>
                    </div>
                  </div>
                  {done ? (
                    <span className="inline-flex min-h-11 items-center gap-1.5 rounded border-2 border-[#2a1d15] bg-[#e0f3ec] px-2.5 font-game text-sm font-bold text-[#0e5a50]">
                      <Check aria-hidden="true" className="size-4" /> {t('prepared')}
                    </span>
                  ) : (
                    <Button
                      variant="outline"
                      className="min-h-11 shrink-0 border-2 border-[#2a1d15] bg-[#ffbe2e] px-3 font-bold text-[#2a1d15] shadow-[inset_0_2px_0_#ffe499,inset_0_-2px_0_#c9830c,0_2px_0_#2a1d15] hover:bg-[#ffc94d]"
                      onClick={() => onSpend(choice)}
                      aria-label={t('spendDayFor', { activity: prep.name })}
                      disabled={remaining === 0}
                    >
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
      <Button
        className="min-h-12 w-full border-2 border-[#2a1d15] bg-[#12645a] px-5 text-base font-bold text-[#fffdf5] shadow-[inset_0_2px_0_#2c9e90,inset_0_-2px_0_#0a4039,0_3px_0_#2a1d15] hover:bg-[#157569] sm:w-auto"
        onClick={onEnter}
        data-guide-target="enter-stage"
      >
        <PixelIcon name="mic" size={16} />
        {t(prepared.length ? 'startRound' : 'enterStage')}
      </Button>
    </div>
  );
}
