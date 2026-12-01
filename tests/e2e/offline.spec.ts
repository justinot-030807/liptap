import { expect, test } from './fixtures';
import { expectScreen, heading, launchCareer, openTab, openTitle } from './gameplay';

test.use({ serviceWorkers: 'allow' });

test('the installed service worker boots a fresh career after an offline reload', async ({ page, context }) => {
  await openTitle(page);
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller?.state), {
    message: 'The service worker is active and controls the title page',
    timeout: 20_000,
  }).toBe('activated');

  await context.setOffline(true);
  const response = await page.reload();
  expect(response?.ok(), 'The offline document loads successfully').toBe(true);
  expect(response?.fromServiceWorker(), 'The service worker serves the offline document').toBe(true);
  await expectScreen(page, heading(page, 'LIPTAP'), 'Offline Title');
  await expect(page.getByRole('status').filter({ hasText: 'Offline · Saves stay on this device' })).toBeVisible();
  await page.getByRole('img', { name: /^Two MCs perform outside/ }).evaluate((image: HTMLImageElement) => image.decode());

  await launchCareer(page);
  await openTab(page, /\bRoster\b/, 'Your crew');
});
