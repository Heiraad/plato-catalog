import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V535Tests(unittest.TestCase):
 def test_chunked_async_cancel_debounce(self):
  js,views=read('app.js'),read('assets/app-views.js')
  # scheduler: debounce coalesces, scheduling cancels in-flight at once
  self.assertIn("function scheduleApplyFilters(keepScroll,delay=24,onDone){",js)
  self.assertIn("filterGen++; filterActive=false; /* cancel in-flight now, not at debounce fire */",js)
  self.assertIn("if(filterDebTimer)clearTimeout(filterDebTimer);",js)
  self.assertIn("applyFiltersChunked(a.keepScroll).then(ok=>{if(ok&&a.onDone)a.onDone()})",js)
  self.assertIn("function cancelApplyFilters(){",js)
  self.assertIn("if(gen!==filterGen)return false; /* superseded: the newer run owns the grid */",js)
  # sync drive remains for same-task paths and cancels pending work
  self.assertIn("function applyFilters(keepScroll,fromCurrency){cancelApplyFilters();",js)
  self.assertIn("await applyFiltersChunked(true,true); /* keepScroll: no jump to top mid-switch */",js)  # v695
  # sliced scan / price keys / facet counts, order kept
  self.assertIn("const run=function*(allowSub){",js)
  self.assertIn("out=yield* run(false);if(q&&out.length<10){allowSub=true;out=yield* run(true)}",js)
  self.assertIn("function* updateFacetCountsGen(){",js)
  self.assertIn("yield* updateFacetCountsGen(); /* v535: sidebar counts last",js)
  self.assertIn("yield* sliceTick(slice)",views)  # filter-list counts sliced
  # stable chunked sort: same comparator, ties keep input order
  self.assertIn("function* sortChunkedGen(arr,cmp,shouldContinue){",js)
  self.assertIn("dst[k++]=cmp(src[i],src[j])<=0?src[i++]:src[j++];",js)
  self.assertIn("yield* sortChunkedGen(out,by[state.sort]||by.new);",js)
  self.assertNotIn("out.sort(by[state.sort]",js)
  # name-rank build chunked + superseded builds write nothing
  self.assertIn("function* ensureNameRankGen(){",js)
  self.assertIn("if(!ok||gen!==nameRankBuildGen)return;",js)
  self.assertIn("requestIdleCallback(()=>ensureNameRankChunked(),{timeout:2500})",js)
  self.assertIn("yield* ensureNameRankGen();",js)
  # every user sort/filter/search control routes through the scheduler
  for frag in ["scheduleApplyFilters()}));",  # type/flag/hue/animated
               "scheduleApplyFilters(false,0)},120)",  # search, after typing debounce
               "scheduleApplyFilters(false,0),150)",  # price, after price debounce
               "syncReverseBtn();syncSortNote();scheduleApplyFilters()});",  # sort select
               "syncHueSelected();scheduleApplyFilters();",  # clear filters
               "switchView('catalog'); scheduleApplyFilters();"]:  # category nav
   self.assertIn(frag,views)
  # leaving catalog / language off-catalog / See all cancel pending work
  self.assertIn("cancelApplyFilters())catalogStale=true;",views)
  self.assertIn("cancelApplyFilters();catalogStale=true;if(profileLoaded)renderProfile()",js)
  self.assertIn("cancelApplyFilters(); /* v535: See-all transition owns the grid */",views)
  # aria-busy while a run is pending/active
  self.assertIn("g.setAttribute('aria-busy',String(!!on))",js)
 def test_version(self):
  self.assertIn('platodex-version',read('app.js'))
  self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}')
  self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
  self.assertIn('v535: audit G1 chunked sort/filter',read('CHANGELOG.md'))
if __name__=='__main__':unittest.main()
