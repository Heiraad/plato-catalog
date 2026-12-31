import re
import pathlib, unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(rel):
 s=(R/rel).read_text(encoding="utf-8")
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if rel=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if rel=='assets/styles-views.css' else s
class V453DocsA11yTests(unittest.TestCase):
    def test_version(self):
        self.assertRegex(read("index.html"),r'\?h=[0-9a-f]{16}'); self.assertRegex(read("sw.js"),r"VERSION='v\d+'")
    def test_readme_architecture_current(self):
        md=read("README.md")
        self.assertNotIn("exact top/bottom spacers", md)
        self.assertNotIn("Catalog-window thumbs load eagerly", md)
        self.assertIn("v443", md); self.assertIn("preload", md.lower())
    def test_no_v445_drift(self):
        self.assertNotIn("v445 experiment", read("assets/app-views.js"))
        self.assertNotIn("v445 EXPERIMENT", read("assets/app-views.js"))
    def test_profile_tabs_semantics(self):
        html=read("index.html")
        for tab in ("identity","banner","frame","bubble","badge","set"):
            self.assertIn(f'id="pb-tab-{tab}"', html)
        for tab in ("identity","set"):  # panels exist pre-lazy
            self.assertIn(f'aria-controls="pb-panel-{tab}"', html)
        for tab in ("banner","frame","bubble","badge"):
            # v700: picker panels are lazy; no dangling aria-controls
            # pre-load, roving tabindex, syncPbTabs wires aria-controls
            self.assertNotIn(f'aria-controls="pb-panel-{tab}"', html)
            self.assertIn(f'id="pb-tab-{tab}" data-pb-tab="{tab}" aria-selected="false" tabindex="-1"', html)
        self.assertIn("b.setAttribute('aria-controls',panel.id)", read("assets/app-views.js"))
        self.assertIn('id="pb-panel-identity" role="tabpanel" aria-labelledby="pb-tab-identity"', html)
        self.assertIn('id="pb-panel-set" role="tabpanel" aria-labelledby="pb-tab-set"', html)
        self.assertIn('id="pb-panel-${slot}" role="tabpanel" aria-labelledby="pb-tab-${slot}"', read("assets/app-views.js"))
    def test_href_fallbacks_and_labels(self):
        html=read("index.html")
        self.assertIn('id="dPlatopedia" class="ghost linkbtn" href="https://platopedia.com/"', html)
        self.assertIn('id="reportGithub" class="ghost" href="https://github.com/Heiraad/plato-catalog/issues/new/choose"', html)
        self.assertIn('id="newWeekLayout" class="ghost small nw-layout" aria-label="Toggle layout"', html)
    def test_audio_focus_touch(self):
        css=read("assets/styles-views.css")
        self.assertIn("v453 a11y", css)
        self.assertIn(".audio-seek:focus-visible", css)
if __name__=="__main__": unittest.main()
