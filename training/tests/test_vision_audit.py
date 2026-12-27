import csv
import tempfile
import unittest
from pathlib import Path

try:
    from PIL import Image
except ImportError:
    Image = None

from kenneth_ai.vision_dataset import generate_dataset


@unittest.skipIf(Image is None, "Install Pillow to run dataset audit tests.")
class VisionAuditTests(unittest.TestCase):
    def test_generated_dataset_passes_audit(self):
        from kenneth_ai.vision_audit import audit_dataset
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / "data"
            generate_dataset(root, samples_per_class=10, seed=31)
            report = audit_dataset(root)
            self.assertTrue(report["ok"], report["errors"])
            self.assertEqual(report["images_checked"], 60)
            self.assertEqual(len(report["class_counts"]), 6)

    def test_detects_missing_image(self):
        from kenneth_ai.vision_audit import audit_dataset
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / "data"
            generate_dataset(root, samples_per_class=10, seed=32)
            with (root / "manifest.csv").open(newline="", encoding="utf-8") as handle:
                rows = list(csv.DictReader(handle))
            (root / rows[0]["file"]).unlink()
            report = audit_dataset(root)
            self.assertFalse(report["ok"])
            self.assertTrue(any("image not found" in error for error in report["errors"]))

    def test_detects_cross_split_duplicate_content(self):
        from kenneth_ai.vision_audit import audit_dataset
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / "data"
            generate_dataset(root, samples_per_class=10, seed=33)
            with (root / "manifest.csv").open(newline="", encoding="utf-8") as handle:
                rows = list(csv.DictReader(handle))
            first, second = rows[0], next(row for row in rows if row["split"] != rows[0]["split"])
            (root / second["file"]).write_bytes((root / first["file"]).read_bytes())
            report = audit_dataset(root)
            self.assertFalse(report["ok"])
            self.assertTrue(any("Exact duplicate" in error for error in report["errors"]))


if __name__ == "__main__":
    unittest.main()
