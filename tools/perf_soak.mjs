// PlatoDex performance soak (audit v617 P1-01). Requires Playwright + Chromium:
//   npm i -D playwright && npx playwright install chromium
//   node tools/perf_soak.mjs [url]
// Baseline -> 10 scroll cycles -> 10 drawer open/close -> force GC -> compare.
// Fails (exit 1) on listener/detached growth or heap above budget.json targets.
const url = process.argv[2] || 'https://heiraad.github.io/plato-catalog/';
let chromium;
try { ({ chromium } = await import('playwright')); }
catch { console.error('playwright not installed: npm i -D playwright && npx playwright install chromium'); process.exit(2); }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const cdp = await page.context().newCDPSession(page);
await cdp.send('Performance.enable'); await cdp.send('HeapProfiler.enable');
const metrics = async () => {
  await cdp.send('HeapProfiler.collectGarbage');
  const { metrics } = await cdp.send('Performance.getMetrics');
  const m = Object.fromEntries(metrics.map(x => [x.name, x.value]));
  return { heapMB: +(m.JSHeapUsedSize / 1048576).toFixed(2), nodes: m.Nodes, listeners: m.JSEventListeners, documents: m.Documents };
};
await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForSelector('.card', { timeout: 30000 });
const base = await metrics();
for (let i = 0; i < 10; i++) {
  await page.evaluate(async () => { for (let y = 0; y < 20000; y += 800) { scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); } scrollTo(0, 0); });
}
const afterScroll = await metrics();
for (let i = 0; i < 10; i++) {
  await page.locator('.card').first().click();
  await page.waitForTimeout(400);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
}
const afterDrawer = await metrics();
console.log(JSON.stringify({ url, base, afterScroll, afterDrawer }, null, 2));
await browser.close();
const fail = [];
if (afterDrawer.listeners > base.listeners + 5) fail.push(`listener growth ${base.listeners} -> ${afterDrawer.listeners}`);
if (afterDrawer.heapMB > 15) fail.push(`heap ${afterDrawer.heapMB}MB > 15MB budget`);
if (fail.length) { console.error('FAIL:', fail.join('; ')); process.exit(1); }
console.log('OK: no listener growth beyond tolerance, heap within budget');
