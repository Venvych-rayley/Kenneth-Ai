import tempfile,unittest
from pathlib import Path
try: import torch
except ImportError: torch=None
from kenneth_ai.tokenizer import CharacterTokenizer

class TokenizerTests(unittest.TestCase):
    def test_round_trip_and_unknown(self):
        tok=CharacterTokenizer.from_text("Bonjour !"); self.assertEqual(tok.decode(tok.encode("Bonjour !")),"Bonjour !")
        self.assertEqual(tok.decode(tok.encode("?")),"")
    def test_save_load(self):
        tok=CharacterTokenizer.from_text("abc é")
        with tempfile.TemporaryDirectory() as folder:
            path=Path(folder)/"tokenizer.json"; tok.save(path); restored=CharacterTokenizer.load(path)
            self.assertEqual(restored.decode(restored.encode("é abc")),"é abc")

@unittest.skipIf(torch is None,"PyTorch optional dependency is not installed")
class LanguageModelTests(unittest.TestCase):
    def test_forward_shape_and_gradients(self):
        from kenneth_ai.language_model import KennethLanguageModel
        model=KennethLanguageModel(20,width=32,layers=2,heads=4,max_length=16,dropout=0)
        logits=model(torch.randint(0,20,(2,12))); self.assertEqual(logits.shape,(2,12,20)); logits.mean().backward()
        self.assertTrue(all(p.grad is None or torch.isfinite(p.grad).all() for p in model.parameters()))
    def test_causal_attention_blocks_future_tokens(self):
        from kenneth_ai.language_model import CausalSelfAttention
        torch.manual_seed(3); layer=CausalSelfAttention(16,4,0).eval(); first=torch.randn(1,5,16); changed=first.clone(); changed[:,4,:]+=100
        with torch.no_grad(): a,b=layer(first),layer(changed)
        self.assertTrue(torch.allclose(a[:,:4,:],b[:,:4,:],atol=1e-6))
    def test_rejects_too_long_sequence(self):
        from kenneth_ai.language_model import KennethLanguageModel
        model=KennethLanguageModel(10,width=16,layers=1,heads=4,max_length=4)
        with self.assertRaises(ValueError): model(torch.ones((1,5),dtype=torch.long))
if __name__=="__main__": unittest.main()
