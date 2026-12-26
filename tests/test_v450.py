import pathlib, unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(rel):
 s=(R/rel).read_text(encoding="utf-8")
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if rel=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if rel=='assets/styles-views.css' else s
class V450FitQueueAnimCancelTests(unittest.TestCase):
    def test_version(self):
        self.assertIn("?v=550", read("index.html")); self.assertIn("VERSION='v550'", read("sw.js"))
    def test_fitqueue_cleared_on_fast_fling(self):
        js=read("app.js")
        self.assertIn("fitQueue.clear(); /* v450:", js)
    def test_anim_preload_cancellable(self):
        js=read("app.js")
        self.assertIn("const animPreloads=new WeakMap()", js)
        self.assertIn("function cancelAnimPreload(img)", js)
        self.assertIn("animPreloads.set(img,entry)", js)
        # cancel on unwatch + hidden
        self.assertGreaterEqual(js.count("cancelAnimPreload("), 4)
if __name__=="__main__": unittest.main()
