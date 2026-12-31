import { test, expect } from '@playwright/test';
import { gotoCatalog } from './helpers.mjs';

test('catalog boots with cards and a result count', async ({ page }) => {
  await gotoCatalog(page);
  expect(await page.locator('#grid .card').count()).toBeGreaterThan(0);
  await expect(page.locator('#resultCount')).not.toHaveText('');
  await expect(page.locator('meta[name="platodex-version"]')).toHaveAttribute('content', /^v\d+$/);
});

test('search narrows the grid', async ({ page }) => {
  await gotoCatalog(page);
  const before = await page.locator('#resultCount').textContent();
  await page.fill('#search', 'banner');
  await expect.poll(async () => page.locator('#resultCount').textContent()).not.toBe(before);
  expect(await page.locator('#grid .card').count()).toBeGreaterThan(0);
});

test('item drawer opens and closes with Escape', async ({ page }) => {
  await gotoCatalog(page);
  await page.locator('#grid .card').first().click();
  await expect(page.locator('#drawer')).toBeVisible();
  await expect(page.locator('#dName')).not.toHaveText('');
  await page.keyboard.press('Escape');
  await expect(page.locator('#drawer')).toBeHidden();
});

test('desktop hide/show filters keeps catalog usable', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'mobile', 'desktop toggle only');
  await gotoCatalog(page);
  const toggle = page.locator('#desktopFilterToggle');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#sidebar')).toHaveAttribute('inert', '');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#grid .card').first()).toBeVisible();
});

test('mobile filter sheet opens and closes', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile', 'mobile sheet only');
  await gotoCatalog(page);
  await page.click('#filterBtn');
  await expect(page.locator('#sidebar')).toHaveClass(/open/);
  await page.click('#closeSidebar');
  await expect(page.locator('#sidebar')).not.toHaveClass(/open/);
});
