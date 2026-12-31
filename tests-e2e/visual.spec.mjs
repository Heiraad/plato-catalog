import { test, expect } from '@playwright/test';
import { gotoCatalog, gotoProfile } from './helpers.mjs';

// Limited visual baselines (research graft): alignment/RTL clipping
// only, not every language x viewport. External images are blocked
// by helpers, animations disabled, so shots are deterministic.
test.use({ reducedMotion: 'reduce' });
// CI font rendering differs ~2% pixels from local baselines;
// visual gate runs locally until CI-generated baselines land.
test.skip(!!process.env.CI, 'visual baselines are local-generated; CI fonts differ');
const shot = page => ({ animations: 'disabled', caret: 'hide', maxDiffPixelRatio: 0.001, mask: [page.locator('.thumb img, canvas, #pbCard img, #pbStars, .new-week .thumb')] });

test('@visual catalog', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'rtl-desktop', 'FA shot below');
  await gotoCatalog(page);
  await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(400);
  await expect(page).toHaveScreenshot(`catalog-${testInfo.project.name}.png`, shot(page));
});

test('@visual catalog FA RTL', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'one FA baseline');
  await page.addInitScript(() => localStorage.setItem('plato-lang', JSON.stringify('fa')));
  await gotoCatalog(page);
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(400);
  await expect(page).toHaveScreenshot('catalog-fa-desktop.png', shot(page));
});

test('@visual profile', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'rtl-desktop', 'EN baselines');
  await gotoProfile(page);
  await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(400);
  await expect(page).toHaveScreenshot(`profile-${testInfo.project.name}.png`, shot(page));
});
