// PlatoDex Quality Engine — Lighthouse budgets.
// Runs Lighthouse (mobile + desktop) against a local server (or
// BASE_URL) and evaluates budget.json. Lab Lighthouse cannot
// measure INP (field metric): it is reported UNVERIFIED, never
// proxied or invented. Exit 1 on any measured budget breach.
//   node tools/lighthouse.mjs [url]
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { gzipSync } from 'node:zlib';
import { evidenceStamp } from './evidence.mjs';

const budget = JSON.parse(readFileSync(new URL('../budget.json', import.meta.url), 'utf8'))[0];
let server = null;
let url = process.argv[2] || process.env.BASE_URL;
if (!url) {
  /* GitHub Pages serves gzip + cache headers; a bare python server
     serves raw bytes and would fail every resource budget for a
     reason production never has. Mirror Pages serving locally. */
  url = 'http://127.0.0.1:4174/';
  const root = new URL('..', import.meta.url).pathname;
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
    '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg',
    '.webp': 'image/webp', '.woff2': 'font/woff2', '.svg': 'image/svg+xml',
    '.webmanifest': 'application/manifest+json', '.xml': 'application/xml', '.txt': 'text/plain' };
  server = createServer((req, res) => {
    let path = decodeURIComponent(new URL(req.url, url).pathname);
    if (path.endsWith('/')) path += 'index.html';
    const file = normalize(join(root, path));
    if (!file.startsWith(root) || !existsSync(file) || !statSync(file).isFile()) {
      res.writeHead(404); res.end('not found'); return;
    }
    const type = MIME[extname(file)] || 'application/octet-stream';
    const compressible = /text|javascript|json|xml|svg|manifest/.test(type);
    const headers = { 'Content-Type': type, 'Cache-Control': 'public, max-age=600' };
    if (compressible && /gzip/.test(req.headers['accept-encoding'] || '')) {
      const body = gzipSync(readFileSync(file));
      res.writeHead(200, { ...headers, 'Content-Encoding': 'gzip', 'Content-Length': body.length });
      res.end(body);
    } else {
      res.writeHead(200, { ...headers, 'Content-Length': statSync(file).size });
      createReadStream(file).pipe(res);
    }
  });
  await new Promise(r => server.listen(4174, '127.0.0.1', r));
}

let lighthouse, launch;
try {
  ({ default: lighthouse } = await import('lighthouse'));
  ({ launch } = await import('chrome-launcher'));
} catch {
  console.error('lighthouse/chrome-launcher not installed: npm ci');
  if (server) server.close();
  process.exit(2);
}

let chromePath = process.env.CHROME_BIN || undefined;
if (!chromePath) { try { const { chromium } = await import('@playwright/test'); chromePath = chromium.executablePath();
  if (!existsSync(chromePath)) { /* headless-shell install layout */
    const alt = chromePath.replace(/chromium-(\d+)\/chrome-linux64\/chrome$/,
      'chromium_headless_shell-$1/chrome-headless-shell-linux64/chrome-headless-shell');
    chromePath = existsSync(alt) ? alt : undefined; } } catch {} }
const chrome = await launch({
  chromePath,
  chromeFlags: ['--headless=new', '--no-sandbox', '--disable-gpu'],
});

const AUDITS = {
  'largest-contentful-paint': 'largest-contentful-paint',
  'cumulative-layout-shift': 'cumulative-layout-shift',
  'first-contentful-paint': 'first-contentful-paint',
  // interaction-to-next-paint: field-only, not measurable in lab.
};

