import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p): return (R/p).read_text(encoding='utf-8')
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
  self.assertIn("SITE_VERSION='v521'",read('app.js'));self.assertIn('?v=521',read('index.html'));self.assertIn("VERSION='v521'",read('sw.js'))
if __name__=='__main__':unittest.main()
