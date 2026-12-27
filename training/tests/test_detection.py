import unittest

from kenneth_ai.detection import (
    Box, horizontal_flip_box, intersection_over_union,
    non_max_suppression, resize_box, validate_annotations,
)


class DetectionGeometryTests(unittest.TestCase):
    def test_iou_identical_and_disjoint(self):
        a = Box(0, 0, 10, 10, "cat")
        self.assertEqual(intersection_over_union(a, a), 1.0)
        b = Box(20, 20, 30, 30, "cat")
        self.assertEqual(intersection_over_union(a, b), 0.0)

    def test_iou_partial_overlap(self):
        a = Box(0, 0, 10, 10, "cat")
        b = Box(5, 5, 15, 15, "cat")
        self.assertAlmostEqual(intersection_over_union(a, b), 25 / 175)

    def test_nms_suppresses_same_class_duplicate(self):
        boxes = [
            Box(0, 0, 10, 10, "cat", 0.9),
            Box(1, 1, 11, 11, "cat", 0.8),
            Box(1, 1, 11, 11, "dog", 0.7),
        ]
        kept = non_max_suppression(boxes, iou_threshold=0.5)
        self.assertEqual([box.label for box in kept], ["cat", "dog"])

    def test_nms_can_be_class_agnostic(self):
        boxes = [Box(0, 0, 10, 10, "cat", 0.9),
                 Box(1, 1, 11, 11, "dog", 0.8)]
        self.assertEqual(len(non_max_suppression(boxes, class_aware=False)), 1)

    def test_score_filter_and_threshold_validation(self):
        boxes = [Box(0, 0, 5, 5, "cat", 0.2), Box(8, 8, 9, 9, "cat", 0.8)]
        self.assertEqual(len(non_max_suppression(boxes, score_threshold=0.5)), 1)
        with self.assertRaises(ValueError):
            non_max_suppression(boxes, iou_threshold=2)

    def test_annotation_validation(self):
        good = Box(1, 2, 8, 9, "person")
        self.assertEqual(validate_annotations([good], width=10, height=10), [good])
        with self.assertRaises(ValueError):
            validate_annotations([Box(-1, 0, 8, 9, "person")], width=10, height=10)

    def test_flip_and_resize_transformations(self):
        box = Box(2, 1, 6, 5, "car", 0.75)
        self.assertEqual(horizontal_flip_box(box, 10), Box(4, 1, 8, 5, "car", 0.75))
        self.assertEqual(resize_box(box, 10, 10, 20, 5),
                         Box(4, 0.5, 12, 2.5, "car", 0.75))


if __name__ == "__main__":
    unittest.main()
