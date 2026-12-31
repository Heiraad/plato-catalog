// PlatoDex Quality Engine — CDP soak (audit v617 P1-01, v627 stage 3,
// extended with long tasks + report artifact).
//   npm ci && npx playwright install chromium   (or set CHROME_BIN)
//   node tools/perf_soak.mjs [url]              (default: local server)
// Baseline -> 10 scroll cycles -> 10 drawer open/close -> force GC -> compare.
// Growth is compared afterScroll -> afterDrawer (retained scroll cards
// legitimately grow DOM to the accepted ~1,993; drawer cycles must be
// net-zero). Heap is absolute. Limits: tools/soak-budget.json.
// Writes quality-report/soak.json. CI wiring: docs/QUALITY.md.
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { evidenceStamp } from './evidence.mjs';
const budget = JSON.parse(readFileSync(new URL('./soak-budget.json', import.meta.url), 'utf8'));
let server = null;
let url = process.argv[2] || process.env.BASE_URL;
if (!url) {
  url = 'http://127.0.0.1:4175/';
  server = spawn('python3', ['-m', 'http.server', '4175', '--bind', '127.0.0.1'],
    { cwd: new URL('..', import.meta.url).pathname, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(url)).ok) break; } catch { /* not up yet */ }
    await new Promise(r => setTimeout(r, 200));
  }
}
let chromium;
try { ({ chromium } = await import('@playwright/test')); }
catch { console.error('@playwright/test not installed: npm ci && npx playwright install chromium'); if (server) server.kill(); process.exit(2); }
const browser = await chromium.launch({
  args: ['--no-sandbox'],
  ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {}),
});
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.route('**/*', route => {
  const u = route.request().url();
  if (/^https?:\/\/(127\.0\.0\.1|localhost)(:|\/)/.test(u)) return route.continue();
  return route.abort(); /* deterministic: app, not CDN weather */
});
await page.addInitScript(() => {
  window.__longTasks = [];
  try {
    new PerformanceObserver(list => {
      for (const e of list.getEntries()) window.__longTasks.push(Math.round(e.duration));
    }).observe({ type: 'longtask', buffered: true });
  } catch { /* longtask unsupported: reported as empty, budget check skips */ }
});
const cdp = await page.context().newCDPSession(page);
await cdp.send('Performance.enable'); await cdp.send('HeapProfiler.enable');
async function detachedCount() {
  const chunks = [];
  const onChunk = e => chunks.push(e.chunk);
  cdp.on('HeapProfiler.addHeapSnapshotChunk', onChunk);
  try { await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false }); }
  finally { cdp.off('HeapProfiler.addHeapSnapshotChunk', onChunk); }
  const snap = JSON.parse(chunks.join(''));
  const fields = snap.snapshot.meta.node_fields;
  const stride = fields.length, nameIdx = fields.indexOf('name');
  let n = 0;
  for (let i = nameIdx; i < snap.nodes.length; i += stride)
    if (String(snap.strings[snap.nodes[i]]).startsWith('Detached ')) n++;
  return n;
}
const metrics = async () => {
  await cdp.send('HeapProfiler.collectGarbage');
  const { metrics } = await cdp.send('Performance.getMetrics');
  const m = Object.fromEntries(metrics.map(x => [x.name, x.value]));
  const longTasks = await page.evaluate(() => window.__longTasks || []);
  /* CDP Nodes counts text/detached/snapshot-retained nodes and
     swings thousands between identical DOMs (measured: elements
     1206->1215 while Nodes 3312->6634). Budget DOM elements;
     CDP Nodes stays reported for context. */
  const domElements = await page.evaluate(() => document.querySelectorAll('*').length);
  return { heapMB: +(m.JSHeapUsedSize / 1048576).toFixed(2), nodes: m.Nodes,
           listeners: m.JSEventListeners, documents: m.Documents,
           detached: await detachedCount(), domElements,
           longTaskCount: longTasks.length,
           longTaskMaxMs: longTasks.length ? Math.max(...longTasks) : 0,
           longTaskTotalMs: longTasks.reduce((a, b) => a + b, 0) };
};
await page.goto(url, { waitUntil: 'load' });
await page.waitForSelector('.card', { timeout: 30000 });
await page.waitForTimeout(1500); /* idle warm / filter build settle */
const base = await metrics();
let scrollDepth = 0;
for (let i = 0; i < 10; i++) {
  /* Real wheel input: programmatic scrollTo jumps past the append
     trigger in headless shells and the grid never grows. Depth is
     measured at the bottom of each cycle: the jump back to top
     rebuilds the first window and height legitimately resets. */
  await page.mouse.move(195, 400);
  for (let y = 0; y < 21000; y += 3000) { await page.mouse.wheel(0, 3000); await page.waitForTimeout(300); }
  await page.waitForTimeout(400);
  scrollDepth = Math.max(scrollDepth, await page.evaluate(() => document.documentElement.scrollHeight));
  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForTimeout(200);
}
await page.waitForTimeout(3000); /* idle preload/warm settles, else its legitimate grid growth lands in the drawer phase and reads as node leak */
const afterScroll = await metrics();
if (scrollDepth < 5000) { console.error('scroll depth assertion failed: ' + scrollDepth); await browser.close(); if (server) server.kill(); process.exit(1); }
for (let i = 0; i < 10; i++) {
  await page.locator('.card').first().click();
  await page.waitForTimeout(400);
  if (!(await page.locator('#drawer:not([hidden])').count())) { console.error('drawer did not open'); await browser.close(); if (server) server.kill(); process.exit(1); }
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
}
/* Real-use cycles (audit v698 P2): profile/events/cart/search/language
   x3, so growth budgets cover the whole app, not only drawer+scroll.
   Interaction latency = click -> next painted frame (lab proxy,
   explicitly NOT field INP). */
