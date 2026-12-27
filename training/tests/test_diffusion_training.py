import tempfile, unittest
from pathlib import Path
try:
 import torch
except ImportError: torch=None
if torch is not None:
 from kenneth_ai.diffusion_training import ImageFolderDataset, train, sample
else:
 ImageFolderDataset = train = sample = None

@unittest.skipIf(torch is None,"PyTorch optional dependency missing")
class DiffusionTrainingTests(unittest.TestCase):
 def test_training_checkpoint_and_sampling(self):
  from kenneth_ai.vision_dataset import generate_dataset
  with tempfile.TemporaryDirectory() as tmp:
   root=Path(tmp); data=root/"data"; out=root/"model"; generated=root/"generated"
   generate_dataset(data,samples_per_class=20)
   report=train(data,out,epochs=1,batch_size=8,image_size=16,timesteps=8,base_channels=8,device="cpu")
   self.assertGreater(report["parameters"],0)
   self.assertTrue((out/"best.pt").is_file())
   files=sample(out/"best.pt",generated,count=1,steps=4,device="cpu")
   self.assertEqual(len(files),1); self.assertTrue(Path(files[0]).is_file())

if __name__=="__main__": unittest.main()
