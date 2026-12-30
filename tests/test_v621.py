import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V621(unittest.TestCase):
 def test_id_color_name_uses_selected_color(self):
  s=(R/'assets/app-profile.js').read_text()
  self.assertIn('colorName.style.color=curColor',s)
if __name__=='__main__':unittest.main()
