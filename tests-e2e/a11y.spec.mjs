import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { gotoCatalog, gotoProfile } from './helpers.mjs';

// Gate: no critical/serious WCAG 2 A/AA violations. Moderate/minor
// findings are attached to the report instead of silently dropped,
// so the baseline is visible and can be ratcheted down.
async function axeGate(page, testInfo, name) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'])
    .analyze();
  await testInfo.attach(`axe-${name}.json`, {
    body: JSON.stringify({violations:results.violations,incomplete:results.incomplete}, null, 2),
    contentType: 'application/json',
  });
  // Known axe false positive, verified by screenshot + the rendered
  // contrast test below: tab labels are white with
  // mix-blend-mode:difference over the clipped white pill
  // (.top-pill-text, bg #F3F5F9), so the active label renders near
  // black on the pill and inactive labels white on the dark track.
  // Axe cannot model blending and pairs white text with the pill
  // background, reporting 1.09:1 for all three tabs.
  // Only those exact nodes are filtered; every other
  // color-contrast node still blocks.
  const isTabOverlayArtifact = (v, n) =>
    v.id === 'color-contrast' && /^#tab-(catalog|profile|events)$/.test(String(n.target[0]));
  const blocking = results.violations
    .filter(v => v.impact === 'critical' || v.impact === 'serious')
    .map(v => ({ ...v, nodes: v.nodes.filter(n => !isTabOverlayArtifact(v, n)) }))
    .filter(v => v.nodes.length);
  expect(blocking.map(v => `${v.id} (${v.impact}) x${v.nodes.length}`)).toEqual([]);
}

test('@a11y top tabs rendered contrast (overlay technique axe cannot see)', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'rtl-desktop', 'axe runs desktop+mobile');
  await gotoCatalog(page);
  const ratios = await page.evaluate(() => {
    const rgb = s => (s.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
    const lum = ([r, g, b]) => {
      const f = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const ratio = (a, b) => {
      const [hi, lo] = [lum(rgb(a)), lum(rgb(b))].sort((x, y) => y - x);
      return (hi + 0.05) / (lo + 0.05);
    };
    const overlay = document.querySelector('.top-pill-text');
    const inactive = document.querySelector('.topbar .tab:not(.active)');
    const bodyBg = getComputedStyle(document.body).backgroundColor;
    // difference blend of white text over the pill background
    const pill = overlay ? rgb(getComputedStyle(overlay).backgroundColor) : [255, 255, 255];
    const blended = pill.map(c => Math.abs(255 - c));
    const ratioRgb = (a, b) => {
      const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
      return (hi + 0.05) / (lo + 0.05);
    };
    return {
      active: overlay ? ratioRgb(blended, pill) : 0,
      inactive: inactive ? ratio(getComputedStyle(inactive).color, bodyBg) : 0,
    };
  });
  expect(ratios.active).toBeGreaterThanOrEqual(4.5);
  expect(ratios.inactive).toBeGreaterThanOrEqual(4.5);
});

test('@a11y catalog has no critical/serious axe violations', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'rtl-desktop', 'axe runs desktop+mobile');
  await gotoCatalog(page);
  await axeGate(page, testInfo, 'catalog');
});

test('@a11y profile builder has no critical/serious axe violations', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'rtl-desktop', 'axe runs desktop+mobile');
  await gotoProfile(page);
  await axeGate(page, testInfo, 'profile');
});

test('@a11y events has no critical/serious axe violations', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'rtl-desktop', 'axe runs desktop+mobile');
  await gotoCatalog(page);
  await page.click('#tab-events');
  await expect(page.locator('#view-events')).toBeVisible();
  await axeGate(page, testInfo, 'events');
});
