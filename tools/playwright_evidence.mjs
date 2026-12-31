// Playwright reporter sidecar: stamps the E2E run with commit/version/
// time/budget so quality_report.mjs can reject a stale playwright.json.
import { mkdirSync, writeFileSync } from 'node:fs';
import { evidenceStamp } from './evidence.mjs';
export default class EvidenceReporter {
  onEnd(result) {
    mkdirSync(new URL('../quality-report', import.meta.url), { recursive: true });
    writeFileSync(new URL('../quality-report/playwright-evidence.json', import.meta.url),
      JSON.stringify({ ...evidenceStamp(), status: result.status }, null, 2));
  }
}
