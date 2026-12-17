// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeAll, expect, it, vi } from 'vitest';
import { App } from '@/App';
import { useGame } from '@/engine';
import { INTERFACE_SETTINGS_KEY, useInterfaceSettings } from '@/i18n';

beforeAll(async () => {
  await Promise.all([
    import('@/GameSession'),
    import('@/components/roster/RosterView'),
    import('@/components/battle/BattleHub'),
    import('@/components/battle/BattleStage'),
    import('@/audio/AudioRuntime'),
  ]);
}, 120_000);

it('resumes the Host guide and completes it through the actual game controls', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal('requestAnimationFrame', undefined);
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  const canvas = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  localStorage.clear();
  useGame.setState({ state: null, feed: [] });
  useInterfaceSettings.setState({ language: 'en', tutorials: {} });
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  const button = (name: string) => [...container.querySelectorAll('button')].find((entry) =>
    !entry.disabled && (entry.getAttribute('aria-label') === name || entry.textContent?.trim().startsWith(name)));
  const click = async (target: HTMLButtonElement | null | undefined, opensLazyScreen = false) => {
    expect(target).toBeTruthy();
    await act(async () => target!.click());
    if (opensLazyScreen) await act(async () => vi.dynamicImportSettled());
  };
  const target = (id: string) => container.querySelector<HTMLButtonElement>(`[data-guide-target="${id}"]:not(:disabled)`);
  const guide = () => container.querySelector('.tutorial-guide');

  try {
    await act(async () => root.render(<App />));
    await click(button('New Career'), true);
    await click(button('Launch label with'), true);
    expect(guide()?.textContent).toContain('Start a drill');
    expect(container.querySelector('.tutorial-host')?.getAttribute('src')).toMatch(/cast\/host\.png$/);

    await click(target('desk'));
    await click(target('train'));
    expect(useGame.getState().state?.training.active).toHaveLength(1);
    expect(guide()?.textContent).toContain('Run the clock');

    await click(button('Skip guide'));
    expect(guide()).toBeNull();
    const savedGuide = () => JSON.parse(localStorage.getItem(INTERFACE_SETTINGS_KEY)!).tutorials;
    expect(Object.values(savedGuide())).toEqual([{ step: 1, skipped: true }]);
    await click(button('Settings'));
    await click(button('Resume guide'));
    expect(guide()?.textContent).toContain('Run the clock');
    await click(target('clock'));
    expect(useGame.getState().state?.clock.paused).toBe(false);
    expect(guide()?.textContent).toContain('Sign a free agent');

    await click(target('roster'), true);
    await click(target('scout'));
    await click(target('sign'));
    expect(useGame.getState().state?.rosterOrder).toHaveLength(2);
    expect(guide()?.textContent).toContain('Book your first showcase');

    await click(target('battle'), true);
    await click(target('book'), true);
    expect(guide()?.textContent).toContain('Pick a tactic');
    await click(target('enter-stage'));
    expect(target('tactic')?.getAttribute('aria-keyshortcuts')).toBe('1');
    await act(async () => target('tactic')!.dispatchEvent(new KeyboardEvent('keydown', { key: '1', bubbles: true })));
    expect(useGame.getState().state?.battles.live?.phase).toBe('round_playing');
    expect(guide()?.textContent).toContain('You’re ready for the stage');
    expect(Object.values(savedGuide())).toEqual([{ step: 5, skipped: false }]);
  } finally {
    await act(async () => {
      root.unmount();
      await vi.dynamicImportSettled();
    });
    container.remove();
    localStorage.clear();
    canvas.mockRestore();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
}, 60_000);
