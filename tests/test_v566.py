import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V566(unittest.TestCase):
 def test_events_paint_once(self):
  css=(R/'styles.css').read_text(encoding='utf-8')
  self.assertIn('html[data-boot-view="events"] body[data-view="events"]:not(.events-ready) #view-events,html[data-boot-view="events"] body[data-view="events"]:not(.events-ready) #categoryNav,html[data-boot-view="events"] body[data-view="events"]:not(.events-ready) .site-footer{visibility:hidden}',css)
  js=(R/'assets/app-views.js').read_text(encoding='utf-8')
  self.assertIn('async function renderEvents(force){',js)
  self.assertIn("root.dataset.evKey===lang+'|'+(EVENTS.updated||'')",js)
  self.assertIn("root.dataset.evKey=lang+'|'+(data.updated||'');",js)
  # failure reveals instead of staying hidden, retry forces
  self.assertIn("delete root.dataset.evKey;document.body.classList.add('events-ready')",js)
  self.assertIn("addEventListener('click',()=>renderEvents(true))",js)
 def test_version(self):
  self.assertIn("VERSION='v599'",(R/'sw.js').read_text(encoding='utf-8'))
  self.assertIn('?v=599',(R/'index.html').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
