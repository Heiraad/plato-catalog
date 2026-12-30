import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
class Cancel671(unittest.TestCase):
 def test_cancel_wiring(self):
  v=(R/'assets/app-views.js').read_text();p=(R/'assets/app-profile.js').read_text();a=(R/'app.js').read_text()
  self.assertIn('dlAbort=new AbortController()',v)
  self.assertIn("e.target.closest('#downloadProfile')&&dlAbort",v)
  self.assertIn("t('downloadCancelled')",v)
  self.assertNotIn('dlBtn.disabled=true',v)
  self.assertIn('async function downloadProfilePng(onProgress,signal)',p)
  self.assertIn('async function downloadProfileVideo(onProgress,signal)',p)
  self.assertIn("signal?.aborted)return{ok:false,cancelled:true}",p)
  self.assertEqual(a.count('downloadCancelled:'),5)
if __name__=='__main__':unittest.main()
