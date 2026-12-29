import pathlib, unittest
R = pathlib.Path(__file__).resolve().parents[1]
def read(p): return (R / p).read_text(encoding='utf-8')
class V576(unittest.TestCase):
    def test_drawer_cart_component_order_and_state(self):
        v = read('assets/app-views.js')
        self.assertIn('function bindDrawerAndCart(tabsFilters){', v)
        comp = v[v.index('function bindDrawerAndCart(tabsFilters){'):v.index('function bind(){')]
        for s in ("const {side,setSide}=tabsFilters;",
                  "$$('#drawer [data-close]')",
                  "$('#dBack')?.addEventListener('click',closeDrawer);",
                  "addEventListener('popstate'",
                  'if(tabsFilters.handleFilterPopstate(st))return;',
                  "document.addEventListener('keydown'",
                  "$('#dCart')?.addEventListener('click'",
                  "$('#cartBtn')?.addEventListener('click'",
                  "$$('#cartDrawer [data-cart-close]')",
                  "$('#cartImportMerge')?.addEventListener('click'",
                  "$('#cartImportReplace')?.addEventListener('click'",
                  "$('#cartImportCancel')?.addEventListener('click'",
                  "$('#cartClear')?.addEventListener('click'",
                  "$('#cartShare')?.addEventListener('click'",
                  "$('#dCopy').addEventListener('click'"):
            self.assertIn(s, comp)
        bind = v[v.index('function bind(){'):]
        order = [bind.index('bindDelegatedCards();'),
                 bind.index("$('#newWeekLayout')"),
                 bind.index("$('#newWeekAll')"),
                 bind.index('bindCatalogControls();'),
                 bind.index('bindTabsAndFilters();'),
                 bind.index('[role="radiogroup"]'),
                 bind.index("$('#loadRetry')"),
                 bind.index('bindDrawerAndCart(tabsFilters);'),
                 bind.index('bindProfileControls(showInAppNotice);')]
        self.assertEqual(order, sorted(order))
        body = bind[:bind.index('\n}\n') + 3]
        self.assertNotIn("addEventListener('popstate'", body)
        self.assertNotIn("$('#cartClear')", body)
        self.assertLess(body.count('\n'), 310)  # v580 shrank bind further; bound kept
        self.assertEqual(v.count('addEventListener'), 106)
    def test_version(self):
        self.assertIn("VERSION='v594'", read('sw.js'))
        self.assertIn('?v=594', read('index.html'))
        self.assertIn("SITE_VERSION='v594'", read('app.js'))
        self.assertIn('assets/app-profile.js?v=594', read('assets/app-views.js'))
        self.assertIn('assets/styles-profile.css?v=594', read('assets/app-views.js'))
if __name__ == '__main__':
    unittest.main()
