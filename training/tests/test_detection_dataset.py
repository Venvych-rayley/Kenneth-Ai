import json
import tempfile
import unittest
from pathlib import Path

from PIL import Image

from kenneth_ai.detection_dataset import iter_detection_dataset, audit_detection_annotations


class DetectionDatasetTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        (self.root / "images").mkdir()
        Image.new("RGB", (20, 10), (255, 0, 0)).save(self.root / "images" / "sample.png")
        self.annotation = self.root / "annotations.jsonl"
        self.annotation.write_text(json.dumps({
            "image": "images/sample.png",
            "boxes": [{"label": "person", "bbox": [2, 1, 12, 9]}],
        }) + "\n", encoding="utf-8")

    def tearDown(self):
        self.temp.cleanup()

    def test_loads_and_resizes_boxes_and_pixels(self):
        sample = next(iter_detection_dataset(
            self.root, self.annotation, image_size=(10, 5), include_pixels=True
        ))
        self.assertEqual((sample.width, sample.height), (10, 5))
        self.assertEqual(sample.boxes[0].label, "person")
        self.assertEqual(sample.boxes[0].x_min, 1)
        self.assertEqual(sample.boxes[0].y_min, 0.5)
        self.assertEqual(len(sample.pixels), 10 * 5 * 3)
        self.assertAlmostEqual(sample.pixels[0], 1.0)

    def test_audit_reports_classes_and_object_count(self):
        report = audit_detection_annotations(self.root, self.annotation)
        self.assertTrue(report["ok"])
        self.assertEqual(report["images"], 1)
        self.assertEqual(report["objects"], 1)
        self.assertEqual(report["classes"], ["person"])

    def test_rejects_out_of_bounds_boxes(self):
        self.annotation.write_text(json.dumps({
            "image": "images/sample.png",
            "boxes": [{"label": "car", "bbox": [-1, 0, 4, 5]}],
        }), encoding="utf-8")
        with self.assertRaises(ValueError):
            list(iter_detection_dataset(self.root, self.annotation))

    def test_rejects_paths_outside_dataset(self):
        self.annotation.write_text(json.dumps({
            "image": "../outside.png", "boxes": [],
        }), encoding="utf-8")
        with self.assertRaises(ValueError):
            list(iter_detection_dataset(self.root, self.annotation))

    def test_rejects_duplicate_image_rows(self):
        row = self.annotation.read_text(encoding="utf-8")
        self.annotation.write_text(row + row, encoding="utf-8")
        with self.assertRaises(ValueError):
            list(iter_detection_dataset(self.root, self.annotation))


if __name__ == "__main__":
    unittest.main()
