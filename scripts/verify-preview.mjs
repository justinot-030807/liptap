import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { chromium } from 'playwright';

const base = process.env.LIPTAP_PREVIEW_URL ?? 'http://127.0.0.1:4173/';
const executablePath = [
  process.env.LIPTAP_BROWSER_EXECUTABLE,
  chromium.executablePath(),
  process.env.ProgramFiles && join(process.env.ProgramFiles, 'Google/Chrome/Application/chrome.exe'),
  process.env['ProgramFiles(x86)'] && join(process.env['ProgramFiles(x86)'], 'Microsoft/Edge/Application/msedge.exe'),
].find((path) => path && existsSync(path));
const sizes = { desktop: { width: 1280, height: 800 }, mobile: { width: 390, height: 844 } };
const screenshotMode = process.argv.includes('--screenshots');
const tracePath = process.argv[2];
const traceDurationMs = Number(process.env.LIPTAP_TRACE_MS ?? 60_000);

async function openStudio(context, viewport) {
  const page = context.pages()[0] ?? await context.newPage();
  await page.addInitScript(() => {
    if (!localStorage.getItem('liptap-interface-settings')) {
      localStorage.setItem('liptap-interface-settings', JSON.stringify({ language: 'en' }));
    }
  });
  const response = await page.goto(base);
  const launch = page.getByRole('button', { name: /Launch label with/ });
  await launch.waitFor();
  const initialScripts = await page.evaluate((html) => {
    const entry = new DOMParser().parseFromString(html, 'text/html');
    return [...entry.querySelectorAll('script[type=module], link[rel=modulepreload]')]
      .map((node) => new URL(node.getAttribute('src') ?? node.getAttribute('href'), location.href).pathname);
  }, await response.text());
  await assertWidth(page, viewport.width);
  await launch.click();
  await page.getByRole('heading', { name: 'Studio Floor' }).waitFor();
  await page.getByRole('button', { name: 'Skip guide' }).click();
  await assertWidth(page, viewport.width);
  return { page, initialScripts };
}

async function assertWidth(page, width) {
  const dimensions = await page.evaluate(() => ({
    client: document.documentElement.clientWidth,
    scroll: document.documentElement.scrollWidth,
  }));
  assert.equal(dimensions.client, width);
  assert.ok(dimensions.scroll <= dimensions.client, JSON.stringify(dimensions));
}

async function createScreenshots(browser) {
  await mkdir('public/pwa', { recursive: true });
  for (const [name, viewport] of Object.entries(sizes)) {
    const context = await browser.newContext({ viewport, isMobile: name === 'mobile', hasTouch: name === 'mobile' });
    const { page } = await openStudio(context, viewport);
    await page.evaluate(() => document.fonts.ready);
    await page.locator('.room-boards').waitFor();
    const png = await page.screenshot({ animations: 'disabled' });
    const webp = await page.evaluate(async (data) => {
      const image = await createImageBitmap(await fetch('data:image/png;base64,' + data).then((response) => response.blob()));
      const canvas = new OffscreenCanvas(image.width, image.height);
      canvas.getContext('2d').drawImage(image, 0, 0);
      const blob = await canvas.convertToBlob({ type: 'image/webp', quality: 0.9 });
      image.close();
      return Array.from(new Uint8Array(await blob.arrayBuffer()));
    }, png.toString('base64'));
    await writeFile(`public/pwa/studio-${name}.webp`, Uint8Array.from(webp));
    await context.close();
  }
}

