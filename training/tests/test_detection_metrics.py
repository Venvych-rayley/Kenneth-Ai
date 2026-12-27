import unittest

from kenneth_ai.detection import Box
from kenneth_ai.detection_metrics import evaluate_detections


class DetectionMetricsTests(unittest.TestCase):
    def test_perfect_predictions(self):
        gt = [[Box(0, 0, 10, 10, "cat")]]
        pred = [[Box(0, 0, 10, 10, "cat", 0.9)]]
        result = evaluate_detections(pred, gt, ["cat"])
        self.assertEqual(result["precision"], 1.0)
        self.assertEqual(result["recall"], 1.0)
        self.assertEqual(result["f1"], 1.0)
        self.assertEqual(result["mean_iou"], 1.0)
        self.assertEqual(result["map50_11point"], 1.0)

    def test_duplicate_detection_is_false_positive(self):
        gt = [[Box(0, 0, 10, 10, "cat")]]
        pred = [[Box(0, 0, 10, 10, "cat", 0.9),
                 Box(0, 0, 10, 10, "cat", 0.8)]]
        result = evaluate_detections(pred, gt, ["cat"])
        self.assertEqual(result["true_positives"], 1)
        self.assertEqual(result["false_positives"], 1)
        self.assertEqual(result["false_negatives"], 0)
        self.assertAlmostEqual(result["precision"], 0.5)

    def test_wrong_class_is_false_positive_and_false_negative(self):
        gt = [[Box(0, 0, 10, 10, "cat")]]
        pred = [[Box(0, 0, 10, 10, "dog", 0.9)]]
        result = evaluate_detections(pred, gt, ["cat", "dog"])
        self.assertEqual(result["false_positives"], 1)
        self.assertEqual(result["false_negatives"], 1)

    def test_missing_detection(self):
        gt = [[Box(0, 0, 10, 10, "cat")]]
        result = evaluate_detections([[]], gt, ["cat"])
        self.assertEqual(result["recall"], 0.0)
        self.assertEqual(result["false_negatives"], 1)

    def test_empty_ground_truth_and_predictions(self):
        result = evaluate_detections([[]], [[]], ["cat"])
        self.assertEqual(result["precision"], 0.0)
        self.assertEqual(result["recall"], 0.0)
        self.assertEqual(result["map50_11point"], 0.0)

    def test_invalid_inputs(self):
        with self.assertRaises(ValueError):
            evaluate_detections([], [[]], ["cat"])
        with self.assertRaises(ValueError):
            evaluate_detections([[]], [[]], ["cat"], 0)


if __name__ == "__main__":
    unittest.main()
