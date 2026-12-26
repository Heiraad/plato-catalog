import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V285(unittest.TestCase):
 def test_empty_username_field_default_preview(self):
  index=(R/'index.html').read_text(encoding='utf-8');app=(R/'app.js').read_text(encoding='utf-8');views=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  self.assertIn('id="pbUsername" name="plato-display-name"',index)
  self.assertIn('placeholder="Username" data-i18n-ph="username"',index)
  self.assertIn('<strong id="pbName" dir="auto" role="button" tabindex="0">Username</strong>',index)
  self.assertIn("plato-pb-empty-user-v285",app)
  self.assertIn("v===PB_DEFAULT_USER)?'':pbClip(pbCleanText(v),PB_USERNAME_MAX)",app)
  self.assertIn("const user=typeof v==='string'?pbClip(pbCleanText(v),PB_USERNAME_MAX):''",app)
  self.assertIn("pbUser='';",views)
  self.assertIn("$('#pbName').textContent=pbUser||PB_DEFAULT_USER",views)
  self.assertIn("const name=snapUser||PB_DEFAULT_USER",views)
if __name__=='__main__':unittest.main()
