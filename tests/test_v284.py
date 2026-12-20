import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V284(unittest.TestCase):
 def test_phone_filter_open_lag_and_radius(self):
  index=(R/'index.html').read_text(encoding='utf-8');css=(R/'assets/styles-views.css').read_text(encoding='utf-8');js=(R/'assets/app-views.js').read_text(encoding='utf-8')
  self.assertIn('#typeList .type-sec{border-radius:16px!important}',css)
  self.assertIn('#sidebar.sheet-moving{-webkit-backdrop-filter:none;backdrop-filter:none',css)
  self.assertIn('blur(28px) saturate(175%)',css)
  self.assertIn("side.classList.add('sheet-moving')",js)
  self.assertIn('requestAnimationFrame(()=>requestAnimationFrame(()=>{if(DATA&&!filtersBuilt)buildFilters()}))',js)
  self.assertIn('requestIdleCallback(run,{timeout:',js)
  self.assertIn('setTimeout(focusClose,',js)
if __name__=='__main__':unittest.main()
