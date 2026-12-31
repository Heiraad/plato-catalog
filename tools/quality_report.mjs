// PlatoDex Quality Engine — report aggregator.
// Reads quality-report/{playwright,lighthouse,soak}.json and writes
// QUALITY-REPORT.md + quality-summary.json. A gate with no result
// file is UNVERIFIED, never a pass. No composite score is invented;
// each gate stands on its own measured numbers.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { evidenceStamp, stampFresh } from './evidence.mjs';

const dir = new URL('../quality-report/', import.meta.url);
mkdirSync(dir, { recursive: true });
const read = name => {
  const p = new URL(name, dir);
  if (!existsSync(p)) return null;
  try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return null; }
};

const now = evidenceStamp();
const pw = read('playwright.json');
const pwEv = read('playwright-evidence.json');
const lh = read('lighthouse.json');
const soak = read('soak.json');
const gates = [];

if (pw) {
  const stats = pw.stats || {};
  gates.push({
    gate: 'Playwright E2E + axe',
    status: stampFresh(pwEv, now) ? 'STALE' : (stats.unexpected ? 'FAIL' : 'pass'),
    detail: `${stats.expected ?? '?'} passed, ${stats.unexpected ?? '?'} failed, ${stats.skipped ?? '?'} skipped` + (stampFresh(pwEv, now) ? ` · ${stampFresh(pwEv, now)}` : ''),
  });
} else gates.push({ gate: 'Playwright E2E + axe', status: 'UNVERIFIED', detail: 'no quality-report/playwright.json (gate did not run)' });

if (lh) {
  const lines = lh.runs.map(r =>
    `${r.formFactor} perf ${r.scores.performance} a11y ${r.scores.accessibility} ` +
    r.checks.map(c => `${c.metric}=${c.actual ?? 'UNVERIFIED'}/${c.budget}`).join(' '));
  gates.push({
    gate: 'Lighthouse budgets',
    status: stampFresh(lh.evidence, now) ? 'STALE' : (lh.pass ? 'pass' : 'FAIL'),
    detail: lines.join(' · ') + (lh.failed?.length ? ` · failed: ${lh.failed.join('; ')}` : ''),
  });
} else gates.push({ gate: 'Lighthouse budgets', status: 'UNVERIFIED', detail: 'no quality-report/lighthouse.json (gate did not run)' });

if (soak) {
  const a = soak.afterDrawer, s = soak.afterScroll;
  gates.push({
    gate: 'CDP soak',
    status: stampFresh(soak.evidence, now) ? 'STALE' : (soak.pass ? 'pass' : 'FAIL'),
    detail: `heap ${a.heapMB}MB/${soak.budget.heapMB}MB, listeners ${s.listeners}->${a.listeners}, ` +
      `detached ${s.detached}->${a.detached}, elements ${s.domElements}->${a.domElements}, ` +
      `longTaskMax ${a.longTaskMaxMs}ms/${soak.budget.longTaskMaxMs ?? '?'}ms` +
      (soak.failed?.length ? ` · failed: ${soak.failed.join('; ')}` : ''),
  });
} else gates.push({ gate: 'CDP soak', status: 'UNVERIFIED', detail: 'no quality-report/soak.json (gate did not run)' });

const prev = read('quality-summary.json');
const summary = {
  evidence: now,
  previous: prev && prev.evidence && prev.evidence.sha !== now.sha
    ? { sha: prev.evidence.sha, appVersion: prev.evidence.appVersion, pass: prev.pass,
        gates: Object.fromEntries((prev.gates||[]).map(g => [g.gate, g.status])) } : null,
  generatedAt: new Date().toISOString(),
  gates,
  pass: gates.every(g => g.status === 'pass'),
  unverified: gates.filter(g => g.status === 'UNVERIFIED').map(g => g.gate),
};
writeFileSync(new URL('quality-summary.json', dir), JSON.stringify(summary, null, 2));
const md = [
  '# PlatoDex Quality Report',
  '',
  `Generated ${summary.generatedAt} at ${now.sha.slice(0,8)} (${now.appVersion}), budget ${now.budgetHash}. Measured numbers only; stale evidence (other commit/budget, >24h) is STALE, never a pass; a gate that did not run is UNVERIFIED, not a pass. No composite score.`,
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
if (!summary.pass) process.exitCode = 1; /* stale/unverified/failed evidence cannot green CI */
