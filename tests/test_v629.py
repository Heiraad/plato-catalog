import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V629(unittest.TestCase):
 def test_health_no_local_path(self):
  self.assertNotIn('~/workspace',(R/'data/health.json').read_text())
  self.assertNotIn('return "~" + path',(R/'update_catalog.py').read_text())
 def test_clear_focus_announce(self):
  v=(R/'assets/app-views.js').read_text();seg=v[v.index("$('#clearProfile')"):v.index('let pbSaveDeb')]
  self.assertNotIn('btn.disabled=true',seg);self.assertIn("live.textContent=t('cleared')",seg);self.assertIn('id="srLive"',(R/'index.html').read_text())
 def test_cart_restoring_cleanup_and_swipe_reset(self):
  self.assertIn("animationName==='cartRowRestoreGlow'",(R/'app.js').read_text())
  v=(R/'assets/app-views.js').read_text()
  self.assertIn("addEventListener('pointerleave',reset",v)
  self.assertIn("addEventListener('lostpointercapture',reset",v)
if __name__=='__main__':unittest.main()
