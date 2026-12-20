import pathlib,unittest,sys
ROOT=pathlib.Path(__file__).resolve().parent.parent;sys.path.insert(0,str(ROOT))
import build_seo,update_catalog
class V309(unittest.TestCase):
 def test_malformed_profile_guard(self):
  s=(ROOT/'build_profile_assets.py').read_text(encoding='utf-8')
  self.assertIn('isinstance(prof, dict)',s);self.assertIn('[0-9a-f]{16}',s)
 def test_parsed_out_all_or_nothing(self):
  out=['keep']
  bad={"rows":[["1","Banner","X",{"display":'<i class="x">',"@data-order":"5"},"i",0,0,0,0,0,0]],"media":{}}
  with self.assertRaises(ValueError):update_catalog.validate(bad,min_rows=0,parsed_out=out)
  self.assertEqual(out,['keep'])
 def test_head_host_pin(self):
  s=(ROOT/'update_catalog.py').read_text(encoding='utf-8')
  self.assertIn('final.hostname == "profile.platocdn.com"',s)
  self.assertFalse(update_catalog._head_ok('../etc/passwd'))
 def test_seo_fb_counts_cap(self):
  self.assertIn('if(im.dataset.fb){if(vis&&im.dataset.in',build_seo.ANIM_SCRIPT)
if __name__=='__main__':unittest.main()
