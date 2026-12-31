import pathlib, unittest
R = pathlib.Path(__file__).resolve().parents[1]
V = (R / 'assets/app-views.js').read_text(encoding='utf-8')

class V693(unittest.TestCase):
    def test_focus_rescued_before_sidebar_inert(self):
        rescue = "if(side.contains(document.activeElement))btn?.focus({preventScroll:true});"
        inert = "side.setAttribute('inert','');side.setAttribute('aria-hidden','true');"
        self.assertIn(rescue, V)
        self.assertLess(V.index(rescue), V.index(inert))

    def test_resize_mobile_only_focus_rescued_to_desktop_toggle(self):
        self.assertIn("ae.classList.contains('mobile-only'))$('#desktopFilterToggle')?.focus({preventScroll:true})", V)

    def test_geometry_untouched(self):
        # rescue is focus-only: FLIP/inline geometry from v688/v689 stays
        self.assertIn("layout.style.gridTemplateColumns='0px minmax(0,1fr)'", V)
        self.assertIn("const flipEdge=document.documentElement.dir==='rtl'?'right':'left'", V)

if __name__ == '__main__':
    unittest.main()
