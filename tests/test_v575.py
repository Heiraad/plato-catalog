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
                  "window.syncDesktopFilterToggle=()=>{",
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
        self.assertIn("VERSION='v603'", read('sw.js'))
        self.assertIn('?v=603', read('index.html'))
        self.assertIn("SITE_VERSION='v603'", read('app.js'))
        self.assertIn('assets/app-profile.js?v=603', read('assets/app-views.js'))
        self.assertIn('assets/styles-profile.css?v=603', read('assets/app-views.js'))
if __name__ == '__main__':
    unittest.main()
