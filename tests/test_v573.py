import pathlib, unittest
R = pathlib.Path(__file__).resolve().parents[1]
def read(p): return (R / p).read_text(encoding='utf-8')
class V573(unittest.TestCase):
    def test_b1_profile_not_precached_idle_warm_kept(self):
        sw = read('sw.js')
        req = sw.split('const REQUIRED=')[1].split('];')[0]
        prof = sw.split('const PROFILE=')[1].split('];')[0]
        opt = sw.split('const OPTIONAL=')[1].split('];')[0]
        for name in ('app-profile', 'styles-profile'):
            self.assertNotIn(name, req)
            self.assertNotIn(name, opt)  # never preserved from old cache
            self.assertIn(name, prof)
        self.assertIn('...REQUIRED,...PROFILE,...OPTIONAL', sw)  # trim-protected once cached
        views = read('assets/app-views.js')
        # idle warm after catalog ready, never Data Saver: first switch
        # normally instant without install precache
        self.assertIn('saveData()', views)
        self.assertNotIn('loadProfile().then(ok=>{if(ok)loadPbAssets()})', views)  # v607 byte-warm only
        self.assertIn('assets/app-profile.js?v=607', views)
        self.assertIn('assets/styles-profile.css?v=607', views)
    def test_version(self):
        self.assertIn("VERSION='v607'", read('sw.js'))
        self.assertIn('?v=607', read('index.html'))
        self.assertIn("SITE_VERSION='v607'", read('app.js'))
if __name__ == '__main__':
    unittest.main()
