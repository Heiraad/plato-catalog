import pathlib,re,unittest
R=pathlib.Path(__file__).resolve().parents[1];read=lambda p:(R/p).read_text(encoding='utf-8')
class V610(unittest.TestCase):
 def test_details_network_first_bounded(self):
  sw=read('sw.js');self.assertIn(r"details\.json|details\/\d\d\.json",sw);self.assertIn('setTimeout(()=>res(null),2500)',sw)
 def test_version(self):self.assertRegex(read('sw.js'),r"VERSION='v\d+'");self.assertRegex(read('index.html'),r'content="v\d+"')
if __name__=='__main__':unittest.main()
