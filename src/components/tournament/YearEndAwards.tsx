import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { CAST_ART, VENUE_ART, uiBorderImageStyle } from '@/assets/artManifest';
import { audioEngine } from '@/audio';
import { Button, Modal } from '@/components/ui';
import { AWARD_CATEGORIES, YEAR_END_AWARDS } from '@/data/career';
import { formatPeso } from '@/lib/utils';
import { useText } from '@/i18n';
import { McPortrait, TrophySprite } from '@/sprites';
import type { CareerProgress } from '@/types/game';

const confettiColors = ['bg-primary', 'bg-cream', 'bg-teal', 'bg-crimson'];

export function YearEndAwards({ career, year, reducedMotion, onClose }: {
  career: CareerProgress;
  year: number;
  reducedMotion: boolean;
  onClose: () => void;
}) {
  const t = useText();
  const [step, setStep] = useState(0);
  const category = AWARD_CATEGORIES[step]!;
  const award = YEAR_END_AWARDS[category];
  const entries = career.hallOfFame.filter((entry) => entry.year === year &&
    entry.generation === career.generation && entry.kind !== 'isabuhay');
  const entry = entries.find((item) => item.kind === category);
  const isLast = step === AWARD_CATEGORIES.length - 1;
  const total = entries.reduce((sum, item) => sum + item.prize, 0);

  useEffect(() => {
    if (entry) audioEngine.playSfx(step === 0 ? 'trophy' : 'great');
  }, [step, Boolean(entry)]);

  return (
    <Modal
      open
      size="full"
      onClose={onClose}
      title={`Year ${year} Awards`}
      description={total > 0 ? `${formatPeso(total)} in prizes for your label` : 'Season honours'}
      className="[&>div:first-child>button]:size-11 [&>div:nth-child(2)]:bg-background"
      footer={(
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-2">
          <Button variant="outline" onClick={() => setStep(step - 1)} disabled={step === 0}>
            <ArrowLeft aria-hidden="true" /> Previous
          </Button>
          <span className="font-game text-sm tabular-nums">{step + 1} / {AWARD_CATEGORIES.length}</span>
          <Button onClick={() => isLast ? onClose() : setStep(step + 1)}>
            {isLast ? 'Close Ceremony' : 'Next Award'} <ArrowRight aria-hidden="true" />
          </Button>
        </div>
      )}
    >
      <section
        className="relative mx-auto flex min-h-full max-w-5xl flex-col items-center justify-center overflow-hidden rounded-md border-2 border-ink bg-teal px-3 py-6 sm:px-8 sm:py-10"
        aria-label="Awards stage"
      >
        <img src={VENUE_ART.arena} alt="" className="pixel absolute inset-0 h-full w-full object-cover object-center" />
        <div className="pointer-events-none absolute inset-0 bg-ink/25" aria-hidden="true" />
        {entry && !reducedMotion && (
          <div key={category} aria-hidden="true" className="pointer-events-none absolute inset-0 motion-reduce:hidden">
            {Array.from({ length: 28 }, (_, index) => (
              <i
                key={index}
                className={`absolute size-1.5 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-12 motion-safe:duration-400 ${confettiColors[index % confettiColors.length]}`}
                style={{ left: `${(index * 41 + 7) % 99}%`, top: `${4 + (index * 19 % 49)}%`, rotate: `${index * 23}deg` }}
              />
            ))}
          </div>
        )}
        <div className="relative flex w-full max-w-2xl flex-col items-center">
          <img
            src={CAST_ART.host}
            alt="Anygma — Battle Host"
            className="pixel z-10 size-16 object-contain drop-shadow-md sm:size-24"
          />
          <span className="relative z-20 -mt-1 mb-1 rounded border border-ink bg-[#fff3d1] px-2 py-0.5 font-game text-xs font-bold leading-none text-[#824505] shadow-[0_1px_0_var(--ink)]">
            {t('host')}
          </span>
          <div className="w-full border-8 border-transparent bg-card p-3 text-center sm:p-5" style={uiBorderImageStyle('panelCreamOrnate', 1)}>
            <div aria-live="polite" aria-atomic="true">
              <h3 className="font-game text-2xl leading-tight font-bold text-teal sm:text-4xl">{award.name}</h3>
              {entry ? (
                <>
                  <div className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-2">
                    {entry.honorees.map((mc, index) => (
                      <figure key={index} className="flex w-28 flex-col items-center gap-1">
                        <div className="overflow-hidden rounded-sm border-2 border-teal">
                          <McPortrait appearance={mc.appearance} anim="hype" scale={1.25} />
                        </div>
                        <figcaption className="font-game text-base leading-tight font-semibold [overflow-wrap:anywhere]">{mc.name}</figcaption>
                      </figure>
                    ))}
                  </div>
                  <p className="mx-auto mt-3 max-w-lg text-sm [overflow-wrap:anywhere]">{entry.citation}</p>
                  <div className="mt-2 inline-flex items-center gap-2 font-game text-lg font-bold text-teal">
                    <TrophySprite sprite="mic_gold" scale={1} /> {formatPeso(entry.prize)} awarded
                  </div>
                </>
              ) : (
                <div className="mt-4 space-y-1">
                  <p className="font-game text-lg font-semibold">No honoree this year</p>
                  <p className="text-sm text-muted-foreground">{award.eligibility}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </Modal>
  );
}
