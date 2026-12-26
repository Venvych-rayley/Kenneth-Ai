import tempfile
import unittest
from pathlib import Path

from kenneth_ai.network import DenseNetwork


XOR = [
    ([0.0, 0.0], [0.0]),
    ([0.0, 1.0], [1.0]),
    ([1.0, 0.0], [1.0]),
    ([1.0, 1.0], [0.0]),
]


class DenseNetworkTests(unittest.TestCase):
    def test_forward_shape_and_finite_outputs(self):
        model = DenseNetwork([2, 4, 1], seed=3)
        output = model.predict([0.25, 0.75])
        self.assertEqual(len(output), 1)
        self.assertTrue(0.0 <= output[0] <= 1.0)

    def test_training_reduces_xor_loss(self):
        model = DenseNetwork([2, 4, 1], seed=11)
        before = model.loss(XOR)
        model.train(XOR, epochs=5000, learning_rate=0.5, seed=19)
        after = model.loss(XOR)
        self.assertLess(after, before * 0.25)
        predictions = [model.predict(row[0])[0] for row in XOR]
        self.assertGreater(predictions[1], 0.7)
        self.assertGreater(predictions[2], 0.7)
        self.assertLess(predictions[0], 0.3)
        self.assertLess(predictions[3], 0.3)

    def test_checkpoint_round_trip(self):
        model = DenseNetwork([2, 3, 1], seed=5)
        model.train(XOR, epochs=80, learning_rate=0.3)
        expected = model.predict([1.0, 0.0])
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "checkpoint.json"
            model.save(path)
            restored = DenseNetwork.load(path)
        self.assertEqual(model.sizes, restored.sizes)
        self.assertEqual(model.epochs_trained, restored.epochs_trained)
        for left, right in zip(expected, restored.predict([1.0, 0.0])):
            self.assertAlmostEqual(left, right, places=10)

    def test_rejects_invalid_input(self):
        model = DenseNetwork([2, 2, 1])
        with self.assertRaises(ValueError):
            model.predict([1.0])
        with self.assertRaises(ValueError):
            model.predict([float("nan"), 0.0])

    def test_rejects_bad_checkpoint_format(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "bad.json"
            path.write_text('{"format":"unknown"}', encoding="utf-8")
            with self.assertRaises(ValueError):
                DenseNetwork.load(path)


if __name__ == "__main__":
    unittest.main()
