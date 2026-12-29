import pathlib,re,unittest
R=pathlib.Path(__file__).resolve().parents[1]
FILES={'styles.css':434,'assets/styles-views.css':533,'assets/styles-profile.css':844}
class GlassBudget(unittest.TestCase):
 def test_important_ceilings(self):
  for f,cap in FILES.items():
   n=(R/f).read_text(encoding='utf-8').count('!important')
   self.assertLessEqual(n,cap,f'{f} !important {n}>{cap}: lower ceiling when reducing, never raise')
 def test_blur_radii_allowlist(self):
  allowed={1,10,14,16,18,20,22,24,26,28}
  for f in FILES:
   s=(R/f).read_text(encoding='utf-8')
   radii={int(x) for x in re.findall(r'blur\((\d+)px\)',s)}
   radii|={int(x) for x in re.findall(r'--glass-blur-[a-z0-9-]+:(\d+)px',s)}
   self.assertLessEqual(radii,allowed,f)
 def test_none_kill_counts_pinned(self):
  self.assertEqual((R/'assets/styles-views.css').read_text().count('backdrop-filter:none!important'),42)
  self.assertEqual((R/'assets/styles-profile.css').read_text().count('backdrop-filter:none!important'),80)
if __name__=='__main__':unittest.main()
