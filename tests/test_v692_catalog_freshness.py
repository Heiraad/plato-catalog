import pathlib, unittest
R = pathlib.Path(__file__).resolve().parents[1]
V = (R / 'assets/app-views.js').read_text(encoding='utf-8')

class V692(unittest.TestCase):
    def test_visibility_return_over_one_hour_refetches_network_first(self):
        self.assertIn("document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshCatalogIfStale()})", V)
        self.assertIn('now-catalogFreshAt<3600000', V)
        self.assertIn("fetch('data/items.json',{cache:'no-store'", V)
        self.assertIn('catalogFreshAt=Date.now(); /* v692 P2-01 freshness clock starts at boot load */', V)

    def test_unchanged_fingerprint_never_reapplies(self):
        guard = "if(!fp||fp===DATA.meta.catalog_fingerprint)return; /* unchanged: no re-apply */"
        self.assertIn(guard, V)
        # fingerprint compare happens before the DATA swap
        self.assertLess(V.index(guard), V.index('DATA=candidate; ITEMS=DATA.items;'))
        self.assertIn('validateItemsData(candidate); /* same fail-closed contract as boot */', V)

    def test_changed_fingerprint_reapplies_chunked(self):
        for needle in ('await buildNormCache(); /* chunked: 2,000-item slices, as boot */',
                       'if(filtersBuilt)await buildFiltersChunked();',
                       'await applyFiltersChunked(true); /* keep scroll, chunked scan/sort */',
                       'catalogStale=true; /* catalog rebuilds chunked on return */'):
            self.assertIn(needle, V)

    def test_single_flight_and_failure_throttle(self):
        self.assertIn('if(catalogFreshBusy||document.hidden||!DATA||!catalogFreshAt)return;', V)
        self.assertIn('catalogFreshRetryAt=Date.now()+300000;', V)
        self.assertIn('finally{catalogFreshBusy=false}', V)

    def test_filter_indices_remapped_by_name_and_focus_restored(self):
        self.assertIn("state.types=new Set(oldTypes.map(n=>DATA.types.indexOf(n))", V)
        self.assertIn("state.hues=new Set(oldHues.map(n=>DATA.hues.indexOf(n))", V)
        self.assertIn('const focusKey=catalogFocusKey();', V)

if __name__ == '__main__':
    unittest.main()
