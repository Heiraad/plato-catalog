// PlatoDex Quality Engine — report aggregator.
// Reads quality-report/{playwright,lighthouse,soak}.json and writes
// QUALITY-REPORT.md + quality-summary.json. A gate with no result
// file is UNVERIFIED, never a pass. No composite score is invented;
// each gate stands on its own measured numbers.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const dir = new URL('../quality-report/', import.meta.url);
mkdirSync(dir, { recursive: true });
const read = name => {
  const p = new URL(name, dir);
  if (!existsSync(p)) return null;
  try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return null; }
};

const pw = read('playwright.json');
const lh = read('lighthouse.json');
const soak = read('soak.json');
const gates = [];

if (pw) {
  const stats = pw.stats || {};
  gates.push({
    gate: 'Playwright E2E + axe',
    status: stats.unexpected ? 'FAIL' : 'pass',
    detail: `${stats.expected ?? '?'} passed, ${stats.unexpected ?? '?'} failed, ${stats.skipped ?? '?'} skipped`,
  });
} else gates.push({ gate: 'Playwright E2E + axe', status: 'UNVERIFIED', detail: 'no quality-report/playwright.json (gate did not run)' });

if (lh) {
  const lines = lh.runs.map(r =>
    `${r.formFactor} perf ${r.scores.performance} a11y ${r.scores.accessibility} ` +
    r.checks.map(c => `${c.metric}=${c.actual ?? 'UNVERIFIED'}/${c.budget}`).join(' '));
  gates.push({
    gate: 'Lighthouse budgets',
    status: lh.pass ? 'pass' : 'FAIL',
    detail: lines.join(' · ') + (lh.failed?.length ? ` · failed: ${lh.failed.join('; ')}` : ''),
  });
} else gates.push({ gate: 'Lighthouse budgets', status: 'UNVERIFIED', detail: 'no quality-report/lighthouse.json (gate did not run)' });

if (soak) {
  const a = soak.afterDrawer, s = soak.afterScroll;
  gates.push({
    gate: 'CDP soak',
    status: soak.pass ? 'pass' : 'FAIL',
    detail: `heap ${a.heapMB}MB/${soak.budget.heapMB}MB, listeners ${s.listeners}->${a.listeners}, ` +
      `detached ${s.detached}->${a.detached}, elements ${s.domElements}->${a.domElements}, ` +
      `longTaskMax ${a.longTaskMaxMs}ms/${soak.budget.longTaskMaxMs ?? '?'}ms` +
      (soak.failed?.length ? ` · failed: ${soak.failed.join('; ')}` : ''),
  });
} else gates.push({ gate: 'CDP soak', status: 'UNVERIFIED', detail: 'no quality-report/soak.json (gate did not run)' });

const summary = {
  generatedAt: new Date().toISOString(),
  gates,
  pass: gates.every(g => g.status === 'pass'),
  unverified: gates.filter(g => g.status === 'UNVERIFIED').map(g => g.gate),
};
writeFileSync(new URL('quality-summary.json', dir), JSON.stringify(summary, null, 2));
const md = [
  '# PlatoDex Quality Report',
  '',
  `Generated ${summary.generatedAt}. Measured numbers only; a gate that did not run is UNVERIFIED, not a pass. No composite score.`,
  '',
  '| Gate | Status | Detail |',
  '|---|---|---|',
  ...gates.map(g => `| ${g.gate} | ${g.status} | ${g.detail.replace(/\|/g, '\\|')} |`),
  '',
  summary.pass ? 'All gates pass.' : 'Not all gates pass (see table; UNVERIFIED means not run).',
  '',
].join('\n');
writeFileSync(new URL('QUALITY-REPORT.md', dir), md);
console.log(md);
