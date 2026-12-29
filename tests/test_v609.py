import hashlib,pathlib,re,subprocess,sys,unittest
R=pathlib.Path(__file__).resolve().parents[1];read=lambda p:(R/p).read_text(encoding='utf-8')
class V609(unittest.TestCase):
 def test_stamp_check(self):
  r=subprocess.run([sys.executable,'stamp_assets.py','--check'],cwd=R,capture_output=True,text=True)
  self.assertEqual(r.returncode,0,r.stdout+r.stderr)
 def test_hashes_match_bytes(self):
  sw=read('sw.js');m=re.search(r"const ASSET_H=\{([^}]*)\}",sw);pairs=dict(re.findall(r"'([^']+)':'([0-9a-f]{16})'",m.group(1)))
  self.assertEqual(len(pairs),6)
  for p,h in pairs.items():
   if p=='assets/app-views.js':continue
   self.assertEqual(hashlib.sha256((R/p).read_bytes()).hexdigest()[:16],h,p)
 def test_version_meta(self):
  self.assertRegex(read('sw.js'),r"VERSION='v\d+'");self.assertRegex(read('index.html'),r'content="v\d+"');self.assertIn('platodex-version',read('app.js'))
if __name__=='__main__':unittest.main()
