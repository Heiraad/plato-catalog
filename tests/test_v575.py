import re
import pathlib, unittest
R = pathlib.Path(__file__).resolve().parents[1]
def read(p): return (R / p).read_text(encoding='utf-8')
class V575(unittest.TestCase):
    def test_tabs_filters_component_order_and_state(self):
        v = read('assets/app-views.js')
        self.assertIn('function bindTabsAndFilters(){', v)
        comp = v[v.index('function bindTabsAndFilters(){'):v.index('function bind(){')]
        for s in ("const mainTabs=$$('.tab')",
                  "tab.addEventListener('click'",
                  "tab.addEventListener('keydown'",
                  "const side=$('#sidebar'), scrim=$('#scrim')",
                  "window.syncDesktopFilterToggle=(animate)=>{",
                  "let filterBackPending=false,filterReopened=false;",
                  "const setSide=(open,fromHistory)=>{",
                  "$('#filterBtn').addEventListener('click'",
                  "$('#closeSidebar').addEventListener('click'",
                  "scrim.addEventListener('click'",
                  "const handleFilterPopstate=st=>{",
                  "return {side,setSide,handleFilterPopstate};"):
            self.assertIn(s, comp)
        bind = v[v.index('function bind(){'):]
        order = [bind.index('bindDelegatedCards();'),
                 bind.index("$('#newWeekLayout')"),
                 bind.index("$('#newWeekAll')"),
                 bind.index('bindCatalogControls();'),
                 bind.index('bindTabsAndFilters();'),
                 bind.index('[role="radiogroup"]'),
                 bind.index('bindDrawerAndCart(tabsFilters);')]
        self.assertEqual(order, sorted(order))
        self.assertIn('const {side,setSide}=tabsFilters;', bind)
        self.assertIn('if(tabsFilters.handleFilterPopstate(st))return;', v)
        body = bind[:bind.index('\n}\n') + 3]
        self.assertNotIn('filterBackPending', body)
        self.assertLess(body.count('\n'), 360)
    def test_version(self):
        self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
        self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}')
        self.assertIn('platodex-version',read('app.js'))
        self.assertRegex(read('assets/app-views.js'),r'assets/app\-profile\.js\?h=[0-9a-f]{16}')
        self.assertRegex(read('assets/app-views.js'),r'assets/styles\-profile\.css\?h=[0-9a-f]{16}')
if __name__ == '__main__':
    unittest.main()
