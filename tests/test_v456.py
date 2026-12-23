import pathlib, unittest
R = pathlib.Path(__file__).resolve().parent.parent
class V456(unittest.TestCase):
    def test_catalog_thumb_intrinsic_size_cannot_expand_track(self):
        s = (R/'styles.css').read_text()
        self.assertIn('#grid .card .thumb img{min-width:0;min-height:0}', s)
        self.assertIn('.card .thumb img{width:100%;height:100%;object-fit:contain}', s)
if __name__ == '__main__':
    unittest.main()
