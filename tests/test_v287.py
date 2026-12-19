import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V288(unittest.TestCase):
 def test_no_autofill_keyboard_bar_username_bio(self):
  index=(R/'index.html').read_text()
  self.assertIn('name="plato-display-name" maxlength="24" autocomplete="plato-display-name"',index)
  self.assertIn('name="plato-profile-bio" maxlength="80" autocomplete="plato-profile-bio"',index)
  self.assertEqual(index.count('data-1p-ignore data-lpignore="true" data-form-type="other"'),2)
  self.assertIn('?v=288',index)
  self.assertIn("VERSION='v288'",(R/'sw.js').read_text())
if __name__=='__main__':unittest.main()
