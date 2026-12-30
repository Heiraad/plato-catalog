// PlatoDex performance soak (audit v617 P1-01, v627 stage 3).
// Requires Playwright + Chromium:
//   npm i -D playwright && npx playwright install chromium
//   node tools/perf_soak.mjs [url]
// Baseline -> 10 scroll cycles -> 10 drawer open/close -> force GC -> compare.
// Growth is compared afterScroll -> afterDrawer (retained scroll cards
// legitimately grow DOM to the accepted ~1,993; drawer cycles must be
// net-zero). Heap is absolute. Limits: tools/soak-budget.json.
// CI wiring still needs a GitHub-web workflow edit (token lacks scope).
import { readFileSync } from 'node:fs';
const budget = JSON.parse(readFileSync(new URL('./soak-budget.json', import.meta.url), 'utf8'));
const url = process.argv[2] || 'http://127.0.0.1:8000/'; /* staged build by default, not live */
let chromium;
try { ({ chromium } = await import('playwright')); }
catch { console.error('playwright not installed: npm i -D playwright && npx playwright install chromium'); process.exit(2); }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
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
  return { heapMB: +(m.JSHeapUsedSize / 1048576).toFixed(2), nodes: m.Nodes,
           listeners: m.JSEventListeners, documents: m.Documents,
           detached: await detachedCount() };
};
await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForSelector('.card', { timeout: 30000 });
await page.waitForTimeout(1500); /* idle warm / filter build settle */
const base = await metrics();
for (let i = 0; i < 10; i++) {
  await page.evaluate(async () => { for (let y = 0; y < 20000; y += 800) { scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); } scrollTo(0, 0); });
}
const afterScroll = await metrics();
const scrollDepth = await page.evaluate(() => document.documentElement.scrollHeight);
if (scrollDepth < 5000) { console.error('scroll depth assertion failed: ' + scrollDepth); process.exit(1); }
for (let i = 0; i < 10; i++) {
  await page.locator('.card').first().click();
  await page.waitForTimeout(400);
  if (!(await page.locator('#drawer:not([hidden])').count())) { console.error('drawer did not open'); process.exit(1); }
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
}
const afterDrawer = await metrics();
console.log(JSON.stringify({ url, budget, base, afterScroll, afterDrawer }, null, 2));
await browser.close();
const fail = [];
if (afterScroll.listeners > base.listeners + budget.listenerGrowth) fail.push(`scroll listener growth ${base.listeners} -> ${afterScroll.listeners}`);
if (afterDrawer.listeners > afterScroll.listeners + budget.listenerGrowth)
  fail.push(`listener growth ${afterScroll.listeners} -> ${afterDrawer.listeners}`);
if (afterDrawer.detached > afterScroll.detached + budget.detachedGrowth)
  fail.push(`detached growth ${afterScroll.detached} -> ${afterDrawer.detached}`);
if (afterDrawer.nodes > afterScroll.nodes + budget.nodeGrowth)
  fail.push(`node growth ${afterScroll.nodes} -> ${afterDrawer.nodes}`);
if (afterDrawer.heapMB > budget.heapMB)
  fail.push(`heap ${afterDrawer.heapMB}MB > ${budget.heapMB}MB budget`);
if (fail.length) { console.error('FAIL:', fail.join('; ')); process.exit(1); }
console.log('OK: no listener/detached/node growth beyond tolerance, heap within budget');
