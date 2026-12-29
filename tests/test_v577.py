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
                  "$('#downloadProfile').addEventListener('click'",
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
        self.assertEqual(v.count('addEventListener'), 106)
    def test_version(self):
        self.assertIn("VERSION='v591'", read('sw.js'))
        self.assertIn('?v=591', read('index.html'))
        self.assertIn("SITE_VERSION='v591'", read('app.js'))
        self.assertIn('assets/app-profile.js?v=591', read('assets/app-views.js'))
        self.assertIn('assets/styles-profile.css?v=591', read('assets/app-views.js'))
if __name__ == '__main__':
    unittest.main()
