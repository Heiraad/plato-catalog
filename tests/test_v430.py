import re
import pathlib, unittest

R = pathlib.Path(__file__).resolve().parent.parent


def read(rel):
    s=(R / rel).read_text(encoding="utf-8")
    return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if rel=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if rel=='assets/styles-views.css' else s


class V430RefreshGhostAndAuditTests(unittest.TestCase):
    def test_version_everywhere(self):
        self.assertRegex(read("index.html"),r'\?h=[0-9a-f]{16}')
        self.assertRegex(read("sw.js"),r"VERSION='v\d+'")
        self.assertRegex(read("README.md"),r'assets/social\-preview\.png\?h=[0-9a-f]{16}')
        for p in (R / "categories").glob("*.html"):
            self.assertRegex(p.read_text(encoding="utf-8"),r'assets/social\-preview\.png\?h=[0-9a-f]{16}')

    def test_refresh_paints_catalog_once(self):
        html, css, views = read("index.html"), read("styles.css"), read("assets/app-views.js")
        # No skeleton second page in the static shell.
        self.assertNotIn('class="skeleton"', html)
        # Layout invisible (space reserved) until first complete render,
        # revealed with the error on load failure, no-JS unaffected.
        self.assertIn('html[data-boot-view] body[data-view="catalog"]:not(.data-ready) .layout,html[data-boot-view] body[data-view="catalog"]:not(.data-ready) #categoryNav', css)
        self.assertIn(':has(#loadError:not([hidden])) .layout,', css)
        # data-ready is added after the render branch, not on data load.
        init = views[views.index("async function init()"):]
        self.assertLess(init.index("document.body.classList.add('data-ready')"),
                        init.index("}catch(err){"))
        self.assertNotIn("document.body.classList.add('data-ready'); dbg('data loaded'", views)
        # Filters complete before first paint (v526: boot defers to the
        # chunked slices in init, still before .data-ready).
        self.assertIn("else if(!deferCatalog){buildFilters();scheduleFilters();applyFilters(true)}", read("app.js"))
        self.assertIn("await applyFiltersChunked(true)", views)

    def test_scroll_lock_p0(self):
        css, app = read("styles.css"), read("app.js")
        self.assertIn("#loadMore,#empty,.footer-categories,.site-footer{overflow-anchor:none}", css)
        self.assertIn("function renderMore(fillDepth=0)", app)
        self.assertIn("if(fillDepth<4)yield* renderMoreGen(fillDepth+1)", app)  # v526 generator, same fill bound
        self.assertNotIn("innerHeight+300)renderMore();", app)

    def test_search_and_type_hash(self):
        views, app = read("assets/app-views.js"), read("app.js")
        self.assertIn("const qv=$('#search')?.value??''; if(qv!==state.q){state.q=qv;catalogStale=true}", views)
        self.assertIn("location.hash.startsWith('#type=')", app)
        self.assertIn("history.replaceState(history.state,'',location.pathname+location.search)", app)

    def test_gif_and_avatar_blob(self):
        views, app = read("assets/app-views.js"), read("app.js")
        self.assertEqual(views.count("3*(1<<((packed&0x07)+1))"), 1)
        self.assertEqual(views.count("3*(1<<((ip&0x07)+1))"), 1)
        self.assertNotIn("2<<((packed&0x07)+1)", views)
        self.assertIn("pbAvatarRegistry.values()].some(e=>e.url===pbAvatar)", app)

    def test_editor_shortcut_and_assets_retry(self):
        views = read("assets/app-views.js")
        self.assertIn("||!$('#reportCenter')?.hidden||!!($('#darkConfirm')&&!$('#darkConfirm').hidden); /* v537 G4", views)
        self.assertIn("if(!PB_ASSETS)pbAssetsPromise=null", views)
        self.assertIn("detailFallbackPromise", views)
        self.assertIn("if(im.dataset.animSrc)im.dataset.animSrc=im.dataset.orig", views)

    def test_cart_import_dom_and_save_failure(self):
        app = read("app.js")
        self.assertIn("preview built both 200-row lists", app)
        self.assertIn("cart=before; pendingCartImport=pending;", app)
        self.assertIn("cancel/close frees preview DOM", app)

    def test_events_independent_of_catalog(self):
        views = read("assets/app-views.js")
        self.assertIn("if(state.view==='events')renderEvents(); /* v430 audit:", views)
        self.assertIn("AbortSignal.timeout(20000)", views)

    def test_accessible_names(self):
        views, html = read("assets/app-views.js"), read("index.html")
        self.assertIn("lang.toUpperCase()+' · Language", views)
        self.assertIn('aria-hidden="true"', views)
        self.assertIn('<button type="button" class="ghost filelabel">', html)
        self.assertNotIn("setAttribute('role','button')", views)


if __name__ == "__main__":
    unittest.main()
