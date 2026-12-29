import re
import pathlib, unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(rel):
 s=(R/rel).read_text(encoding="utf-8")
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if rel=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if rel=='assets/styles-views.css' else s
class V452TimeoutSwTests(unittest.TestCase):
    def test_version(self):
        self.assertRegex(read("index.html"),r'\?h=[0-9a-f]{16}'); self.assertRegex(read("sw.js"),r"VERSION='v\d+'")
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
        self.assertNotIn("OPTIONAL.map(warm)", sw)  # v454: warming moved to idle message
if __name__=="__main__": unittest.main()
