import pathlib,unittest
from PIL import Image
R=pathlib.Path(__file__).resolve().parent.parent
class V418IconCenterTests(unittest.TestCase):
 def test_app_icon_optical_center(self):
  html=(R/'index.html').read_text(encoding='utf-8')
  self.assertIn('?v=418',html)
  self.assertIn("VERSION='v418'",(R/'sw.js').read_text(encoding='utf-8'))
  for name in ['assets/logo-icon.png','assets/logo-maskable-512.png']:
   im=Image.open(R/name).convert('RGB'); px=im.load(); w,h=im.size
   pts=[(x,y) for y in range(h) for x in range(w) if max(px[x,y])>30]
   minx=min(x for x,y in pts); maxx=max(x for x,y in pts)
   miny=min(y for x,y in pts); maxy=max(y for x,y in pts)
   # Horizontally centered; vertically a slight optical lift (heavy dice).
   self.assertLessEqual(abs((minx+maxx)/2-(w-1)/2),1.0,name)
   dy=(miny+maxy)/2-(h-1)/2
   self.assertGreaterEqual(dy,-4.0,name); self.assertLessEqual(dy,0.0,name)
if __name__=='__main__': unittest.main()
