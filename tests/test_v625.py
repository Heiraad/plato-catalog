import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V625(unittest.TestCase):
 def test_restore_not_killed_by_tile_switch(self):
  base=(R/'styles.css').read_text(); views=(R/'assets/styles-views.css').read_text(); app=(R/'app.js').read_text()
  self.assertIn('.cart-row:not(.cart-row-restoring){animation:none!important}',base)
  self.assertNotIn('.pb2-item,.cart-row{animation:none!important}',base)
  self.assertIn('cartRowRestore .72s',views); self.assertIn('translateY(46px) scale(.92)',views)
  self.assertIn('restoreIndex++*75,300',app)
  self.assertIn('.cart-row-restoring{animation:none!important}',views) # reduced motion stays
if __name__=='__main__':unittest.main()
