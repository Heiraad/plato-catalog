import re
import pathlib, unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V477PlayIconTests(unittest.TestCase):
 def test_version(self):
  self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}');self.assertRegex(read('sw.js'),r"VERSION='v\d+'");self.assertIn('platodex-version',read('app.js'))
 def test_svg_play_pause_optically_centered(self):
  app=read('app.js');css=read('assets/styles-views.css')
  # No font glyph: glyph metrics vary by device font and sat off-center.
  self.assertNotIn("play.textContent='▶'",app);self.assertNotIn("play.textContent='❚❚'",app)
  self.assertIn('M7.5 4.5 19 12 7.5 19.5Z',app)  # bbox center x=13.25/24: +1px optical right at 20px icon
  self.assertIn('x="6.5"',app);self.assertIn('x="14"',app)  # pause bars symmetric about 12
  self.assertIn('.audio-play svg{width:20px;height:20px;display:block}',css)
  self.assertIn('#dAudio.audio-hybrid-mode .audio-play{width:40px;height:40px',css)  # circle/touch target unchanged
 def test_audio_sample_names_display_formatted(self):
  import subprocess
  app=read('app.js')
  start=app.index('const fmtAudioLabel'); end=app.index('const label=',start)
  code=app[start:end]
  script=code+";for(const [i,o] of [['start1','Start 1'],['start2','Start 2'],['shoot1','Shoot 1'],['loop','Loop'],['Already Nice','Already Nice'],['take12','Take 12']]){const r=fmtAudioLabel(i);console.log(i,r);if(r!==o)process.exit(1)}"
  r=subprocess.run(['node','-e',script],capture_output=True,text=True)
  self.assertEqual(r.returncode,0,r.stdout+r.stderr)
if __name__=='__main__':unittest.main()
