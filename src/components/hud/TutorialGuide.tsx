import { usePageVisible } from '@/lib/pageActivity';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CAST_ART } from '@/assets/artManifest';
import type { GameState } from '@/types/game';
import { FIRST_TUTORIAL_STEP, updateTutorial, useInterfaceSettings, useText } from '@/i18n';
import { Button } from '@/components/ui/Button';

const lessons = [
  { title: 'tutorialDrill', body: 'tutorialDrillText', targets: ['train', 'desk', 'studio'] },
  { title: 'tutorialClock', body: 'tutorialClockText', targets: ['clock'] },
  { title: 'tutorialSign', body: 'tutorialSignText', targets: ['sign', 'scout', 'roster'] },
  { title: 'tutorialBook', body: 'tutorialBookText', targets: ['book', 'battle'] },
  { title: 'tutorialTactic', body: 'tutorialTacticText', targets: ['tactic', 'enter-stage', 'battle'] },
] as const;

function careerKey(state: GameState) {
  return state.meta.saveId + ':' + state.meta.createdAt;
}

export function useGuideSettings(state: GameState | null | undefined) {
  const career = state ? careerKey(state) : '';
  const guide = useInterfaceSettings((settings) => settings.tutorials[career] ?? FIRST_TUTORIAL_STEP);
  return { career, guide, finished: guide.step >= lessons.length };
}

function reachedLessons(state: GameState) {
  const live = state.battles.live;
  const showcase = state.battles.history.some((id) => {
    const result = state.battles.results[id];
    return result && !result.setup.tournamentInstanceId;
  });
  return [
    state.training.active.length > 0 || Object.keys(state.training.lastDrillByMc).length > 0,
    !state.clock.paused || state.clock.totalTicks > 0,
    state.rosterOrder.length > 1 || state.finances.ledger.some(({ kind }) => kind === 'signing'),
    showcase || Boolean(live && !live.setup.tournamentInstanceId),
    showcase || Boolean(live && !live.setup.tournamentInstanceId && live.rounds.length > 0),
  ];
}

interface Spotlight {
  target: HTMLElement;
  root: HTMLElement;
  left: number;
  top: number;
  width: number;
  height: number;
}

function findTarget(targets: readonly string[]) {
  const dialog = Array.from(document.querySelectorAll<HTMLDialogElement>('dialog[open]')).at(-1);
  const root = dialog ?? document.body;
  for (const name of targets) {
    const candidates = root.querySelectorAll<HTMLElement>('[data-guide-target="' + name + '"]:not(:disabled)');
    for (const target of candidates) {
      // The responsive HUD has separate desktop and mobile navigation buttons.
      if (target.getClientRects().length) return { target, root };
    }
  }
  return null;
}

export function TutorialGuide({ state }: { state: GameState }) {
  const t = useText();
  const visible = usePageVisible();
  const { career, guide, finished } = useGuideSettings(state);
  const lesson = lessons[guide.step];
  const [spotlight, setSpotlight] = useState<Spotlight | null>(null);

  useEffect(() => {
    if (finished) return;
    const reached = reachedLessons(state);
    let step = guide.step;
    while (reached[step]) step += 1;
    if (step !== guide.step) updateTutorial(career, { step });
  }, [career, finished, guide.step, state]);

  useEffect(() => {
    if (!visible || !lesson || guide.skipped || !window.requestAnimationFrame) return;
    const view = window;
    const page = document;
    let disposed = false;
    let frame = 0;
    const targets = lesson.targets;
    const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(queue);
    let observed: HTMLElement | undefined;

    function update() {
      const match = findTarget(targets);
      if (match?.target !== observed) {
        resize?.disconnect();
        observed = match?.target;
        if (observed) resize?.observe(observed);
      }
      if (!match) {
        setSpotlight(null);
        return;
      }
      const { left, top, right, bottom, width, height } = match.target.getBoundingClientRect();
      const hud = document.querySelector('header.game-hud');
      const hudBottom = match.target.closest('header.game-hud, dialog') ? 0
        : hud && getComputedStyle(hud).position === 'sticky' ? hud.getBoundingClientRect().bottom : 0;
      const navTop = match.target.closest('nav, dialog') ? window.innerHeight
        : document.querySelector('.hud-mobile-nav')?.getBoundingClientRect().top || window.innerHeight;
      const visible = width > 0 && height > 0 && left >= 0 && right <= window.innerWidth &&
        top >= hudBottom && bottom <= navTop;
      setSpotlight((previous) => {
        if (!visible) return null;
        if (previous?.target === match.target && previous.left === left && previous.top === top &&
            previous.width === width && previous.height === height) return previous;
        return { ...match, left, top, width, height };
      });
    }

    function queue() {
      if (disposed) return;
      view.cancelAnimationFrame(frame);
      if (!page.hidden) frame = view.requestAnimationFrame(update);
    }

    const observer = new MutationObserver(queue);
    observer.observe(document.body, {
      childList: true, subtree: true, attributes: true, attributeFilter: ['open', 'disabled', 'data-guide-target'],
    });
    window.addEventListener('resize', queue);
    window.addEventListener('scroll', queue, true);
    queue();
    return () => {
      disposed = true;
      view.cancelAnimationFrame(frame);
      observer.disconnect();
      resize?.disconnect();
      window.removeEventListener('resize', queue);
      window.removeEventListener('scroll', queue, true);
    };
  }, [lesson, guide.skipped, visible]);

  if (guide.skipped) return null;

  const showTarget = () => {
    if (!lesson) return;
    const match = findTarget(lesson.targets);
    if (!match) return;
    const focusTarget = match.target.matches('button, [tabindex]')
      ? match.target : match.target.querySelector<HTMLElement>('button:not(:disabled)');
    (focusTarget ?? match.target).scrollIntoView?.({ block: 'center', inline: 'nearest' });
    focusTarget?.focus({ preventScroll: true });
  };

  return (
    <aside className="tutorial-guide" aria-label={t('tutorial')}>
      <img src={CAST_ART.host} alt="Anygma — Battle Host" width={48} height={56} className="pixelated tutorial-host" />
      <div className="min-w-0">
        <p className="font-game font-semibold text-teal">{t('host')} {lesson && <span className="text-muted-foreground">· {t('guideProgress', { step: guide.step + 1, total: lessons.length })}</span>}</p>
        <div aria-live="polite" aria-atomic="true">
          <h2 className="font-game text-xl font-bold leading-tight">{t(lesson?.title ?? 'tutorialDone')}</h2>
          <p className="text-sm text-foreground">{t(lesson?.body ?? 'tutorialDoneText')}</p>
        </div>
      </div>
      <div className="tutorial-controls">
        {lesson && <Button size="xs" variant="outline" onClick={showTarget}>{t('showTarget')}</Button>}
        <Button size="xs" variant="ghost" onClick={() => updateTutorial(career, { skipped: true })}>
          {t(finished ? 'done' : 'skipGuide')}
        </Button>
      </div>
      {lesson && spotlight && createPortal(
        <div aria-hidden="true" className="guide-spotlight" style={{
          left: spotlight.left, top: spotlight.top, width: spotlight.width, height: spotlight.height,
        }}>
          <span className="guide-arrow" data-below={spotlight.top < 42 || undefined} />
        </div>,
        spotlight.root,
      )}
    </aside>
  );
}
