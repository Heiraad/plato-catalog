import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1];read=lambda p:(R/p).read_text(encoding='utf-8')
def lum(rgb):
 def f(c):
  c=c/255;return c/12.92 if c<=.03928 else ((c+.055)/1.055)**2.4
 r,g,b=[f(x) for x in rgb];return .2126*r+.7152*g+.0722*b
def ratio(a,b):
 x,y=sorted([lum(a),lum(b)],reverse=True);return (x+.05)/(y+.05)
def comp(layers):
 out=(255,255,255)
 for rgb,a in layers:out=tuple(rgb[i]*a+out[i]*(1-a) for i in range(3))
 return out
class V606(unittest.TestCase):
 def test_contrast_over_white(self):
  catalog=comp([((14,15,22),.68),((255,255,255),.075)])
  self.assertGreaterEqual(ratio(comp([(238,238,244,.96)][:1] and [((238,238,244),.96)]) if False else tuple((238,238,244)[i]*.96+catalog[i]*.04 for i in range(3)),catalog),4.5)
  self.assertGreaterEqual(ratio((195,202,217),catalog),3)
  color=comp([((8,9,14),.68),((255,255,255),.06)])
  self.assertGreaterEqual(ratio((255,255,255),color),4.5)
  self.assertGreaterEqual(ratio(tuple((238,238,244)[i]*.88+color[i]*.12 for i in range(3)),color),4.5)
 def test_values_and_glass_preserved(self):
  self.assertIn('rgba(14,15,22,.68)!important',read('assets/styles-views.css'))
  self.assertIn("stroke='%23c3cad9'",read('styles.css'));self.assertIn("stroke='%23a8a8b3'",read('styles.css'))
  self.assertIn('rgba(8,9,14,.68),rgba(8,9,14,.82)',read('assets/styles-profile.css'))
 def test_version(self):self.assertRegex(read('sw.js'),r"VERSION='v\d+'");self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}')
if __name__=='__main__':unittest.main()
