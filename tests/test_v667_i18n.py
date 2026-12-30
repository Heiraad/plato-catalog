import pathlib,re,unittest
R=pathlib.Path(__file__).resolve().parent.parent
class I18n667(unittest.TestCase):
 def test_dead_keys_gone(self):
  s=(R/'app.js').read_text()
  for k in 'addedProfile applied avatarRemoved avatarUpdated cartAdded cartLoaded cartLoadedOne cartRemoved clearConfirm credit filtersCleared pipRate removedToast reportCleared results resultsOne sharedCopied showingFirst slotCleared'.split():
   self.assertNotRegex(s,r'(?<![\w])'+k+r":'")
 def test_duplicates_single(self):
  s=(R/'app.js').read_text()
  for k in ('reportHint','liveHint','cancel'):
   self.assertEqual(len(re.findall(r'(?<![\w])'+k+r":'",s)),5,k)
 def test_live_hint_static_matches(self):
  self.assertIn('but not your uploaded photo',(R/'index.html').read_text())
if __name__=='__main__':unittest.main()
