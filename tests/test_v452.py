import pathlib, unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(rel): return (R/rel).read_text(encoding="utf-8")
class V452TimeoutSwTests(unittest.TestCase):
    def test_version(self):
        self.assertIn("?v=452", read("index.html")); self.assertIn("VERSION='v452'", read("sw.js"))
    def test_fetch_timeout_helper_used(self):
        js=read("assets/app-views.js")
        self.assertIn("function fetchJsonTimeout(url,ms=12000)", js)
        for u in ("data/profile-assets.json","data/id-colors.json","data/events.json"):
            self.assertIn(f"fetchJsonTimeout('{u}')", js)
        self.assertIn("fetchJsonTimeout('data/details/'+shard+'.json')", js)
    def test_sw_activation_not_blocked_and_old_cache_kept(self):
        sw=read("sw.js")
        self.assertIn("v452: claim first", sw)
        self.assertIn("keep previous core cache", sw)
        # claim before optional warm
        self.assertLess(sw.index("await self.clients.claim()"), sw.index("OPTIONAL.map(warm)"))
if __name__=="__main__": unittest.main()
