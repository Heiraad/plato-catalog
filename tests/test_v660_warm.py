import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
class WarmDiet(unittest.TestCase):
 def test_es_fr_no_latin_ext_warm(self):
  sw=(R/'sw.js').read_text()
  line=[l for l in sw.splitlines() if l.startswith('const LANG_FONTS')][0]
  self.assertNotIn("es:['assets/fonts/inter-latin.woff2','assets/fonts/inter-latin-ext.woff2']",line)
  self.assertIn("es:['assets/fonts/inter-latin.woff2']",line)
  self.assertIn("fr:['assets/fonts/inter-latin.woff2']",line)
 def test_no_forced_idle_timeout(self):
  v=(R/'assets/app-views.js').read_text()
  self.assertIn('requestIdleCallback(warm);else setTimeout(warm,2500)',v)
if __name__=='__main__':unittest.main()
