import pathlib, unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(rel): return (R/rel).read_text(encoding="utf-8")
class V451BlurGuardsTests(unittest.TestCase):
    def test_version(self):
        self.assertIn("?v=474", read("index.html")); self.assertIn("VERSION='v474'", read("sw.js"))
    def test_final_guard_block_is_last(self):
        css=read("assets/styles-views.css")
        self.assertIn("v451 final guards", css)
        self.assertGreater(css.index("v451 final guards"), css.index("blur(18px) saturate(115%)"))
        tail=css[css.index("v451 final guards"):]
        self.assertIn(".topbar #langBtn", tail)
        self.assertIn("backdrop-filter:none!important", tail)
        self.assertIn("prefers-reduced-transparency", tail)
        self.assertIn("prefers-reduced-data", tail)
        self.assertIn("prefers-reduced-motion", tail)
        self.assertIn('data-saver="on"', tail)
if __name__=="__main__": unittest.main()
