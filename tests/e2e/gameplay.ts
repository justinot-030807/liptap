import type { Locator, Page } from '@playwright/test';
import { DEFAULT_STARTER } from '../../src/data/defaultStarter';
import { slotKey } from '../../src/engine/saveKeys';
import type { SaveFile, SaveSlotId } from '../../src/types/game';
import { expect, getPendingImageUrls, getPendingRequestUrls } from './fixtures';

export const starter = DEFAULT_STARTER.stageName;
type AdvanceTime = (milliseconds: number) => Promise<void>;
const virtualClockPages = new WeakSet<Page>();

export function heading(page: Page, name: string) {
  return page.getByRole('heading', { name, exact: true });
}

export async function expectScreen(page: Page, marker: Locator, name: string) {
  await expect(marker, `${name} is displayed`).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const { scrollWidth, width } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    width: window.innerWidth,
  }));
  expect(width, `${name} uses the configured CSS viewport`).toBe(page.viewportSize()?.width);
  expect(scrollWidth, `${name} fits within ${width}px`).toBeLessThanOrEqual(width);
}

export async function expectFitsViewportHeight(page: Page, name: string) {
  const { scrollHeight, height } = await page.evaluate(() => ({
    scrollHeight: document.documentElement.scrollHeight,
    height: window.innerHeight,
  }));
  expect(height, `${name} uses the configured CSS viewport height`).toBe(page.viewportSize()?.height);
  expect(scrollHeight, `${name} fits within ${height}px height`).toBeLessThanOrEqual(height);
}

export async function expectWithinViewport(control: Locator, name: string) {
  const viewport = control.page().viewportSize();
  expect(viewport, `${name} has a configured viewport`).not.toBeNull();
  await expect(control, `${name} is visible`).toBeVisible();
  const box = await control.boundingBox();
  expect(box, `${name} has layout bounds`).not.toBeNull();
  expect(box!.y, `${name} top edge is inside viewport`).toBeGreaterThanOrEqual(0);
  expect(box!.y + box!.height, `${name} bottom edge is inside viewport`).toBeLessThanOrEqual(viewport!.height);
  expect(box!.x, `${name} left edge is inside viewport`).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width, `${name} right edge is inside viewport`).toBeLessThanOrEqual(viewport!.width);
  const clipped = await control.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    for (let parent = element.parentElement; parent; parent = parent.parentElement) {
      const style = getComputedStyle(parent);
      if (!/(auto|scroll|hidden|clip)/.test(style.overflowY)) continue;
      const parentRect = parent.getBoundingClientRect();
      if (parentRect.height <= 0) continue;
      if (rect.top < parentRect.top - 0.5 || rect.bottom > parentRect.bottom + 0.5) return true;
    }
    return false;
  });
  expect(clipped, `${name} is not clipped by an ancestor scroll container`).toBe(false);
}

export async function activate(control: Locator) {
  const touch = await control.page().evaluate(() => matchMedia('(pointer: coarse)').matches);
  if (touch) {
    await expect(control).toBeVisible();
    const box = await control.boundingBox();
    expect(box?.width, 'Touch target width').toBeGreaterThanOrEqual(44);
    expect(box?.height, 'Touch target height').toBeGreaterThanOrEqual(44);
    await control.tap();
  } else {
    await control.click();
  }
}

async function flushMacrotasks(page: Page, turns = 2) {
  // MessageChannel is not faked by `page.clock`, so React passive effects and image `onload`
  // handlers can flush without stalling on a paused virtual clock.
  await page.evaluate(async (count) => {
    for (let i = 0; i < count; i += 1) {
      await new Promise<void>((resolve) => {
        const channel = new MessageChannel();
        channel.port1.onmessage = () => resolve();
        channel.port2.postMessage(null);
      });
    }
  }, turns);
}

async function flushAnimationFrames(page: Page) {
  if (virtualClockPages.has(page)) {
    // Tick virtual time across two 16ms frames so `StudioFloor`'s queued rAF redraw runs.
    await page.clock.runFor(20);
    await page.clock.runFor(20);
    return;
  }
  await page.evaluate(
    () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  );
}

