import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V526Tests(unittest.TestCase):
 def test_chunked_first_render(self):
  js,views=read('app.js'),read('assets/app-views.js')
  # yield primitive: scheduler.yield with setTimeout fallback
  self.assertIn("const yieldTask=()=>(window.scheduler&&scheduler.yield)?scheduler.yield():new Promise(r=>setTimeout(r,0))",js)
  # buildNormCache sliced every 2,000 items, normReady gate on filters
  self.assertIn("async function buildNormCache(){",js)
  self.assertIn("if(i%2000===1999&&i+1<n)await yieldTask()",js)
  self.assertIn("if(!DATA||!normReady)return;",js)
  self.assertIn("await buildNormCache();",views)
  # applyFilters/renderMore/buildFilters are generators: sync drive for
  # every later interaction, yielded drive only for catalog boot
  self.assertIn("function* applyFiltersGen(keepScroll,fromCurrency){",js)
  self.assertIn("function applyFilters(keepScroll,fromCurrency){cancelApplyFilters();",js)
  self.assertIn("async function applyFiltersChunked(keepScroll,fromCurrency){",js)
  self.assertIn("if(gen!==filterGen)return false;",js)
  self.assertIn("yield* renderMoreGen();",js)
  self.assertIn("function* renderMoreGen(fillDepth=0){",js)
  self.assertIn("for(let i=startShown;i<end;i+=6){",js)  # 6-card batches
  self.assertIn("if(i>startShown&&(shown!==i||filtered!==genFiltered))return;",js)
  self.assertIn("function* buildFiltersGen(){",views)
  self.assertIn("async function buildFiltersChunked(){",views)
  self.assertIn("await applyFiltersChunked(true)",views)
  # windowed caps and v525 FLIP untouched
  self.assertIn("const gridCap=()=>matchMedia('(max-width:700px)').matches?72:96;",js)
  self.assertIn("el.animate([{transform:'translateY('+dy+'px)'},{transform:'translateY(0)'}],{duration:300",js)
  self.assertIn('scrollY===rbScrollY',js)  # FLIP delta excludes boot-yield scroll
  # paint-once: data-ready still after the chunked render in init
  init=views[views.index("async function init()"):]
  self.assertLess(init.index("await applyFiltersChunked(true)"),
                  init.index("document.body.classList.add('data-ready')"))
 def test_version(self):
  self.assertIn('platodex-version',read('app.js'))
  self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}')
  self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
  self.assertIn('v526: chunked first render',read('CHANGELOG.md'))
if __name__=='__main__':unittest.main()
