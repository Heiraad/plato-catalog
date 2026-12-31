import { test, expect } from '@playwright/test';
import { blockExternal, gotoCatalog } from './helpers.mjs';

test('shop shell renders and search accepts input', async ({ page }) => {
  await blockExternal(page);
  await page.goto('/shop/');
  await page.waitForSelector('#q', { timeout: 30_000 });
  await expect(page.locator('#grid')).toBeAttached();
  await page.fill('#q', 'banner');
  await expect(page.locator('#q')).toHaveValue('banner');
});

test('RTL (fa) catalog: dir, lang and cards', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'rtl-desktop', 'rtl project only');
  await page.addInitScript(() => localStorage.setItem('plato-lang', JSON.stringify('fa')));
  await gotoCatalog(page);
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('html')).toHaveAttribute('lang', 'fa');
  expect(await page.locator('#grid .card').count()).toBeGreaterThan(0);
  await page.click('#tab-profile');
  await page.waitForSelector('#view-profile:not([hidden]) #pbCard');
  const label = await page.locator('#pbBanner').getAttribute('aria-label');
  expect(label).toContain('ویرایش');
  expect(label).toContain(': ');
});
