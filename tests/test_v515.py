import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V515Tests(unittest.TestCase):
 def test_persian_event_wording(self):
  app=read('app.js')
  for text in ("events:'ایونت ها'","nextEvent:'ایونت بعدی'",
               "noUpcoming:'هنوز ایونت تازه‌ای اعلام نشده.'",
               "eventsLoadFail:'ایونت ها لود نشدن.'",
               "tabEvents:'ایونت ها'","flagEvent:'ایونت'"):
   self.assertIn(text,app)
  self.assertNotIn('رویداد',app)
 def test_persian_future_relative_day_wording(self):
  views=read('assets/app-views.js')
  self.assertIn("if(lang==='fa'&&diff>2)return fmt(diff)+' روز دیگه'",views)
 def test_version(self):
  self.assertIn('platodex-version',read('app.js'));self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}');self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
