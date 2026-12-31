import pathlib, unittest
R = pathlib.Path(__file__).resolve().parent.parent
def read(p): return (R/p).read_text(encoding='utf-8')

class V699Tests(unittest.TestCase):
    def test_decode_stagger(self):
        app = read('app.js')
        # non-priority animated starts released one per 90ms, prio bypasses
        self.assertIn('const animPreloadQueue=[];let animQueueTimer=0,animForceImg=null,animLastStart=0;', app)
        self.assertIn('const wait=Math.max(0,90-(Date.now()-animLastStart));', app)
        self.assertIn("if(!entry&&!img.dataset.prio&&img!==animForceImg){", app)
        self.assertIn('if(!animPreloadQueue.includes(img))animPreloadQueue.push(img);', app)
        # queued thumbs dropped before fetching when ungranted/cancelled
        self.assertIn('const qi=animPreloadQueue.indexOf(img);if(qi>=0)animPreloadQueue.splice(qi,1);', app)
        # preload decode async, priority split; poster-first and cap unchanged
        self.assertIn("const im=new Image(); im.decoding='async';", app)
        self.assertIn("im.fetchPriority=img.dataset.prio?'high':'low';", app)
        self.assertIn('const cap=innerWidth<=700?6:12;', app)
        self.assertIn("const weservAnim=(url,w=360)=>weservDown()?url:weserv(url,Math.min(w,288),70)+'&n=-1';", app)
        # owner decisions untouched: pause button stays removed, Undo 5s
        self.assertIn("localStorage.removeItem('plato-anim-paused')", app)
        self.assertRegex(app, r'TOAST_MS=5000')
    def test_containment_and_decoding(self):
        css = read('styles.css')
        self.assertIn('.cart-thumb,.pb2-summary-thumb{contain:size layout paint}', css)
        self.assertIn('#pbBanner img.anim:not(.anim-paused),.pb2-badgeImg.anim:not(.anim-paused),.pb2-summary-thumb img.anim:not(.anim-paused){transform:translateZ(0);backface-visibility:hidden}', css)
        prof = read('assets/app-profile.js')
        self.assertIn('<img decoding="async" ${banner[8]?', prof)
        self.assertIn('<img class="pb2-frameImg" decoding="async"', prof)
        self.assertIn('<img id="dImg" decoding="async" alt="">', read('index.html'))
    def test_shop_sheets_keyboard(self):
        shop = read('assets/shop/index.html')
        self.assertIn('visibility:hidden;transition:transform .25s,visibility 0s .25s', shop)
        self.assertIn('.sheet.open{transform:none;visibility:visible;transition:transform .25s,visibility 0s}', shop)
        for sid in ('itemSheet','packSheet','cartSheet'):
            self.assertIn(f'id="{sid}" role="dialog" aria-modal="true" inert aria-hidden="true"', shop)
        self.assertIn('s.inert=!on;s.setAttribute(\'aria-hidden\',String(!on))', shop)
        self.assertIn('sheetOpener.focus({preventScroll:true})', shop)
        self.assertIn("if(e.key!=='Tab')return;const sheet=document.querySelector('.sheet.open');if(!sheet)return;", shop)
    def test_version(self):
        self.assertIn('v699:', read('CHANGELOG.md'))
if __name__ == '__main__':
    unittest.main()
