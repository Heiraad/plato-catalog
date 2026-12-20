import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V287(unittest.TestCase):
 def test_no_autofill_keyboard_bar_username_bio(self):
  index=(R/'index.html').read_text(encoding='utf-8')
  self.assertIn('name="plato-display-name" maxlength="12" autocomplete="plato-display-name"',index)
  self.assertIn('name="plato-profile-bio" maxlength="150" autocomplete="plato-profile-bio"',index)
  self.assertEqual(index.count('data-1p-ignore data-lpignore="true" data-form-type="other"'),2)
if __name__=='__main__':unittest.main()
