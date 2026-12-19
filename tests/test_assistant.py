import os
import shutil
import subprocess
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class AssistantEngineTest(unittest.TestCase):
    def test_engine(self):
        node = shutil.which("node")
        if not node:
            self.skipTest("node not available")
        r = subprocess.run(
            [node, os.path.join(ROOT, "tests", "test_assistant.mjs")],
            capture_output=True, text=True, timeout=60)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("assistant engine tests ok", r.stdout)


if __name__ == "__main__":
    unittest.main()
