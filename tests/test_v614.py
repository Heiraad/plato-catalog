import pathlib,re,unittest
R=pathlib.Path(__file__).resolve().parents[1];read=lambda p:(R/p).read_text(encoding='utf-8')
class V614(unittest.TestCase):
 def test_validators(self):
  self.assertIn('idColorsShapeOk',read('assets/app-profile.js'));self.assertIn('eventsShapeOk',read('assets/app-views.js'))
  self.assertIn('d.events.length<=500',read('sw.js'));self.assertIn('d.length<=1000',read('sw.js'))
 def test_version(self):self.assertRegex(read('sw.js'),r"VERSION='v\d+'");self.assertRegex(read('index.html'),r'content="v\d+"')
if __name__=='__main__':unittest.main()
