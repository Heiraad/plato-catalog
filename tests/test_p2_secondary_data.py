import pathlib,subprocess,unittest
ROOT=pathlib.Path(__file__).resolve().parent.parent
class SecondaryData(unittest.TestCase):
 def test_invalid_rejected_valid_empty_shard_allowed(self):
  run=subprocess.run(['node',str(ROOT/'tests/secondary_data.cjs'),str(ROOT)],capture_output=True,text=True)
  self.assertEqual(run.returncode,0,run.stdout+run.stderr)
if __name__=='__main__':unittest.main()
