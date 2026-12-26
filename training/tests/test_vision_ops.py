import unittest

from kenneth_ai.vision_ops import (
    horizontal_flip, normalize_rgb, resize_nearest, rotate_90_clockwise,
    to_grayscale,
)


class VisionOpsTests(unittest.TestCase):
    def setUp(self):
        self.pixels = [(255, 0, 0), (0, 255, 0), (0, 0, 255), (255, 255, 255)]

    def test_grayscale_and_normalization(self):
        gray = to_grayscale(self.pixels, 2, 2)
        self.assertEqual(len(gray), 4)
        normalized = normalize_rgb(self.pixels, 2, 2)
        self.assertEqual(normalized[0], (1.0, -1.0, -1.0))

    def test_horizontal_flip(self):
        self.assertEqual(horizontal_flip(self.pixels, 2, 2),
                         [self.pixels[1], self.pixels[0], self.pixels[3], self.pixels[2]])

    def test_resize_nearest(self):
        enlarged = resize_nearest(self.pixels, 2, 2, 4, 4)
        self.assertEqual(len(enlarged), 16)
        self.assertEqual(enlarged[0], self.pixels[0])
        self.assertEqual(enlarged[-1], self.pixels[-1])

    def test_rotate_rectangular_image(self):
        source = [(1, 0, 0), (2, 0, 0), (3, 0, 0), (4, 0, 0), (5, 0, 0), (6, 0, 0)]
        rotated, width, height = rotate_90_clockwise(source, 3, 2)
        self.assertEqual((width, height), (2, 3))
        self.assertEqual([p[0] for p in rotated], [4, 1, 5, 2, 6, 3])

    def test_rejects_bad_dimensions(self):
        with self.assertRaises(ValueError):
            to_grayscale(self.pixels, 3, 2)


if __name__ == "__main__":
    unittest.main()
