import unittest

try:
    import torch
except ImportError:
    torch = None

from kenneth_ai.unet import KennethUNet, parameter_count


@unittest.skipIf(torch is None, "PyTorch optional dependency is not installed")
class KennethUNetTests(unittest.TestCase):
    def test_forward_preserves_rgb_image_shape(self):
        model = KennethUNet(base_channels=8)
        image = torch.randn(2, 3, 32, 32)
        timestep = torch.tensor([2, 9])
        output = model(image, timestep)
        self.assertEqual(output.shape, image.shape)
        self.assertTrue(torch.isfinite(output).all())

    def test_forward_supports_class_conditioning(self):
        model = KennethUNet(base_channels=8, num_classes=5)
        image = torch.randn(2, 3, 32, 32)
        output = model(image, torch.tensor([1, 8]), torch.tensor([2, 4]))
        self.assertEqual(output.shape, image.shape)

    def test_backward_produces_finite_gradients(self):
        model = KennethUNet(base_channels=8)
        image = torch.randn(2, 3, 32, 32)
        output = model(image, torch.tensor([1, 5]))
        loss = (output - torch.randn_like(output)).square().mean()
        loss.backward()
        gradients = [p.grad for p in model.parameters() if p.grad is not None]
        self.assertTrue(gradients)
        self.assertTrue(all(torch.isfinite(g).all() for g in gradients))

    def test_rejects_invalid_image_size(self):
        model = KennethUNet(base_channels=8)
        with self.assertRaises(ValueError):
            model(torch.randn(1, 3, 30, 30), torch.tensor([1]))

    def test_parameter_count_is_positive(self):
        self.assertGreater(parameter_count(KennethUNet(base_channels=8)), 0)


if __name__ == "__main__":
    unittest.main()
