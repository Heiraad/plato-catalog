import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V634(unittest.TestCase):
 def test_png_export_matches_preview_geometry_and_quality(self):
  prof=(R/'assets/app-profile.js').read_text()
  seg=prof[prof.index('async function downloadProfilePng()'):]
  # 1800px wide, preview card aspect 93.28cqw, high-quality scaling
  self.assertIn('const W=1800,u=W/100,H=Math.round(93.28*u)',seg)
  self.assertIn("x.imageSmoothingQuality='high'",seg)
  # preview geometry: banner 36, frame 37.52 at 22.36, name centre
  # 63.14 with 5.8/600 font and 4.75 icons, bubble 88x18.52 at 69.76
  for s in ['drawCover(bannerIm,0,0,W,36*u)','const frameSize=37.52*u',
            'fy=22.36*u','nameCy=63.14*u','600 ${5.8*u*k}px',
            '4.75*u*k','const bw=88*u,bh2=18.52*u','by=69.76*u',
            'roundRectPath(x,0,0,W,H,7*u)']:
   self.assertIn(s,seg)
  # contain-fit like preview object-fit, pill included, no footer line
  self.assertIn('drawContain(frameIm,fx,fy,frameSize,frameSize)',seg)
  self.assertIn("load('assets/coin.png'),load('assets/pip.png')",seg)
  self.assertNotIn('PlatoDex by Heiraad',seg)
  self.assertNotIn('W=900',seg)
if __name__=='__main__':unittest.main()
