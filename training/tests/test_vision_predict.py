import tempfile
import unittest
from pathlib import Path

try:
    import numpy  # noqa: F401
    from PIL import Image
except ImportError:
    numpy = None

from kenneth_ai.vision_dataset import generate_dataset


@unittest.skipIf(numpy is None, "Install optional vision dependencies to run prediction tests.")
class VisionPredictionTests(unittest.TestCase):
    def test_saved_model_can_predict_a_local_png(self):
        from kenneth_ai.vision_cnn import train
        from kenneth_ai.vision_predict import load_model, predict_file
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            data = root / "data"
            generate_dataset(data, samples_per_class=10, seed=19)
            model, metrics = train(data, epochs=1, learning_rate=0.001, seed=19)
            model_dir = root / "model"
            model_dir.mkdir()
            import json
            import numpy as np
            np.savez(model_dir / "tiny-cnn.npz", conv=model.conv, bias=model.bias,
                     head=model.head, head_bias=model.head_bias)
            (model_dir / "metrics.json").write_text(json.dumps(metrics), encoding="utf-8")
            sample = next((data / "test").glob("*/*.png"))
            loaded, labels = load_model(model_dir)
            predictions = predict_file(loaded, labels, sample)
            self.assertGreaterEqual(len(predictions), 1)
            self.assertLessEqual(len(predictions), 3)
            self.assertTrue(all(0 <= item["confidence"] <= 1 for item in predictions))


if __name__ == "__main__":
    unittest.main()
