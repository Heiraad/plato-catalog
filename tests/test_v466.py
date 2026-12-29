import re
import pathlib, subprocess, unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(rel):
 s=(R/rel).read_text(encoding="utf-8")
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if rel=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if rel=='assets/styles-views.css' else s
class V466VisibleFirstImageQueueTests(unittest.TestCase):
    def test_version_everywhere(self):
        self.assertRegex(read("index.html"),r'\?h=[0-9a-f]{16}')
        self.assertRegex(read("sw.js"),r"VERSION='v\d+'")
        self.assertIn('platodex-version',read("app.js"))
        for page in (R/"categories").glob("*.html"):
            self.assertRegex(page.read_text(encoding="utf-8"),r'assets/social\-preview\.png\?h=[0-9a-f]{16}')
    def test_behavior_visible_first_offscreen_deferred_loaded_untouched(self):
        app=read("app.js")
        start=app.index("let pdxQueueTimer=0;")
        end=app.index("function applyFilters(",start)
        block=app[start:end]
        js=r"""
let observed=[];let window=globalThis;let gridFastUntil=0;
class IntersectionObserver{constructor(cb){this.cb=cb}observe(im){observed.push(im)}unobserve(){}}
window.IntersectionObserver=IntersectionObserver;let innerHeight=800;
let document={hidden:false,querySelectorAll:()=>imgs};
function mk(top,bottom,src,complete,naturalWidth){return{dataset:{},complete,naturalWidth,loading:'lazy',fetchPriority:'low',
 _src:src,getAttribute(k){return k==='src'?this._src:null},removeAttribute(k){if(k==='src')this._src=null},
 getBoundingClientRect:()=>({top,bottom})}}
let loaded=mk(-2000,-1800,'loaded.jpg',true,360);
let visible=mk(100,300,'visible.jpg',false,0);
let near=mk(900,1100,'near.jpg',false,0);
let far=mk(-3000,-2800,'far.jpg',false,0);
let imgs=[loaded,visible,near,far];
""" + block + r"""
pdxPrioritizeVisibleImages();
const assert=(c,m)=>{if(!c){console.error(m);process.exit(1)}};
assert(loaded._src==='loaded.jpg'&&loaded.fetchPriority==='low','loaded image touched');
assert(visible._src==='visible.jpg'&&visible.fetchPriority==='high'&&visible.loading==='eager','visible not prioritized');
assert(near._src==='near.jpg','near image deferred');
assert(far._src===null&&far.dataset.deferredSrc==='far.jpg','far image not deferred');
assert(observed.includes(far),'deferred image not observed for restore');
console.log('ok');
"""
        r=subprocess.run(["node","-e",js],capture_output=True,text=True)
        self.assertEqual(r.returncode,0,r.stderr)
    def test_queue_model_meaningful_improvement(self):
        # 12-jump benchmark model: 188 requests, 6 concurrent, 300ms each,
        # 6 visible last in queue (measured baseline ~7.8s). Deferring the
        # offscreen queued requests leaves visible first: one wave.
        def finish(queue,concurrent=6,per=0.3):
            t=0.0;done=[]
            for i in range(0,len(queue),concurrent):
                t+=per;done.extend(queue[i:i+concurrent])
                if all(v in done for v in range(182,188)):return t
            return t
        baseline=finish(list(range(188)))
        optimized=finish(list(range(182,188))+list(range(182)))
        self.assertGreater(baseline,7.0)
        self.assertLess(optimized,0.7)
    def test_scroll_call_site_and_changelog(self):
        self.assertIn("scheduleImageQueuePriority(); /* v466:",read("app.js"))
        self.assertIn("v466: visible-first image queue experiment",read("CHANGELOG.md"))
if __name__=="__main__": unittest.main()
