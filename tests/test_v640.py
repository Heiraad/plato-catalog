import pathlib,unittest
S=pathlib.Path('assets/app-profile.js').read_text()
class T(unittest.TestCase):
 def test_avatar_blob_no_fetch(self):
  self.assertIn("avatarBlob:snapAvatar?(pbAvatarBlob||dataUrlToBlob(snapAvatar))",S)
  self.assertIn("k==='avatar'?scene.avatarBlob:null",S)
  self.assertIn("if(blob){buf=await raceDeadline(blob.arrayBuffer())",S)
 def test_timeout_and_cap(self):
  self.assertIn("setTimeout(()=>ctl.abort(),10000)",S)
  self.assertIn("ceil(total/120)",S);self.assertIn("96*1024*1024",S);self.assertIn("cv.height=1008",S)
if __name__=='__main__':unittest.main()