export async function waitForVisualAssets(page: Page) {
  for (let pass = 0; pass < 3; pass += 1) {
    await flushMacrotasks(page, 2);
    await expect.poll(() => getPendingRequestUrls(page), {
      message: 'In-flight asset requests finish before screenshot',
      timeout: 15_000,
      intervals: [25, 50, 100],
    }).toEqual([]);
    await expect.poll(() => getPendingImageUrls(page), {
      message: 'Detached canvas `new Image()` loads finish before screenshot',
      timeout: 15_000,
      intervals: [25, 50, 100],
    }).toEqual([]);
    await flushMacrotasks(page, 2);
    await page.evaluate(async () => {
      await document.fonts.ready;
      const images = [...document.images].filter((image) => image.loading !== 'lazy' && (image.currentSrc || image.src));
      await Promise.all(images.map((image) => image.decode()));
    });
    if (getPendingRequestUrls(page).length === 0 && (await getPendingImageUrls(page)).length === 0) break;
  }
  await flushAnimationFrames(page);
  await flushMacrotasks(page, 1);
  await page.evaluate(async () => {
    const images = [...document.images].filter((image) => image.loading !== 'lazy' && (image.currentSrc || image.src));
    await Promise.all(images.map((image) => image.decode()));
  });
}

export async function screenshot(page: Page, name: string) {
  await page.mouse.move(0, 0);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await waitForVisualAssets(page);
  await expect(page).toHaveScreenshot(`${name}.png`);
}

export async function openTitle(page: Page, path = './') {
  await page.goto(path);
  await expectScreen(page, heading(page, 'LIPTAP'), 'Title');
}

// On ?e2e pages, Playwright advances the app's normal timers in virtual time.
export async function openFastSim(page: Page) {
  await openTitle(page, './?e2e');
  const time = Date.parse('2026-01-01T00:00:00Z');
  await page.clock.install({ time });
  virtualClockPages.add(page);
  await page.clock.pauseAt(time + 1_000);
  return async (milliseconds: number) => {
    expect(new URL(page.url()).searchParams.has('e2e'), 'Fast simulation requires ?e2e').toBe(true);
    await page.clock.runFor(milliseconds);
  };
}

export async function openNewCareer(page: Page) {
  const launch = page.getByRole('button', { name: `Launch label with ${starter}`, exact: true });
  if (!(await launch.isVisible())) {
    await activate(page.getByRole('button', { name: 'New Career', exact: true }));
  }
  const dialog = page.getByRole('dialog', { name: 'New Career' });
  await expectScreen(page, dialog, 'New Career');
  await expect(page.getByLabel('Manager name', { exact: true })).toBeVisible();
  return dialog;
}

export async function openContinue(page: Page, minSaves = 1) {
  const button = page.getByRole('button', { name: /^Continue \(\d+\)$/ });
  await expect(button, 'Continue button is displayed').toBeVisible();
  await expect.poll(async () => {
    const text = (await button.textContent())?.trim() ?? '';
    const match = text.match(/^Continue \((\d+)\)$/);
    return match ? Number(match[1]) : -1;
  }, { message: `Continue lists at least ${minSaves} saved career(s)` }).toBeGreaterThanOrEqual(minSaves);
  await activate(button);
  const dialog = page.getByRole('dialog', { name: 'Saved Careers', exact: true });
  await expectScreen(page, dialog, 'Saved Careers');
  await expect(heading(page, 'Saved Careers')).toBeVisible();
  return dialog;
}

export async function launchCareer(page: Page) {
  await openNewCareer(page);
  await activate(page.getByRole('button', { name: `Launch label with ${starter}`, exact: true }));
  await expectScreen(page, heading(page, 'Studio Floor'), 'Studio');
  const skip = page.getByRole('button', { name: 'Skip guide', exact: true });
  await activate(skip);
  await expect(skip).toBeHidden();
}

export async function openTab(page: Page, button: RegExp, title: string) {
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  await activate(nav.getByRole('button', { name: button }));
  await expectScreen(page, heading(page, title), title);
}

export async function startDrill(page: Page) {
  await activate(page.getByRole('button', { name: 'Writing Desk Level 1', exact: true }));
  const drill = page.getByText('Multis Notebook', { exact: true });
  await expectScreen(page, drill, 'Writing Desk');
  const train = drill.locator('xpath=ancestor::div[.//button][1]').getByRole('button', { name: 'Train', exact: true });
  await activate(train);
  await expect(page.getByRole('progressbar', { name: `${starter} training progress` })).toBeVisible();
}

