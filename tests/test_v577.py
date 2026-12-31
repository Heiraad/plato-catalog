import re
import pathlib, unittest
R = pathlib.Path(__file__).resolve().parents[1]
def read(p): return (R / p).read_text(encoding='utf-8')
class V577(unittest.TestCase):
    def test_profile_component_order_and_state(self):
        v = read('assets/app-views.js')
        self.assertIn('function bindProfileControls(showInAppNotice){', v)
        comp = v[v.index('function bindProfileControls(showInAppNotice){'):v.index('function bind(){')]
        for s in ("$('#shareProfile').addEventListener('click'",
                  "$('#dTry')?.addEventListener('click'",
                  "dlWrap?.addEventListener('click'",
                  "$('#pbUndo')?.addEventListener('click',pbUndo)",
                  "$('#pbAddSetCart')?.addEventListener('click'",
                  "cardTap('#pbBanner','banner')",
                  "$('#clearProfile').addEventListener('click'",
                  "$('#pbUsername').addEventListener('input'",
                  "$('#pbBio')?.addEventListener('input'",
                  'initAvatarEditor();',
                  "$('#pbAvatar').addEventListener('change'",
                  "$('#pbAvatarClear').addEventListener('click'",
                  'function pbToggleIdentityPop(',
                  "$('#pbStarSkinToggle')?.addEventListener('click'",
                  "$('#pbColorToggle')?.addEventListener('click'",
                  "$('#pbColorSearch')?.addEventListener('input'"):
            self.assertIn(s, comp)
        # segment order inside the component is the original registration order
        order = [comp.index("$('#shareProfile')"), comp.index("$('#dTry')"),
                 comp.index("$('#downloadProfile')"), comp.index("$('#pbUndo')"),
                 comp.index("$('#clearProfile')"), comp.index("$('#pbUsername')"),
                 comp.index('initAvatarEditor();'), comp.index("$('#pbColorToggle')")]
        self.assertEqual(order, sorted(order))
        bind = v[v.index('function bind(){'):]
        order = [bind.index('bindDelegatedCards();'),
                 bind.index("$('#newWeekLayout')"),
                 bind.index('bindCatalogControls();'),
                 bind.index('bindTabsAndFilters();'),
                 bind.index("$('#loadRetry')"),
                 bind.index('bindDrawerAndCart(tabsFilters);'),
                 bind.index('bindProfileControls(showInAppNotice);')]
        self.assertEqual(order, sorted(order))
        body = bind[:bind.index('\n}\n') + 3]
        self.assertNotIn("$('#shareProfile')", body)
        self.assertNotIn("$('#pbUsername')", body)
        self.assertLess(body.count('\n'), 160)
        self.assertEqual(v.count('addEventListener'), 116)  # v638 download chooser; v692 catalog freshness visibility; v697 weserv origin-load probe
    def test_version(self):
        self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
        self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}')
        self.assertIn('platodex-version',read('app.js'))
        self.assertRegex(read('assets/app-views.js'),r'assets/app\-profile\.js\?h=[0-9a-f]{16}')
        self.assertRegex(read('assets/app-views.js'),r'assets/styles\-profile\.css\?h=[0-9a-f]{16}')
if __name__ == '__main__':
    unittest.main()
