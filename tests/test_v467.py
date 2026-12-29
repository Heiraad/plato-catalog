import re
import pathlib, subprocess, unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(rel):
 s=(R/rel).read_text(encoding="utf-8")
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if rel=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if rel=='assets/styles-views.css' else s
class V468ObserverCleanupTests(unittest.TestCase):
    def test_version_everywhere(self):
        self.assertRegex(read("index.html"),r'\?h=[0-9a-f]{16}')
        self.assertRegex(read("sw.js"),r"VERSION='v\d+'")
        self.assertIn('platodex-version',read("app.js"))
        for page in (R/"categories").glob("*.html"):
            self.assertRegex(page.read_text(encoding="utf-8"),r'assets/social\-preview\.png\?h=[0-9a-f]{16}')
    def test_unwatch_releases_deferred_observer(self):
        app=read("app.js")
        s=app.index("let pdxQueueTimer=0;"); e=app.index("function applyFilters(",s)
        block=app[s:e]
        s2=app.index("function unwatchImgs(root){"); e2=app.index("document.addEventListener('visibilitychange'",s2)
        unwatch=app[s2:e2]
        js=r"""
let observed=new Set();let window=globalThis;let gridFastUntil=0;let innerHeight=800;
class IntersectionObserver{constructor(cb){this.cb=cb}observe(im){observed.add(im)}unobserve(im){observed.delete(im)}}
window.IntersectionObserver=IntersectionObserver;
let document={hidden:false,querySelectorAll:()=>[]};
let animIO=null,animNear=new Set(),animGranted=new Set();
function cancelAnimPreload(){} function scheduleAnim(){}
""" + block + unwatch + r"""
function mkImg(){return{dataset:{deferredSrc:'x.jpg'},isConnected:true,
 matches:q=>q.includes('data-deferred-src'),querySelectorAll:()=>[],
 getAttribute:()=>null,removeAttribute(){}}}
let a=mkImg(),b=mkImg();
pdxDeferredIO.observe(a);pdxDeferredIO.observe(b);
let root={matches:()=>false,querySelectorAll:q=>q.includes('data-deferred-src')?[a,b]:[]};
unwatchImgs(root);
const assert=(c,m)=>{if(!c){console.error(m);process.exit(1)}};
assert(observed.size===0,'deferred images still observed after unwatch: '+observed.size);
assert(!a.dataset.deferredSrc&&!b.dataset.deferredSrc,'deferredSrc not cleared');
/* stale callback guard: detached target unobserved, src not restored */
let c=mkImg();c.isConnected=false;c.src='';pdxDeferredIO.observe(c);
pdxDeferredIO.cb([{target:c,isIntersecting:true}]);
assert(!observed.has(c)&&!c.dataset.deferredSrc&&c.src==='','detached callback not cleaned');
console.log('ok');
"""
        r=subprocess.run(["node","-e",js],capture_output=True,text=True)
        self.assertEqual(r.returncode,0,r.stderr)
    def test_changelog(self):
        self.assertIn("v467: deferred-image observer cleanup",read("CHANGELOG.md"))
if __name__=="__main__": unittest.main()
