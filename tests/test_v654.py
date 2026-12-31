import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
class T(unittest.TestCase):
 def test_shop_checkout_safety(self):
  s=(R/'assets/shop/index.html').read_text()
  self.assertIn('splitOrder',s);self.assertIn('armSendingReset',s)
  self.assertIn('start.length>64',s);self.assertIn('Content-Security-Policy',s)
  self.assertIn('Math.round((base*(1+markup/100))/step)*step',s)
  self.assertNotIn("it[9]>0?` / ${fmt(it[9])}",s)
  self.assertIn('(est(a)===null)-(est(b)===null)',s)
if __name__=='__main__':unittest.main()
