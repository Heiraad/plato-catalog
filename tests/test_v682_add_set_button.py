import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V682(unittest.TestCase):
 def test_short_label_icon_five_languages(self):
  app=(R/'app.js').read_text();html=(R/'index.html').read_text();css=(R/'assets/styles-profile.css').read_text()
  for short in ("addSetCart:'Add set'","addSetCart:'افزودن ست'","addSetCart:'Añadir set'","addSetCart:'Ajouter le set'","addSetCart:'إضافة المجموعة'"):
   self.assertIn(short,app)
  self.assertEqual(app.count('addSetCartFull:'),5)
  self.assertIn('id="pbAddSetCart" class="ghost" data-i18n-aria="addSetCartFull"',html)
  self.assertIn('<span data-i18n="addSetCart">Add set</span>',html)
  seg=html[html.index('id="pbAddSetCart"'):html.index('id="clearProfile"')]
  self.assertIn('class="pb2-action-icon"',seg);self.assertIn('<circle cx="9" cy="21"',seg)
  self.assertIn('#downloadProfile,#clearProfile,#pbAddSetCart,#shareProfile{gap:8px}',css)
  self.assertIn('#pbAddSetCart>span{min-width:0;text-align:center;white-space:nowrap}',css)
if __name__=='__main__':unittest.main()
