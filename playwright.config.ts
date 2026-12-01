import { defineConfig } from '@playwright/test';

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const baseURL = 'http://127.0.0.1:4178/LIPTAP/';

export default defineConfig({
  testDir: './tests/e2e',
  outputDir: './tests/e2e/artifacts/results',
  snapshotPathTemplate: '{testDir}/snapshots/{platform}/{projectName}/{arg}{ext}',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  updateSnapshots: 'none',
  workers: 2,
  timeout: 90_000,
  reporter: [
    ['list'],
    ['html', { outputFolder: './tests/e2e/artifacts/report', open: 'never' }],
  ],
  expect: {
    toHaveScreenshot: { animations: 'disabled', threshold: 0.15, maxDiffPixelRatio: 0.002 },
  },
  use: {
    baseURL,
    actionTimeout: 10_000,
    browserName: 'chromium',
    colorScheme: 'light',
    deviceScaleFactor: 1,
    locale: 'en-PH',
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
    storageState: {
      cookies: [],
      origins: [{
        origin: new URL(baseURL).origin,
        localStorage: [{ name: 'liptap-interface-settings', value: JSON.stringify({ language: 'en' }) }],
      }],
    },
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1280, height: 800 } } },
    {
      name: 'mobile',
      use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    },
  ],
  webServer: {
    // Serve the relative production build at the same depth as a Pages project site.
    command: `${npm} run build && ${npm} run preview -- --host 127.0.0.1 --port 4178 --strictPort --base /LIPTAP/`,
    env: { VITE_BASE: './' },
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
