import type { Locator, Page } from '@playwright/test';
import { DEFAULT_STARTER } from '../../src/data/defaultStarter';
import { slotKey } from '../../src/engine/saveKeys';
import type { SaveFile, SaveSlotId } from '../../src/types/game';
import { expect } from './fixtures';

export const starter = DEFAULT_STARTER.stageName;
type AdvanceTime = (milliseconds: number) => Promise<void>;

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

export async function screenshot(page: Page, name: string) {
  await page.mouse.move(0, 0);
  await page.evaluate(async () => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    await document.fonts.ready;
    await Promise.all([...document.images].filter((image) => image.loading !== 'lazy' && image.currentSrc)
      .map((image) => image.decode()));
  });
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
  await page.clock.pauseAt(time + 1_000);
  return async (milliseconds: number) => {
    expect(new URL(page.url()).searchParams.has('e2e'), 'Fast simulation requires ?e2e').toBe(true);
    await page.clock.runFor(milliseconds);
  };
}

export async function launchCareer(page: Page) {
  await activate(page.getByRole('button', { name: `Launch label with ${starter}`, exact: true }));
  await expectScreen(page, heading(page, 'Studio Floor'), 'Studio');
  await activate(page.getByRole('button', { name: 'Skip guide', exact: true }));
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
  await activate(clock.getByRole('button', { name: '3x', exact: true }));
  // Multis Notebook takes six ticks. The 3x clock advances every 300ms.
  await advanceTime(6 * 300);
  await activate(clock.getByRole('button', { name: 'Pause', exact: true }));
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
