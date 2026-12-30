import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V683(unittest.TestCase):
 def test_fa_labels_and_link_icon(self):
  app=(R/'app.js').read_text();html=(R/'index.html').read_text();css=(R/'assets/styles-profile.css').read_text()
  self.assertIn("flagRanked:'رنک'",app);self.assertNotIn("flagRanked:'رنکد'",app)
  self.assertIn("animated:'متحرک'",app);self.assertNotIn("animated:'فقط متحرک'",app)
  self.assertIn("'Game - Werewolf':'وولف'",app);self.assertNotIn('ورولف',app)
  seg=html[html.index('id="shareProfile"'):html.index('id="pbDownloadWrap"')]
  self.assertIn('class="pb2-action-icon"',seg);self.assertIn('M10 13a5 5 0 0 0 7.54.54',seg)
  self.assertIn('#downloadProfile,#clearProfile,#pbAddSetCart,#shareProfile{gap:8px}',css)
if __name__=='__main__':unittest.main()