async function run(formFactor, warmOnly = false) {
  const { lhr } = await lighthouse(url, {
    /* budget.json is a repeat-visit budget (docs/PERFORMANCE.md):
       warm pass fills SW/HTTP cache, measured pass keeps storage. */
    disableStorageReset: true,
    port: chrome.port,
    output: 'json',
    logLevel: 'error',
    formFactor,
    screenEmulation: formFactor === 'desktop'
      ? { mobile: false, width: 1280, height: 800, deviceScaleFactor: 1, disabled: false }
      : { mobile: true, width: 390, height: 844, deviceScaleFactor: 2, disabled: false },
    onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
  });
  const scores = Object.fromEntries(
    Object.entries(lhr.categories).map(([k, c]) => [k, c.score === null ? null : Math.round(c.score * 100)]));
  const checks = [];
  for (const t of budget.timings) {
    const auditId = AUDITS[t.metric];
    if (!auditId) {
      checks.push({ kind: 'timing', metric: t.metric, budget: t.budget, actual: null, status: 'UNVERIFIED (field metric, no lab value)' });
      continue;
    }
    const actual = lhr.audits[auditId]?.numericValue;
    checks.push({
      kind: 'timing', metric: t.metric, budget: t.budget,
      actual: actual === undefined ? null : +actual.toFixed(3),
      status: actual === undefined ? 'UNVERIFIED (audit missing)' : (actual <= t.budget ? 'pass' : 'FAIL'),
    });
  }
  const summary = lhr.audits['resource-summary']?.details?.items || [];
  if (process.env.LH_DEBUG) console.log('resource-summary', summary);
  for (const r of budget.resourceSizes) {
    const item = summary.find(i => i.resourceType === r.resourceType);
    const kb = item ? item.transferSize / 1024 : null;
    checks.push({
      kind: 'resource', metric: `resource:${r.resourceType}`, budget: r.budget,
      actual: kb === null ? null : +kb.toFixed(1),
      status: kb === null ? 'UNVERIFIED (audit missing)' : (kb <= r.budget ? 'pass' : 'FAIL'),
    });
  }
  /* First-party vs third-party split (audit v698 P1): CDN image
     weather must not loosen the budget for bytes we control. */
  const reqs = lhr.audits['network-requests']?.details?.items || [];
  const origin = new URL(url).origin;
  const split = { firstPartyKB: 0, thirdPartyKB: 0, thirdPartyHosts: {} };
  for (const r of reqs) { const kb = (r.transferSize || 0) / 1024;
    try { const u = new URL(r.url); if (u.origin === origin) split.firstPartyKB += kb;
      else { split.thirdPartyKB += kb; split.thirdPartyHosts[u.host] = +(((split.thirdPartyHosts[u.host]||0) + kb).toFixed(1)); } }
    catch { split.thirdPartyKB += kb; } }
  split.firstPartyKB = +split.firstPartyKB.toFixed(1); split.thirdPartyKB = +split.thirdPartyKB.toFixed(1);
  if (budget.firstPartyTotalKB) checks.push({ kind: 'resource', metric: 'resource:first-party-total',
    budget: budget.firstPartyTotalKB, actual: split.firstPartyKB,
    status: split.firstPartyKB <= budget.firstPartyTotalKB ? 'pass' : 'FAIL' });
  return { formFactor, scores, checks, split };
}

try {
  /* Cold run: resource budgets are evaluated here (repeat visit
     transfers ~0 and would pass vacuously). Measured runs: timing
     budgets (repeat-visit budget, docs/PERFORMANCE.md). */
  const cold = await run('mobile', true);
  cold.formFactor = 'mobile-cold';
  const runs = [cold, await run('mobile'), await run('desktop')];
  const failed = runs.flatMap(r => r.checks
    .filter(c => c.status === 'FAIL' && (r === cold ? c.kind === 'resource' : c.kind === 'timing'))
    .map(c => `${r.formFactor} ${c.metric} ${c.actual} > budget ${c.budget}`));
  const report = {
    evidence: evidenceStamp(), generatedAt: new Date().toISOString(), url, budget,
    runs, pass: failed.length === 0, failed,
  };
  mkdirSync(new URL('../quality-report', import.meta.url), { recursive: true });
  writeFileSync(new URL('../quality-report/lighthouse.json', import.meta.url),
    JSON.stringify(report, null, 2));
  for (const r of runs) {
    console.log(`${r.formFactor} scores`, r.scores);
    for (const c of r.checks) console.log(`  ${c.metric}: ${c.actual} vs budget ${c.budget} — ${c.status}`);
  }
  if (failed.length) { console.error('FAIL:', failed.join('; ')); process.exitCode = 1; }
  else console.log('cold timings are reported, not gated (repeat-visit budget); resource budgets gate on cold.');
  if (!failed.length) console.log('OK: all measured Lighthouse budgets pass (INP UNVERIFIED in lab)');
} finally {
  await chrome.kill();
  if (server) server.close();
}
