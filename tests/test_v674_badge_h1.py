import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
class BadgeH1674(unittest.TestCase):
 def test_badge_clip_guards(self):
  self.assertIn('.badge{font-size:10px;font-weight:800;letter-spacing:.06em;line-height:1.2',(R/'styles.css').read_text())
  a=(R/'app.js').read_text()
  self.assertIn("compact&&badges.length===2",a)
  self.assertIn("const base=badges.length===2?8:8.5",a)
 def test_mobile_h1_stays_in_a11y_tree(self):
  s=(R/'styles.css').read_text()
  self.assertIn('.topbar .brand{display:block!important;position:absolute!important;width:1px!important',s)
  self.assertIn('<h1>Plato<span class="brand-dex">Dex</span></h1>',(R/'index.html').read_text())
if __name__=='__main__':unittest.main()
