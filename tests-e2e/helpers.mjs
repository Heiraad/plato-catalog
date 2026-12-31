// Shared helpers: deterministic runs. External hosts (CDN images,
// fonts, rates) are aborted so specs assert the app, not the
// network; local data/items.json etc. load for real.
export async function blockExternal(page) {
  await page.route('**/*', route => {
    const url = route.request().url();
    if (/^https?:\/\/(127\.0\.0\.1|localhost)(:|\/)/.test(url)) return route.continue();
    return route.abort();
  });
}

export async function gotoCatalog(page) {
  await blockExternal(page);
  await page.goto('/');
  await page.waitForSelector('body.data-ready .card', { timeout: 30_000 });
}

export async function gotoProfile(page) {
  await gotoCatalog(page);
  await page.click('#tab-profile');
  await page.waitForSelector('#view-profile:not([hidden]) #pbCard');
  await page.waitForSelector('.pb2-tabs [data-pb-tab="banner"]');
}
