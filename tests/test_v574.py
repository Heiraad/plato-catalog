import re
import pathlib, re, unittest
R = pathlib.Path(__file__).resolve().parents[1]
def read(p): return (R / p).read_text(encoding='utf-8')
class V574(unittest.TestCase):
    def test_bind_split_component1_order_preserved(self):
        v = read('assets/app-views.js')
        self.assertIn('function bindDelegatedCards(){', v)
        self.assertIn('function bindCatalogControls(){', v)
        bind = v[v.index('function bind(){'):]
        # registration order: delegated, new-week, controls, tabs
        order = [bind.index('bindDelegatedCards();'),
                 bind.index("$('#newWeekLayout')"),
                 bind.index("$('#newWeekAll')"),
                 bind.index('bindCatalogControls();'),
                 bind.index("bindTabsAndFilters();")]
        self.assertEqual(order, sorted(order))
        delegated = v[v.index('function bindDelegatedCards(){'):v.index('function bindCatalogControls(){')]
        for s in ("document.addEventListener('pointerdown'",
                  "document.addEventListener('error'",
                  "document.addEventListener('click'",
                  "closest('.quick-add')", "closest('.cart-remove')"):
            self.assertIn(s, delegated)
        controls = v[v.index('function bindCatalogControls(){'):v.index('function bind(){')]
        for s in ("$('#search')", "#currencySeg button", "#priceMin",
                  "$('#animatedOnly')", "$('#sort')", "$('#clearFilters')",
                  "$('#loadMore')", "#categoryNav a[data-category]", "$('#langSel')"):
            self.assertIn(s, controls)
        # bind() shrank from 536 lines; no listener dropped in the move
        body = bind[:bind.index('\n}\n') + 3]
        self.assertLess(body.count('\n'), 470)
    def test_dead_css_removed_live_rules_kept(self):
        css = read('styles.css') + read('assets/styles-views.css')
        for dead in ('.skeleton{', 'skeletonPulse', '.audio-pick',
                     '.top-pill-text-inner', '.pb2-tile',
                     '.pb2-color-group h5', 'body.nw-fading .new-week'):
            self.assertNotIn(dead, css)
        # live grouped/negated rules survive verbatim
        self.assertIn('#sort,.pb2-sort{font-size:16px!important}', css)
        self.assertIn('body:not(.nw-fading) .new-week,body:not(.nw-fading) #grid{transition:opacity .22s ease}', css)
        self.assertIn('.card.selected,.hue.active,[aria-pressed="true"]', css)
        for f in ('styles.css', 'assets/styles-views.css', 'assets/styles-profile.css'):
            s = read(f)
            self.assertEqual(s.count('{'), s.count('}'), f)
    def test_version(self):
        self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
        self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}')
        self.assertIn('platodex-version',read('app.js'))
        self.assertRegex(read('assets/app-views.js'),r'assets/app\-profile\.js\?h=[0-9a-f]{16}')
if __name__ == '__main__':
    unittest.main()
