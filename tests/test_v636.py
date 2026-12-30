import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V636(unittest.TestCase):
 def test_no_pill_in_downloads_preview_keeps_it(self):
  prof=(R/'assets/app-profile.js').read_text()
  seg=prof[prof.index('async function pbExportScene(onProgress,weight,signal)'):]
  self.assertNotIn("t('setValue')",seg)
  self.assertNotIn("load('assets/coin.png')",seg)
  # preview pill untouched
  self.assertIn('pbSetValuePill',(R/'index.html').read_text())
  self.assertIn("t('setValue')",prof[:prof.index('async function pbExportScene(onProgress,weight,signal)')])
 def test_video_download_wired(self):
  prof=(R/'assets/app-profile.js').read_text()
  for s in ['async function downloadProfileVideo(onProgress,signal)','new ImageDecoder','MediaRecorder',
            'captureStream(60)','pbDrawCard(x,W,scene,ims)','plato-profile.']:
   self.assertIn(s,prof)
  self.assertIn('id="downloadProfileVideo"',(R/'index.html').read_text())
  self.assertIn("dlRun('video')",(R/'assets/app-views.js').read_text())  # v638 one-button chooser
  app=(R/'app.js').read_text()
  for k in ['downloadVideo','videoDownloaded','videoNone','videoUnsupported']:
   self.assertEqual(app.count(k+':'),5,k)
  css=(R/'assets/styles-profile.css').read_text()
  self.assertIn('"download download add add"',css)  # v638 merged button
  self.assertIn('#pbDownloadMenu{',css)
if __name__=='__main__':unittest.main()
