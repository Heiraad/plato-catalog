import json,pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
def read(p):return (R/p).read_text()
class V685(unittest.TestCase):
 def test_pause_toggle_persisted_and_wired(self):
  app=read('app.js');idx=read('index.html')
  self.assertEqual(idx.count('anim-pause-btn'),2)
  self.assertIn("store.get('plato-anim-paused',false)===true",app)
  self.assertIn("store.set('plato-anim-paused',animPaused)",app)
  self.assertIn("const cap=animPaused?0:",app)
  self.assertIn("const animStill=()=>animPaused||saveData()||reduceMotion.matches",app)
  self.assertIn("plato-anim-paused",idx) # boot banner respects pause
  for lang in ('pauseAnimations','playAnimations'):
   self.assertEqual(app.count(lang+':'),5,lang)
 def test_animated_avatar_download_original(self):
  prof=read('assets/app-profile.js')
  self.assertIn("if(e.animated&&$('#avatarKeepGif').checked)",prof)
  self.assertIn("a.download='plato-avatar.'+ext",prof)
  self.assertIn("toast(t('avatarAnimatedDownloaded'))",prof)
  self.assertEqual(read('app.js').count('avatarAnimatedDownloaded:'),5)
  # still path kept for keep-off / static
  self.assertIn("avatarStillDownloaded",prof)
 def test_persian_category_names(self):
  seo=read('build_seo.py')
  self.assertIn('TYPE_FA = {',seo)
  data=json.loads(read('data/items.json'))
  for t in data['types']:
   self.assertIn(f'"{t}":',seo,t)
  banner=read('categories/banner.html')
  self.assertIn('lang="fa" dir="rtl">بنر</span>',banner)
  self.assertIn('دسته‌ها',banner)
  self.assertIn('plato-anim-paused',banner)
  for p in (R/'categories').glob('*.html'):
   self.assertIn('class="fa-name"',p.read_text(),p.name)
 def test_compact_chat_bubble_cover_bottom(self):
  css=read('assets/styles-views.css')
  self.assertIn('.new-week.is-compact .card.type-chat .thumb img{object-fit:cover;object-position:center bottom}',css)
 def test_profile_new_raw_items_sink_not_removed(self):
  prof=read('assets/app-profile.js')
  self.assertIn("(isNotForSale(a[1])-isNotForSale(b[1]))",prof)
  data=json.loads(read('data/items.json'))
  frames=[it for it in data['items'] if data['types'][it[2]]=='Frame']
  raw=lambda it:(it[3] in (99999,999999) if it[4]==0 else it[3]==999)
  ordered=sorted(frames,key=lambda it:(-(it[5]&1),raw(it),-int(it[0])))
  names=[it[1] for it in ordered]
  self.assertEqual(len(ordered),len(frames)) # nothing removed
  sellable=[n for n,it in zip(names,ordered) if not raw(it)]
  self.assertEqual(names[:len(sellable)],sellable) # every sellable above every raw
  self.assertIn('S23 Gold Frame*',names)
  self.assertGreater(names.index('S23 Gold Frame*'),names.index('Disc Confetti Frame'))
if __name__=='__main__':unittest.main()
