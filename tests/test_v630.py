import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V630(unittest.TestCase):
 def test_maskable_deferred_not_optional(self):
  s=(R/'sw.js').read_text()
  opt=s[s.index('const OPTIONAL='):s.index(';',s.index('const OPTIONAL='))]
  defer=s[s.index('const DEFERRED='):s.index(';',s.index('const DEFERRED='))]
  self.assertNotIn('logo-maskable',opt);self.assertIn('logo-maskable',defer)
  self.assertIn('data/events.json',opt)
if __name__=='__main__':unittest.main()