export async function finishDrill(page: Page, advanceTime: AdvanceTime) {
  const clock = page.getByRole('group', { name: 'Simulation speed' });
  await expect(clock.getByRole('button', { name: '2x', exact: true })).toHaveCount(0);
  await expect(clock.getByRole('button', { name: '3x', exact: true })).toHaveCount(0);
  const locked = clock.getByRole('button', { name: /Fast-forward locked/i });
  await expect(locked).toBeVisible();
  const pause = clock.getByRole('button', { name: 'Pause', exact: true });
  const oneX = clock.getByRole('button', { name: '1x', exact: true });
  const wasPaused = (await pause.getAttribute('aria-pressed')) === 'true';
  await activate(locked);
  await expect(page.getByRole('status').filter({ hasText: /Fast-Forward Locked/i }).first()).toBeVisible();
  await expect(pause).toHaveAttribute('aria-pressed', String(wasPaused));
  await expect(oneX).toHaveAttribute('aria-pressed', String(!wasPaused));
  await activate(oneX);
  // Multis Notebook takes six ticks. The 1x clock advances every 900ms while fast-forward is locked.
  await advanceTime(6 * 900);
  await activate(pause);
  await expect(page.getByRole('progressbar', { name: `${starter} training progress` })).toHaveCount(0);
}

export async function readSave(page: Page, slot: SaveSlotId): Promise<SaveFile> {
  const raw = await page.evaluate((key) => localStorage.getItem(key), slotKey(slot));
  expect(raw, `${slot} has a save file`).not.toBeNull();
  return JSON.parse(raw!);
}

export async function saveCareer(page: Page, slot: 'slot-1' | 'slot-2', advanceTime: AdvanceTime) {
  const name = 'Save & Load Career';
  await activate(page.getByRole('button', { name, exact: true }));
  const dialog = page.getByRole('dialog', { name });
  await expectScreen(page, dialog, name);
  await advanceTime(1); // Let the deferred save list populate.
  const card = dialog.getByText(`Save slot ${slot.at(-1)}`, { exact: true })
    .locator('xpath=ancestor::div[.//button][1]');
  await activate(card.getByRole('button', { name: 'Save', exact: true }));
  const { state } = await readSave(page, slot);
  await activate(dialog.getByRole('button', { name: 'Close', exact: true }));
  await expect(dialog).toBeHidden();
  return state;
}

export async function enterStage(page: Page) {
  const prep = page.getByRole('region', { name: 'Battle preparation' });
  await expectScreen(page, prep, 'Battle preparation');
  await activate(prep.getByRole('button', { name: 'Skip prep & choose a tactic', exact: true }));
  const stage = page.getByRole('region', { name: 'Live Battle Stage' });
  await expectScreen(page, stage, 'Battle Stage');
  return stage;
}

export async function playBattle(stage: Locator, playRound: () => Promise<void>) {
  const page = stage.page();
  await activate(stage.getByRole('button', { name: 'Manual timing', exact: true, pressed: true }));
  await expect(stage.getByRole('button', { name: 'Auto timing', exact: true })).toBeVisible();
  for (const round of [1, 2, 3]) {
    await expectScreen(page, heading(page, `Choose your tactic · Round ${round}`), `Battle round ${round}`);
    await activate(stage.getByRole('button', { name: /^Wordplay Scheme\b/ }));
    await playRound();
  }
  const verdict = stage.getByRole('button', { name: 'Reveal Official Verdict', exact: true });
  const overtime = heading(page, 'Choose your tactic · Overtime');
  await expect(verdict.or(overtime)).toBeVisible();
  if (await overtime.isVisible()) {
    await expectScreen(page, overtime, 'Overtime');
    await activate(stage.getByRole('button', { name: /^Wordplay Scheme\b/ }));
    await playRound();
  }
  await expectScreen(page, verdict, 'Judging');
  await activate(verdict);
  const unlocks = page.getByRole('dialog', { name: 'New opportunities' });
  if (await unlocks.isVisible()) {
    await expectScreen(page, unlocks, 'New opportunities');
    await activate(unlocks.getByRole('button', { name: 'Continue', exact: true }));
  }
  await expectScreen(page, heading(page, 'Official 3-Judge Scorecard'), 'Scorecard');
}
