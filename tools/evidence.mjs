// Shared evidence stamp: every quality gate result carries the commit,
// app version, generation time and budget hash it was measured under,
// so a stale report can never pass as current (audit v698 P1).
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
const root = new URL('..', import.meta.url);
export function evidenceStamp() {
  let sha = process.env.GITHUB_SHA || '';
  if (!sha) { try { sha = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(); } catch { sha = 'unknown'; } }
  let version = 'unknown';
  try { version = (readFileSync(new URL('index.html', root), 'utf8').match(/\?v=(\d+)/) || [])[1] || 'unknown'; } catch {}
  const hash = f => { try { return createHash('sha256').update(readFileSync(new URL(f, root))).digest('hex').slice(0, 16); } catch { return 'missing'; } };
  return { sha, appVersion: 'v' + version, generatedAt: new Date().toISOString(),
    budgetHash: hash('budget.json'), soakBudgetHash: hash('tools/soak-budget.json') };
}
export function stampFresh(ev, now = evidenceStamp(), maxAgeMs = 24 * 3600e3) {
  if (!ev || !ev.sha || ev.sha === 'unknown') return 'missing evidence stamp';
  if (now.sha !== 'unknown' && ev.sha !== now.sha) return `stale: measured at ${ev.sha.slice(0,8)}, HEAD is ${now.sha.slice(0,8)}`;
  if (ev.budgetHash !== now.budgetHash || ev.soakBudgetHash !== now.soakBudgetHash) return 'stale: budget changed since measurement';
  const age = Date.now() - Date.parse(ev.generatedAt || '');
  if (!(age >= 0 && age <= maxAgeMs)) return 'stale: evidence older than 24h or undated';
  return null;
}
