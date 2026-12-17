import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, realpath, rm } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { promisify } from 'node:util';
import AxeBuilder from '@axe-core/playwright';
import { chromium, type Browser, type Page } from 'playwright';
import { preview, type PreviewServer } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const installedBrowser = [
  process.env.LIPTAP_BROWSER_EXECUTABLE,
  chromium.executablePath(),
  process.env['ProgramFiles(x86)'] && join(process.env['ProgramFiles(x86)'], 'Microsoft/Edge/Application/msedge.exe'),
  process.env.ProgramFiles && join(process.env.ProgramFiles, 'Google/Chrome/Application/chrome.exe'),
].find((path): path is string => Boolean(path && existsSync(path)));

describe.skipIf(!installedBrowser)('Chromium accessibility and responsive layouts', () => {
  let server: PreviewServer;
  let browser: Browser;
  let tempRoot: string;
  let outDir: string;
  let url: string;

  beforeAll(async () => {
    tempRoot = await realpath(tmpdir());
    outDir = await realpath(await mkdtemp(join(tempRoot, 'liptap-accessibility-')));
    await promisify(execFile)(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--outDir', outDir], {
      env: { ...process.env, NODE_ENV: 'production' },
      timeout: 100_000,
    });
    server = await preview({
      build: { outDir },
      preview: { host: '127.0.0.1', port: 0, strictPort: true },
    });
    const address = server.httpServer.address() as AddressInfo;
    url = `http://127.0.0.1:${address.port}/`;
    browser = await chromium.launch({ executablePath: installedBrowser });
  }, 120_000);

  afterAll(async () => {
    await browser?.close();
    await server?.close();
    if (outDir && dirname(outDir) === tempRoot && basename(outDir).startsWith('liptap-accessibility-')) {
      await rm(outDir, { recursive: true, force: true });
    }
  }, 60_000);

  async function audit(page: Page, screen: string) {
    const report = await new AxeBuilder({ page }).analyze();
    const violations = report.violations.filter(({ impact }) => impact === 'serious' || impact === 'critical');
    expect.soft(violations.map(({ id, nodes }) => ({
      id, nodes: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })),
    })), screen).toEqual([]);
    await checkWidth(page, screen);
  }

  async function checkWidth(page: Page, screen: string) {
    const { view, documentWidth } = await page.evaluate(() => ({
      view: document.documentElement.clientWidth, documentWidth: document.documentElement.scrollWidth,
    }));
    expect.soft(documentWidth, `${screen} document width`).toBeLessThanOrEqual(view);
  }

  for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
    it(`checks Title, Studio, Battle and Tournament at ${viewport.width}×${viewport.height}`, async () => {
      const context = await browser.newContext({ viewport, reducedMotion: 'reduce' });
      const page = await context.newPage();
      page.setDefaultTimeout(30_000);
      const target = (name: string) => page.locator(`[data-guide-target="${name}"]:visible`).first();
      try {
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45_000 });
        const language = page.locator('select').first();
        expect(await language.inputValue()).toBe('taglish');
        await language.selectOption('fil');
        await page.getByRole('button', { name: 'Bagong Karera' }).waitFor();
        await checkWidth(page, 'Title in Tagalog');
        await language.selectOption('en');
        await audit(page, 'Title');
        await page.getByRole('button', { name: 'New Career' }).click();
        await page.getByRole('heading', { name: 'Label setup' }).waitFor();
        await audit(page, 'New Career modal');
        await page.getByRole('button', { name: /Launch label with/ }).click();
        await page.getByRole('heading', { name: 'Studio Floor' }).waitFor();
        await page.locator('.guide-spotlight').waitFor();
        await audit(page, 'Studio');

        const grid = page.getByRole('grid', { name: 'Studio Floor' });
        const initial = grid.locator('button[tabindex="0"]');
        await initial.focus();
        const initialPosition = await initial.getAttribute('data-column');
        await page.keyboard.press('ArrowRight');
        expect(await grid.locator('button:focus').getAttribute('data-column')).not.toBe(initialPosition);
        if (viewport.width === 390) {
          await target('desk').click();
          const dialog = page.getByRole('dialog');
          await target('train').scrollIntoViewIfNeeded();
          await dialog.locator('.guide-spotlight').waitFor();
          const train = await target('train').boundingBox();
          expect(train?.height).toBeGreaterThanOrEqual(44);
          expect(train?.width).toBeGreaterThanOrEqual(44);
          await page.keyboard.press('Escape');
          await dialog.waitFor({ state: 'hidden' });
        }
        await page.getByRole('button', { name: 'Skip guide' }).click();

        await page.getByRole('button', { name: 'Settings', exact: true }).click();
        await page.getByRole('checkbox', { name: 'Reduce flashing' }).check();
        await page.getByLabel('Text size').selectOption('130');
        await expect.poll(() => page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize)), { timeout: 8_000 }).toBeCloseTo(20.8);
        await checkWidth(page, 'Settings at 130% text size');
        await page.getByRole('button', { name: 'Done', exact: true }).click();

        await target('tournament').click();
        await page.getByRole('heading', { name: 'Tournaments & Brackets' }).waitFor();
        await audit(page, 'Tournament');

        await target('battle').click();
        await page.getByRole('heading', { name: 'Showcase Matchmaking' }).waitFor();
        await audit(page, 'Battle matchmaking');
        await target('book').click();
        await target('enter-stage').click();
        await page.getByRole('heading', { name: 'Choose your tactic · Round 1' }).waitFor();
        await audit(page, 'Battle tactics');
        await expect.poll(() => page.evaluate(() => document.activeElement?.textContent)).toMatch(/Choose your tactic/);
        await page.keyboard.press('1');
        await page.getByRole('button', { name: 'Skip Round' }).waitFor();
        await page.getByRole('log').getByText(/Round 1/i).first().waitFor();
        await audit(page, 'Battle playback');
      } finally {
        await context.close();
      }
    }, 180_000);
  }
});
