import pathlib,subprocess,unittest
ROOT=pathlib.Path(__file__).resolve().parent.parent
class BootFaults(unittest.TestCase):
    def test_shape_invalid_retry_and_css_failure_bounded(self):
        run=subprocess.run(['node',str(ROOT/'tests/boot_faults.cjs'),str(ROOT),'fixed'],capture_output=True,text=True)
        self.assertEqual(run.returncode,0,run.stdout+run.stderr)
