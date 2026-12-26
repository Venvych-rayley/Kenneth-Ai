import csv
import tempfile
import unittest
from pathlib import Path

from kenneth_ai.image_manifest import build_manifest


class ImageManifestTests(unittest.TestCase):
    def test_creates_stratified_manifest_and_records_provenance(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / "raw"
            for label in ("cat", "dog"):
                folder = root / label
                folder.mkdir(parents=True)
                for index in range(10):
                    (folder / f"{index}.jpg").write_bytes(b"test-image-placeholder")
            output = Path(tmp) / "processed" / "manifest.csv"
            count = build_manifest(root, output, license_name="CC BY 4.0",
                                   source_name="User-provided licensed collection", seed=5)
            self.assertEqual(count, 20)
            with output.open(encoding="utf-8") as handle:
                rows = list(csv.DictReader(handle))
            self.assertEqual({row["label"] for row in rows}, {"cat", "dog"})
            self.assertEqual({row["split"] for row in rows}, {"train", "validation", "test"})
            self.assertTrue(all(row["license"] == "CC BY 4.0" for row in rows))
            self.assertTrue(all(row["source"] for row in rows))

    def test_requires_provenance(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / "raw"
            for label in ("a", "b"):
                folder = root / label
                folder.mkdir(parents=True)
                for index in range(3):
                    (folder / f"{index}.png").write_bytes(b"x")
            with self.assertRaises(ValueError):
                build_manifest(root, Path(tmp) / "manifest.csv",
                                license_name="", source_name="unknown")


if __name__ == "__main__":
    unittest.main()
