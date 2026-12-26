import os
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def read(name):
    with open(os.path.join(ROOT, name), encoding='utf-8') as f:
        return f.read()


class TopPillIsEager(unittest.TestCase):
    """switchView() calls moveTopPill() on boot, before the lazy profile JS exists."""

    def test_defined_in_eager_script(self):
        self.assertIn('function moveTopPill(', read('assets/app-views.js'))
        self.assertNotIn('function moveTopPill(', read('assets/app-profile.js'))


if __name__ == '__main__':
    unittest.main()
