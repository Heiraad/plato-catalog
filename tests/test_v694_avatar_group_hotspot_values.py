import pathlib, unittest
R = pathlib.Path(__file__).resolve().parents[1]
APP = (R / 'app.js').read_text(encoding='utf-8')
IDX = (R / 'index.html').read_text(encoding='utf-8')
PROF = (R / 'assets/app-profile.js').read_text(encoding='utf-8')

class V694(unittest.TestCase):
    def test_avatar_stage_role_group(self):
        self.assertIn('<div id="avatarStage" class="avatar-stage" role="group" tabindex="0" aria-describedby="avatarEditorHint"', IDX)

    def test_hotspot_labels_include_current_value(self):
        for needle in ("set('#pbBanner','banner',itemName(profile.banner));",
                       "set('#pbFrame','frame',itemName(profile.frame));",
                       "set('#pbBubble','chatBubble',itemName(profile.bubble)+'. '+($('#pbBioText')?.textContent||''));",
                       "set('#pbBadgeArt','badge',itemName(profile.badge));",
                       "set('#pbName','username',pbUser||PB_DEFAULT_USER);",
                       "set('#pbStars','stars',fmt(stars));",
                       "const itemName=id=>{const it=id&&byId.get(id);return it?it[1]:t('none')};"):
            self.assertIn(needle, APP)

    def test_labels_refresh_on_language_and_render(self):
        self.assertIn('syncPreviewHotspotLabels(); /* v568 D1 + v694 P2-09 current value */', APP)
        self.assertIn('syncPreviewHotspotLabels(); /* v694 P2-09: labels carry current values */', PROF)

if __name__ == '__main__':
    unittest.main()
