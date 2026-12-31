import json, pathlib, unittest
R = pathlib.Path(__file__).resolve().parents[1]

class QualityEngine(unittest.TestCase):
    def test_package_scripts_and_pinned_devdeps(self):
        pkg = json.loads((R / 'package.json').read_text())
        self.assertTrue(pkg['private'])
        for script in ('test:e2e', 'test:a11y', 'test:soak', 'test:lighthouse', 'quality:report', 'quality'):
            self.assertIn(script, pkg['scripts'])
        for dep in ('@playwright/test', '@axe-core/playwright'):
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

if __name__ == '__main__':
    unittest.main()
