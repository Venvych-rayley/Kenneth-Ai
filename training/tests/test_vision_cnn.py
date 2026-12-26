import tempfile
import unittest
from pathlib import Path

try:
    import numpy  # noqa: F401
    from PIL import Image  # noqa: F401
except ImportError:
    numpy = None

from kenneth_ai.vision_dataset import generate_dataset


@unittest.skipIf(numpy is None, "Install the optional vision dependencies to run CNN tests.")
class TinyCNNTests(unittest.TestCase):
    def test_cnn_forward_and_training_are_finite(self):
        from kenneth_ai.vision_cnn import TinyCNN, load_dataset, evaluate
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / "data"
            generate_dataset(root, samples_per_class=10, seed=3)
            data, labels = load_dataset(root)
            model = TinyCNN(len(labels), seed=3)
            image, target = data["train"][0]
            probs, _ = model.forward(image)
            self.assertEqual(probs.shape, (len(labels),))
            self.assertEqual(model.head.shape[0], 15 * 15 * 8)
            self.assertEqual(model.head.shape[0], 15 * 15 * 8)
            self.assertAlmostEqual(float(probs.sum()), 1.0, places=5)
            loss = model.train_one(image, target, 0.01)
            self.assertTrue(loss >= 0)
            metrics = evaluate(model, data["test"])
            self.assertEqual(metrics["count"], len(data["test"]))


if __name__ == "__main__":
    unittest.main()
