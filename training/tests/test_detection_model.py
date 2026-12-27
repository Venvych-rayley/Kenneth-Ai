import tempfile
import unittest
from pathlib import Path

try:
    import numpy as np
except ImportError:
    np = None

from kenneth_ai.detection import Box
from kenneth_ai.detection_model import TinyGridDetector, encode_targets


@unittest.skipIf(np is None, "Install optional vision dependencies.")
class TinyGridDetectorTests(unittest.TestCase):
    def test_target_encoding_and_grid_collision(self):
        mapping = {"person": 0}
        target = encode_targets([Box(4, 4, 12, 12, "person")], 32, 32, mapping)
        self.assertEqual(float(target[1, 1, 0]), 1.0)
        self.assertEqual(float(target[..., 0].sum()), 1.0)
        with self.assertRaises(ValueError):
            encode_targets([Box(2, 2, 8, 8, "person"),
                            Box(3, 3, 9, 9, "person")], 32, 32, mapping)

    def test_training_loss_is_finite_and_changes_parameters(self):
        model = TinyGridDetector(["square"], seed=2)
        image = np.full((32, 32, 3), 0.25, dtype=np.float32)
        before = model.weights.copy()
        loss = model.train_one(image, [Box(8, 8, 20, 20, "square")], 0.01)
        self.assertTrue(np.isfinite(loss))
        self.assertFalse(np.array_equal(before, model.weights))

    def test_save_and_load(self):
        model = TinyGridDetector(["cat", "dog"], seed=4)
        with tempfile.TemporaryDirectory() as tmp:
            model.save(Path(tmp))
            loaded = TinyGridDetector.load(Path(tmp))
            self.assertEqual(loaded.classes, model.classes)
            self.assertTrue(np.array_equal(loaded.weights, model.weights))
            self.assertTrue(np.array_equal(loaded.bias, model.bias))

    def test_predict_returns_valid_boxes(self):
        model = TinyGridDetector(["object"], seed=5)
        image = np.zeros((32, 32, 3), dtype=np.float32)
        predictions = model.predict(image, confidence_threshold=0.99)
        for box in predictions:
            box.validate(32, 32)


if __name__ == "__main__":
    unittest.main()
