import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
class Progress669(unittest.TestCase):
 def test_threading(self):
  v=(R/'assets/app-views.js').read_text();p=(R/'assets/app-profile.js').read_text()
  self.assertIn('downloadProfileVideo(onProgress,signal)',v)
  self.assertIn('downloadProfilePng(onProgress,signal)',v)
  self.assertIn("dlLabel.textContent=t('downloadPicture')",v)
  self.assertIn('pbExportScene(onProgress,40,signal)',p)
  self.assertIn('pbExportScene(onProgress,25,signal)',p)
  self.assertIn('60+Math.min(1,t/durMs)*40',p)
 def test_chevron_hidden_busy(self):
  self.assertIn('#downloadProfile[aria-busy="true"] .pb2-dl-chev{display:none}',(R/'styles.css').read_text())
if __name__=='__main__':unittest.main()
