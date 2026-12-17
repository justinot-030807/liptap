import { useContext, useEffect, useRef, useState } from 'react';
import { ArrowRight, MessageSquare } from 'lucide-react';
import { CAST_ART, uiBorderImageStyle } from '@/assets/artManifest';
import { Button, Modal } from '@/components/ui';
import { getMcById, useGame } from '@/engine';
import {
  formatWeeklyEventText,
  getWeeklyEventDefinition,
  type EventOutcome,
} from '@/engine/events';
import { formatPeso } from '@/lib/utils';
import { McPortrait } from '@/sprites/McPortrait';
import { DossierNavigation } from './DossierNavigation';

const CHIP_TONES = {
  up: 'border-teal bg-teal text-cream',
  down: 'border-crimson bg-crimson text-cream',
  neutral: 'border-border bg-secondary text-foreground',
} as const;

export function WeeklyEventDialog({ blocked }: { blocked: boolean }) {
  const state = useGame((store) => store.state);
  const openDossier = useContext(DossierNavigation).open;
  const [dismissedId, setDismissedId] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<EventOutcome | null>(null);
  const [error, setError] = useState('');
  const resultRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (outcome) resultRef.current?.focus();
  }, [outcome]);

  const event = state?.world.pendingEvent;
  const definition = event ? getWeeklyEventDefinition(event.definitionId) : undefined;
  if (!state || (!outcome && (!event || !definition))) return null;

  const subjectId = outcome?.mcId ?? event?.mcId;
  const subject = subjectId ? getMcById(state, subjectId) : undefined;
  const title = outcome?.title ?? (event && definition ? formatWeeklyEventText(state, event, definition.title) : '');
  const speech = outcome?.message ?? (event && definition ? formatWeeklyEventText(state, event, definition.speech) : '');

  function close() {
    if (outcome) setOutcome(null);
    else if (event) setDismissedId(event.id);
    setError('');
  }

  return (
    <>
      {event && dismissedId === event.id && !blocked && (
        <Button variant="teal" className="mb-3" onClick={() => setDismissedId(null)}>
          <MessageSquare aria-hidden="true" />
          Resume weekly event
        </Button>
      )}
      <Modal
        open={!blocked && (Boolean(outcome) || Boolean(event && event.id !== dismissedId))}
        onClose={close}
        title={title}
        size="md"
        className="[&>div:first-child>button]:size-11"
      >
        <div aria-live={outcome ? 'polite' : undefined} className="space-y-4">
          <div className="grid grid-cols-[3.5rem_minmax(0,1fr)] items-start gap-3 sm:grid-cols-[4.5rem_minmax(0,1fr)]">
            <div className="flex aspect-square items-center justify-center overflow-hidden rounded-md border-2 border-border bg-secondary">
              {subject ? (
                <McPortrait mcId={subject.id} appearance={subject.appearance} scale={1.5} />
              ) : (
                <img src={CAST_ART.host} alt="" className="pixel h-full w-full object-contain" />
              )}
            </div>
            <div className="relative rounded-md border-2 border-border bg-card px-3 py-2.5 before:absolute before:-left-1.5 before:top-4 before:size-2 before:-rotate-45 before:border-l-2 before:border-t-2 before:border-border before:bg-card">
              <p
                ref={outcome ? resultRef : undefined}
                tabIndex={outcome ? -1 : undefined}
                className="text-sm leading-relaxed text-foreground [overflow-wrap:anywhere]"
              >
                {speech}
              </p>
            </div>
          </div>

          {outcome ? (
            <>
              {outcome.chips.length > 0 && (
                <ul aria-label="Stat changes" className="flex flex-wrap gap-2 pl-0">
                  {outcome.chips.map((chip) => (
                    <li
                      key={chip.label}
                      className={`rounded-sm border px-2.5 py-1.5 font-game text-sm font-semibold ${CHIP_TONES[chip.tone]} ${
                        state.settings.reducedMotion ? '' : 'motion-safe:animate-in motion-safe:slide-in-from-bottom-2 motion-safe:fade-in motion-safe:duration-300'
                      }`}
                    >
                      {chip.label}
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex flex-wrap justify-end gap-2">
                {openDossier && subject?.status === 'signed' && (
                  <Button variant="outline" onClick={() => { close(); openDossier(subject.id); }}>
                    View MC dossier
                  </Button>
                )}
                <Button onClick={close}>Continue</Button>
              </div>
            </>
          ) : (
            <div className="space-y-2">
              {definition?.choices.map((choice, index) => (
                <Button
                  key={choice.label}
                  variant={index === 0 ? 'primary' : 'outline'}
                  className="min-h-12 w-full min-w-0 justify-between gap-3 px-3 text-left"
                  onClick={() => {
                    if (!event) return;
                    const result = useGame.getState().actions.resolveWeeklyEvent(event.id, index);
                    if (result.ok) {
                      setOutcome(result.value);
                      setError('');
                    } else setError(result.message);
                  }}
                >
                  <span className="min-w-0 [overflow-wrap:anywhere]">{choice.label}</span>
                  <span className="flex shrink-0 items-center gap-2 text-sm">
                    {choice.effect.cash !== undefined && choice.effect.cash < 0 && formatPeso(-choice.effect.cash)}
                    <ArrowRight aria-hidden="true" />
                  </span>
                </Button>
              ))}
              {error && (
                <p
                  role="alert"
                  className="paper-frame bg-card p-2 text-sm text-crimson"
                  style={uiBorderImageStyle('panelCream', 1)}
                >
                  {error}
                </p>
              )}
            </div>
          )}
        </div>
      </Modal>
    </>
  );
}
