import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V284(unittest.TestCase):
 def test_phone_filter_open_lag_and_radius(self):
  index=(R/'index.html').read_text();css=(R/'assets/styles-views.css').read_text();js=(R/'assets/app-views.js').read_text()
  self.assertIn('#typeList .type-sec{border-radius:16px!important}',css)
  self.assertIn('#sidebar.sheet-moving{-webkit-backdrop-filter:none;backdrop-filter:none',css)
  self.assertIn('blur(28px) saturate(175%)',css)
  self.assertIn("side.classList.add('sheet-moving')",js)
  self.assertIn('requestAnimationFrame(()=>requestAnimationFrame(()=>{if(DATA&&!filtersBuilt)buildFilters()}))',js)
  self.assertIn('requestIdleCallback(run,{timeout:700})',js)
  self.assertIn('setTimeout(focusClose,520)',js)
  self.assertIn('?v=284',index)
  self.assertIn("VERSION='v284'",(R/'sw.js').read_text())
if __name__=='__main__':unittest.main()