async function verifyPreview(context) {
  const { page, initialScripts } = await openStudio(context, sizes.mobile);
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  const session = await context.newCDPSession(page);
  const { product } = await session.send('Browser.getVersion');
  const { installabilityErrors } = await session.send('Page.getInstallabilityErrors');
  const initial = { bytes: 0, gzipBytes: 0 };
  for (const script of new Set(initialScripts)) {
    const contents = await readFile(join('dist', 'assets', script.split('/').at(-1)));
    initial.bytes += contents.length;
    initial.gzipBytes += gzipSync(contents).length;
  }
  assert.ok(initial.bytes < 300_000 && initial.gzipBytes < 100_000, JSON.stringify(initial));
  assert.deepEqual(installabilityErrors, []);

  await page.locator('[data-guide-target=desk]').click();
  await page.locator('[data-guide-target=train]:visible').first().click();
  const dock = page.getByRole('dialog');
  if (await dock.isVisible()) await page.keyboard.press('Escape');
  await page.getByRole('button', { name: '1x', exact: true }).click();
  // Warm the studio through its first drill and defer the first decision so the
  // sample measures continuous studio play while the calendar keeps running.
  await page.getByRole('dialog').getByRole('button', { name: 'Close dialog' }).click({ timeout: 120_000 });
  await page.getByRole('button', { name: 'Resume weekly event' }).waitFor();
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  const studio = await page.evaluate(async (duration) => {
    const savedTicks = () => JSON.parse(localStorage.getItem('liptap:save:auto:v1')).state.clock.totalTicks;
    window.dispatchEvent(new PageTransitionEvent('pagehide'));
    const startTick = savedTicks();
    const start = performance.now();
    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        longTasks.push({ startMs: Math.round(entry.startTime - start), durationMs: entry.duration });
      }
    });
    const longTasks = [];
    observer.observe({ type: 'longtask' });
    const longFrames = [];
    const animationFrames = new PerformanceObserver((list) => {
      for (const frame of list.getEntries()) {
        if (frame.startTime < start) continue;
        longFrames.push({
          startMs: Math.round(frame.startTime - start),
          durationMs: frame.duration,
          scripts: frame.scripts.map((script) => ({
            source: script.sourceURL, function: script.sourceFunctionName,
            position: script.sourceCharPosition,
            durationMs: script.duration, forcedLayoutMs: script.forcedStyleAndLayoutDuration,
          })),
        });
      }
    });
    animationFrames.observe({ type: 'long-animation-frame' });
    await new Promise((resolve) => setTimeout(resolve, duration));
    animationFrames.disconnect();
    for (const entry of observer.takeRecords()) {
      longTasks.push({ startMs: Math.round(entry.startTime - start), durationMs: entry.duration });
    }
    observer.disconnect();
    const durationMs = Math.round(performance.now() - start);
    // Page hiding flushes the latest tick even if no autosave checkpoint is due.
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    const endTick = savedTicks();
    await new Promise((resolve) => setTimeout(resolve, 1100));
    document.dispatchEvent(new Event('visibilitychange'));
    const hiddenTicks = savedTicks() - endTick;
    Reflect.deleteProperty(document, 'hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    return { durationMs, speed: 1, ticks: endTick - startTick, hiddenTicks, longTasks, longFrames };
  }, traceDurationMs);
  console.log('Studio sample', JSON.stringify(studio));
  assert.ok(studio.ticks >= Math.floor(traceDurationMs / 900 * 0.95), JSON.stringify(studio));
  assert.equal(studio.hiddenTicks, 0);

  // Check launch artwork after sampling so the studio run only decodes gameplay assets.
  const manifest = await page.evaluate(async () => {
    const url = document.querySelector('link[rel=manifest]').href;
    return fetch(url).then((response) => response.json());
  });
  assert.deepEqual(manifest.shortcuts.map(({ name }) => name), ['Continue', 'New Battle']);
  const images = await page.evaluate(async (screenshots) => {
    const appleIcon = document.querySelector('link[rel=apple-touch-icon]');
    for (const link of document.querySelectorAll('link[rel=apple-touch-startup-image]')) {
      screenshots.push({ src: link.href, sizes: link.href.match(/(\d+x\d+)\.png$/)[1] });
    }
    screenshots.push({ src: appleIcon.href, sizes: appleIcon.sizes.value });
    return Promise.all(screenshots.map(async ({ src, sizes }) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      return { src, expected: sizes, actual: `${image.naturalWidth}x${image.naturalHeight}` };
    }));
  }, manifest.screenshots);
  for (const image of images) assert.equal(image.actual, image.expected, image.src);

  await context.setOffline(true);
  await page.getByRole('status').filter({ hasText: 'Offline' }).waitFor();
  await page.goto(new URL(manifest.shortcuts[0].url, base).href);
  await page.getByRole('heading', { name: 'Studio Floor' }).waitFor();
  await page.goto(new URL(manifest.shortcuts[1].url, base).href);
  await page.getByRole('heading', { name: /showcase matchmaking/i }).waitFor();
  await assertWidth(page, sizes.mobile.width);

  const report = { browser: product, viewport: sizes.mobile, initialJavaScript: initial, installabilityErrors, offlineShortcuts: true, studio };
  if (tracePath) {
    await mkdir(dirname(tracePath), { recursive: true });
    await writeFile(tracePath, JSON.stringify(report, null, 2) + '\n');
  }
  console.log(JSON.stringify(report, null, 2));
  assert.ok(studio.longTasks.every(({ durationMs }) => durationMs <= 50));
}

if (screenshotMode) {
  const browser = await chromium.launch({ executablePath });
  try { await createScreenshots(browser); }
  finally { await browser.close(); }
} else {
  // Chromium forbids PWA installation in the off-the-record contexts Playwright normally creates.
  const tempRoot = await realpath(tmpdir());
  const profile = await realpath(await mkdtemp(join(tempRoot, 'liptap-preview-')));
  const context = await chromium.launchPersistentContext(profile, {
    executablePath, viewport: sizes.mobile, isMobile: true, hasTouch: true,
  });
  try { await verifyPreview(context); }
  finally {
    await context.close();
    if (dirname(profile) === tempRoot && basename(profile).startsWith('liptap-preview-')) {
      await rm(profile, { recursive: true, force: true });
    }
  }
}
