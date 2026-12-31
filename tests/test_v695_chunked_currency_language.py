import pathlib, unittest
R = pathlib.Path(__file__).resolve().parent.parent
def read(p): return (R / p).read_text(encoding='utf-8')

class V695Tests(unittest.TestCase):
    def test_currency_fade_rebuilds_chunked_while_invisible(self):
        app = read('app.js')
        self.assertIn('const landed=await applyFiltersChunked(true,true);', app)
        self.assertIn('if(!landed||token!==curGridToken||state.view!==\'catalog\')return;', app)
        # fade-in happens after the chunked run lands, not before
        self.assertLess(app.index('await applyFiltersChunked(true,true)'),
                        app.index("opacity:.55,transform:'scale(.993)'"))
        # reduced-motion stays a documented sync exception
        self.assertIn('v695 P2-02 sync exception: reduced-motion', app)
        self.assertIn('if(reduce||!grid||!grid.animate){applyFilters(false,true);return}', app)

    def test_language_switch_rebuilds_chunked(self):
        app = read('app.js')
        self.assertIn('buildFiltersChunked().then(ok=>{if(ok&&state.view===\'catalog\'', app)
        self.assertIn('return applyFiltersChunked(true)', app)
        self.assertNotIn('buildFilters();scheduleFilters();applyFilters(true)', app)

    def test_view_return_sync_exception_commented(self):
        views = read('assets/app-views.js')
        self.assertIn('v695 P2-02 sync exception: view return renders in the tap', views)
        self.assertIn('else if(catalogStale&&DATA){buildFilters();applyFilters(true)}', views)
        app = read('app.js')
        self.assertIn('Sync applyFilters stays only where paint does not allow a yield', app)

if __name__ == '__main__':
    unittest.main()
