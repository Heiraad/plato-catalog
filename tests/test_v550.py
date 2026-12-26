import pathlib,re,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):return (R/p).read_text(encoding='utf-8')
class V550(unittest.TestCase):
 def test_one_shot_lock_and_window(self):
  js=read('assets/app-profile.js')
  self.assertIn('pbIdentityAlignedField===el||pbUserScrolledInKb',js)
  self.assertIn('const anchor=el.closest',js)
  self.assertNotIn("document.querySelector('#pbBio')",js.split('v550 owner framing')[1].split('const needFix')[0])
  vals=[int(x) for x in re.findall(r'pbAligningUntil=performance\.now\(\)\+(\d+)',js)]
  self.assertTrue(vals and max(vals)<=180,vals)
  self.assertIn("SITE_VERSION='v550'",read('app.js'))
if __name__=='__main__':unittest.main()
