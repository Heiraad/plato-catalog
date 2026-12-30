import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V638(unittest.TestCase):
 def test_one_download_button_chooser(self):
  html=(R/'index.html').read_text()
  self.assertEqual(html.count('id="downloadProfile"'),1)
  self.assertIn('id="pbDownloadWrap"',html);self.assertIn('id="pbDownloadMenu"',html)
  self.assertIn('aria-haspopup="menu"',html)
  self.assertIn('data-i18n="downloadPicture"',html)
  # chooser options live inside the menu, not as sibling action buttons
  menu=html[html.index('id="pbDownloadMenu"'):html.index('id="pbAddSetCart"')]
  self.assertIn('id="downloadProfilePng"',menu);self.assertIn('id="downloadProfileVideo"',menu)
  css=(R/'assets/styles-profile.css').read_text()
  self.assertIn('"download download add add"',css)
  self.assertNotIn('"download download video video"',css)
  views=(R/'assets/app-views.js').read_text()
  self.assertIn("dlWrap?.addEventListener('click'",views)
  self.assertIn("dlRun('png')",views);self.assertIn("dlRun('video')",views)
 def test_video_smooth_60fps(self):
  prof=(R/'assets/app-profile.js').read_text()
  for s in ['pbWmEmbedVideo(cv,wmPayload)','captureStream(60)','captureStream(0)',
            'track.requestFrame','videoBitsPerSecond:mime.includes(','resizeWidth:maxW',
            'desynchronized:true','ceil(total/120)']:
   self.assertIn(s,prof,s)
  seg=prof[prof.index('async function downloadProfileVideo(onProgress,signal)'):]
  self.assertNotIn('captureStream(30)',seg)
  self.assertNotIn('pbWmEmbedCanvas(cv,wmPayload)',seg)  # no full-frame readback per frame
if __name__=='__main__':unittest.main()
