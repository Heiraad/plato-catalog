import json, pathlib, unittest
R = pathlib.Path(__file__).resolve().parents[1]

class QualityEngine(unittest.TestCase):
    def test_package_scripts_and_pinned_devdeps(self):
        pkg = json.loads((R / 'package.json').read_text())
        self.assertTrue(pkg['private'])
        for script in ('test:e2e', 'test:a11y', 'test:soak', 'test:lighthouse', 'quality:report', 'quality'):
            self.assertIn(script, pkg['scripts'])
        for dep in ('@playwright/test', '@axe-core/playwright', 'lighthouse', 'chrome-launcher'):
            self.assertIn(dep, pkg['devDependencies'])
            self.assertRegex(pkg['devDependencies'][dep], r'^\d+\.\d+\.\d+$')  # pinned exact
        self.assertNotIn('dependencies', pkg)  # site ships zero deps

    def test_playwright_projects_and_report(self):
        cfg = (R / 'playwright.config.mjs').read_text()
        for needle in ("name: 'desktop'", "name: 'mobile'", "name: 'rtl-desktop'",
                       'quality-report/playwright.json', 'CHROME_BIN', 'BASE_URL'):
            self.assertIn(needle, cfg)

    def test_e2e_coverage_surfaces(self):
        specs = ''.join(p.read_text() for p in sorted((R / 'tests-e2e').glob('*.spec.mjs')))
        for needle in ('catalog boots', 'profile builder', 'events view renders',
                       'cart: quick-add', 'shop shell renders', 'RTL (fa) catalog',
                       '@a11y catalog', 'AxeBuilder', 'wcag2aa'):
            self.assertIn(needle, specs)

    def test_lighthouse_and_soak_budgets_wired(self):
        lh = (R / 'tools/lighthouse.mjs').read_text()
        self.assertIn('budget.json', lh)
        self.assertIn('quality-report/lighthouse.json', lh)
        soak = (R / 'tools/perf_soak.mjs').read_text()
        for needle in ('soak-budget.json', 'longtask', 'quality-report/soak.json',
                       'takeHeapSnapshot', 'JSEventListeners'):
            self.assertIn(needle, soak)

    def test_report_aggregator_honest_unverified(self):
        rep = (R / 'tools/quality_report.mjs').read_text()
        self.assertIn('UNVERIFIED', rep)
        self.assertIn('QUALITY-REPORT.md', rep)

    def test_evidence_stamp_and_stale_rejection(self):
        ev = (R / 'tools/evidence.mjs').read_text()
        for needle in ('GITHUB_SHA', 'budgetHash', 'stampFresh', 'stale'):
            self.assertIn(needle, ev)
        rep = (R / 'tools/quality_report.mjs').read_text()
        self.assertIn('STALE', rep); self.assertIn('previous', rep)
        self.assertIn('playwright_evidence', (R / 'playwright.config.mjs').read_text())
        for f in ('tools/lighthouse.mjs', 'tools/perf_soak.mjs'):
            self.assertIn('evidenceStamp()', (R / f).read_text(), f)
        lh = (R / 'tools/lighthouse.mjs').read_text()
        self.assertIn('firstPartyKB', lh); self.assertIn('chromium_headless_shell', lh)
        soak = (R / 'tools/perf_soak.mjs').read_text()
        for needle in ('afterWarm', 'interactionMaxMs', 'not field INP'):
            self.assertIn(needle, soak)

    def test_workflow_patch_for_owner(self):
        wf = (R / 'docs/github-workflow-quality.yml').read_text()
        for needle in ('actions/upload-artifact', 'quality-report/', 'npm ci',
                       'playwright install', 'npm run test:e2e'):
            self.assertIn(needle, wf)
        doc = (R / 'docs/QUALITY.md').read_text()
        self.assertIn('workflow', doc)
        self.assertIn('UNVERIFIED', doc)

if __name__ == '__main__':
    unittest.main()
