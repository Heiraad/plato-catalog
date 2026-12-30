import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
class T(unittest.TestCase):
 def test_stage3(self):
  p=(R/'assets/app-profile.js').read_text();v=(R/'assets/app-views.js').read_text()
  for x in ['stepAdjusted','maxFrames','sniffedKind','avatarFileKind(new Blob([buf]))','setTimeout(()=>r(null),10000)','role="radio" aria-checked','roving tabindex']:
   self.assertIn(x,p)
  self.assertIn("group.id!=='pbStarSkinPicker'",v)
  self.assertIn('document.activeElement===document.body',v)
if __name__=='__main__':unittest.main()
