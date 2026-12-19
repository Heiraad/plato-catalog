import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V285(unittest.TestCase):
 def test_empty_username_field_default_preview(self):
  index=(R/'index.html').read_text();app=(R/'app.js').read_text();views=(R/'assets/app-views.js').read_text()
  self.assertIn('id="pbUsername" name="plato-display-name" maxlength="24"',index)
  self.assertIn('placeholder="Username" data-i18n-ph="username"',index)
  self.assertIn('<strong id="pbName" dir="auto">Username</strong>',index)
  self.assertIn("plato-pb-empty-user-v285",app)
  self.assertIn("v===PB_DEFAULT_USER)?'':v.slice(0,24)",app)
  self.assertIn("return typeof v==='string'?v.slice(0,24):''",app)
  self.assertIn("pbUser=''; /* empty field, placeholder shows; preview falls back to Username */",views)
  self.assertIn("$('#pbName').textContent=pbUser||PB_DEFAULT_USER",views)
  self.assertIn("const name=snapUser||PB_DEFAULT_USER",views)
  self.assertIn('?v=288',index)
  self.assertIn("VERSION='v288'",(R/'sw.js').read_text())
if __name__=='__main__':unittest.main()
