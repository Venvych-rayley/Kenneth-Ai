import csv
import tempfile
import unittest
from pathlib import Path

from kenneth_ai.vision_dataset import CLASSES, generate_dataset


class VisionDatasetTests(unittest.TestCase):
    def test_generates_valid_pngs_and_balanced_splits(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / "dataset"
            count = generate_dataset(root, samples_per_class=20, seed=7)
            self.assertEqual(count, len(CLASSES) * 20)
            with (root / "manifest.csv").open(encoding="utf-8") as handle:
                rows = list(csv.DictReader(handle))
            self.assertEqual(len(rows), count)
            self.assertEqual({row["label"] for row in rows}, set(CLASSES))
            self.assertEqual({row["split"] for row in rows}, {"train", "validation", "test"})
            self.assertTrue(all(row["license"] == "CC0-1.0" for row in rows))
            for row in rows[:8]:
                image = (root / row["file"]).read_bytes()
                self.assertTrue(image.startswith(b"\x89PNG\r\n\x1a\n"))
                self.assertEqual(int.from_bytes(image[16:20], "big"), 64)
                self.assertEqual(int.from_bytes(image[20:24], "big"), 64)

    def test_rejects_too_small_class_count(self):
        with tempfile.TemporaryDirectory() as tmp:
            with self.assertRaises(ValueError):
                generate_dataset(Path(tmp) / "bad", samples_per_class=4)


if __name__ == "__main__":
    unittest.main()