const latencies = [];
const timed = async (label, fn, settle = 400) => { const t0 = Date.now(); await fn();
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  latencies.push({ label, ms: Date.now() - t0 }); await page.waitForTimeout(settle); };
let afterWarm = null;
for (let i = 0; i < 3; i++) {
  await timed('profile', async () => { await page.click('#tab-profile'); }, 600);
  await timed('events', async () => { await page.click('#tab-events'); });
  await timed('catalog', async () => { await page.click('#tab-catalog'); });
  await timed('search', async () => { await page.fill('#search', 'gold'); }, 500);
  await page.fill('#search', ''); await page.waitForTimeout(500);
  await timed('cart', async () => { await page.click('#cartBtn'); });
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.evaluate(lang => { const sel = document.querySelector('#langSel');
    if (sel) { sel.value = lang; sel.dispatchEvent(new Event('change', { bubbles: true })); } }, i % 2 ? 'en' : 'fa');
  await page.waitForTimeout(600);
  if (i === 0) afterWarm = await metrics(); /* lazy profile/events first load is legitimate growth; leak = growth after warm */
}
await page.evaluate(() => { const sel = document.querySelector('#langSel');
  if (sel) { sel.value = 'en'; sel.dispatchEvent(new Event('change', { bubbles: true })); } });
await page.waitForTimeout(800);
const interactionMaxMs = latencies.length ? Math.max(...latencies.map(l => l.ms)) : 0;
const afterDrawer = await metrics();
await browser.close();
if (server) server.kill();
const fail = [];
if (afterScroll.listeners > base.listeners + budget.listenerGrowth) fail.push(`scroll listener growth ${base.listeners} -> ${afterScroll.listeners}`);
if (afterWarm && afterDrawer.listeners > afterWarm.listeners + budget.listenerGrowth)
  fail.push(`listener growth after warm ${afterWarm.listeners} -> ${afterDrawer.listeners}`);
if (afterDrawer.detached > afterScroll.detached + budget.detachedGrowth)
  fail.push(`detached growth ${afterScroll.detached} -> ${afterDrawer.detached}`);
if (afterWarm && afterDrawer.domElements > afterWarm.domElements + budget.nodeGrowth)
  fail.push(`DOM element growth after warm ${afterWarm.domElements} -> ${afterDrawer.domElements}`);
if (afterDrawer.heapMB > budget.heapMB)
  fail.push(`heap ${afterDrawer.heapMB}MB > ${budget.heapMB}MB budget`);
if (budget.interactionMaxMs && interactionMaxMs > budget.interactionMaxMs)
  fail.push(`interaction latency ${interactionMaxMs}ms > ${budget.interactionMaxMs}ms budget (lab proxy, not INP)`);
if (budget.longTaskMaxMs && afterDrawer.longTaskMaxMs > budget.longTaskMaxMs)
  fail.push(`long task max ${afterDrawer.longTaskMaxMs}ms > ${budget.longTaskMaxMs}ms budget`);
const report = { evidence: evidenceStamp(), generatedAt: new Date().toISOString(), url, budget, base, afterScroll, afterWarm, afterDrawer, latencies, interactionMaxMs, interactionNote: 'click-to-paint lab proxy, not field INP (UNVERIFIED)', pass: fail.length === 0, failed: fail };
mkdirSync(new URL('../quality-report', import.meta.url), { recursive: true });
writeFileSync(new URL('../quality-report/soak.json', import.meta.url), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
if (fail.length) { console.error('FAIL:', fail.join('; ')); process.exit(1); }
console.log('OK: no listener/detached/node growth beyond tolerance, heap + long tasks within budget');
