import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V339(unittest.TestCase):
 def test_sort_ring_subtle_and_blur(self):
  css=(R/'assets/styles-views.css').read_text(encoding='utf-8')
  tail=css[css.index('/* v339'):]
  self.assertIn('outline:1px solid rgba(201,162,39,.45)!important',tail)
  js=(R/'assets/app-views.js').read_text(encoding='utf-8')
  self.assertIn('else if(a&&document.activeElement===a)a.blur()',js)
 def test_toast_icon_name_one_line(self):
  js=(R/'assets/app-views.js').read_text(encoding='utf-8')
  self.assertIn("toast('✓ '+byId.get(id)[1])",js)
  self.assertIn("toast(it?'✕ '+it[1]",js)
  css=(R/'assets/styles-views.css').read_text(encoding='utf-8')
  tail=css[css.index('/* v339'):]
  self.assertIn('white-space:nowrap!important',tail)
 def test_compact_morph_class(self):
  css=(R/'assets/styles-views.css').read_text(encoding='utf-8')
  self.assertIn('.pb2-tabs.pb-morphing{height:auto!important}',css)
 def test_version(self):
  self.assertIn('?v=340',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v340'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
