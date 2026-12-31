// PlatoDex Quality Engine — Playwright config.
// Serves the repo as-is (no build step exists) and drives real
// Chromium. Set CHROME_BIN to reuse a system Chromium instead of
// the Playwright-downloaded one; set BASE_URL to test a deployed
// copy instead of the local server.
import { defineConfig } from '@playwright/test';

const baseURL = process.env.BASE_URL || 'http://127.0.0.1:4173';
const launchOptions = {
  args: ['--no-sandbox'],
  ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {}),
};

export default defineConfig({
  testDir: './tests-e2e',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0, // flaky policy: a retry-pass is not a pass; fix or quarantine explicitly
  outputDir: 'quality-report/test-results',
  reporter: [
    ['list'],
    ['json', { outputFile: 'quality-report/playwright.json' }],
    ['./tools/playwright_evidence.mjs'],
    ['html', { outputFolder: 'quality-report/playwright-html', open: 'never' }],
  ],
  use: {
    baseURL,
    launchOptions,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1280, height: 800 } } },
    { name: 'mobile', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
    { name: 'rtl-desktop', use: { viewport: { width: 1280, height: 800 }, locale: 'fa-IR' } },
  ],
  webServer: process.env.BASE_URL ? undefined : {
    command: 'python3 -m http.server 4173 --bind 127.0.0.1',
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
    stdout: 'ignore',
    stderr: 'ignore', // python http.server logs requests to stderr
  },
});
