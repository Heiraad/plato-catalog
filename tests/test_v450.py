import pathlib, unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(rel): return (R/rel).read_text(encoding="utf-8")
class V450FitQueueAnimCancelTests(unittest.TestCase):
    def test_version(self):
        self.assertIn("?v=532", read("index.html")); self.assertIn("VERSION='v532'", read("sw.js"))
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
