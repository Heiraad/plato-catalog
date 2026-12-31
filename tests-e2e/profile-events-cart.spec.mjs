import { test, expect } from '@playwright/test';
import { gotoCatalog, gotoProfile } from './helpers.mjs';

test('profile builder: hotspot labels carry current values (P2-09)', async ({ page }) => {
  await gotoProfile(page);
  for (const sel of ['#pbBanner', '#pbFrame', '#pbBubble', '#pbBadgeArt', '#pbName', '#pbStars']) {
    const label = await page.locator(sel).getAttribute('aria-label');
    expect(label, sel).toContain(': ');
    expect(label.split(': ').slice(1).join(': ').length, sel).toBeGreaterThan(0);
  }
  await expect(page.locator('#avatarStage')).toHaveAttribute('role', 'group');
});

test('profile builder: picking a banner updates the preview label', async ({ page }) => {
  await gotoProfile(page);
  await page.click('[data-pb-tab="banner"]');
  const tile = page.locator('.pb2-item[data-slot="banner"]').first();
  await tile.waitFor({ state: 'visible', timeout: 30_000 });
  const name = await tile.getAttribute('title');
  await tile.click();
  await expect(page.locator('#pbBanner')).toHaveAttribute('aria-label', new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
});

test('events view renders', async ({ page }) => {
  await gotoCatalog(page);
  await page.click('#tab-events');
  await expect(page.locator('#view-events')).toBeVisible();
  await expect.poll(async () => (await page.locator('#eventsRoot').textContent()).trim().length).toBeGreaterThan(0);
});

test('cart: quick-add, open, remove', async ({ page }) => {
  await gotoCatalog(page);
  await page.locator('#grid .quick-add').first().click();
  await page.click('#cartBtn');
  await expect(page.locator('#cartDrawer')).toBeVisible();
  await expect(page.locator('#cartList .cart-row')).toHaveCount(1);
  await page.locator('#cartList .cart-remove').first().click();
  await expect(page.locator('#cartList .cart-row')).toHaveCount(0);
});
