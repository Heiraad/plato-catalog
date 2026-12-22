import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class PagesDeployArtifactGuardTests(unittest.TestCase):
    def test_both_pages_deploys_wait_and_dedupe_artifact(self):
        for name in ("deploy.yml", "refresh.yml"):
            text = (ROOT / ".github" / "workflows" / name).read_text()
            with self.subTest(workflow=name):
                self.assertIn("actions: write", text)
                self.assertIn(
                    "Wait for Pages artifact, drop duplicates from re-runs", text
                )
                self.assertIn("artifacts?name=github-pages", text)
                self.assertIn("actions/artifacts/$old_id", text)
                # Guard must run before deploy-pages consumes the artifact.
                self.assertLess(
                    text.index("Wait for Pages artifact"),
                    text.index("actions/deploy-pages@"),
                )


if __name__ == "__main__":
    unittest.main()
