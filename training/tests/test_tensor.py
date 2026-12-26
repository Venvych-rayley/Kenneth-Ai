import unittest

from kenneth_ai.tensor import Tensor


class TensorTests(unittest.TestCase):
    def test_shape_and_rectangular_validation(self):
        self.assertEqual(Tensor([[1, 2], [3, 4]]).shape, (2, 2))
        with self.assertRaises(ValueError):
            Tensor([[1, 2], [3]])

    def test_elementwise_and_scalar_broadcast(self):
        result = (Tensor([[1, 2], [3, 4]]) * 2 + 1).tolist()
        self.assertEqual(result, [[3.0, 5.0], [7.0, 9.0]])

    def test_matmul_and_transpose(self):
        a = Tensor([[1, 2, 3], [4, 5, 6]])
        b = Tensor([[1, 2], [3, 4], [5, 6]])
        self.assertEqual(a.matmul(b).tolist(), [[22.0, 28.0], [49.0, 64.0]])
        self.assertEqual(a.T.tolist(), [[1.0, 4.0], [2.0, 5.0], [3.0, 6.0]])

    def test_reshape_sum_and_mean(self):
        x = Tensor([[1, 2], [3, 4]])
        self.assertEqual(x.reshape((4,)).tolist(), [1.0, 2.0, 3.0, 4.0])
        self.assertEqual(x.sum().item(), 10.0)
        self.assertEqual(x.mean().item(), 2.5)

    def test_autodiff_elementwise_and_matmul(self):
        x = Tensor([[1.0, 2.0], [3.0, 4.0]], requires_grad=True)
        w = Tensor([[2.0], [1.0]], requires_grad=True)
        loss = x.matmul(w).mean()
        loss.backward()
        self.assertAlmostEqual(loss.item(), 5.0)
        self.assertEqual(x.grad, [1.0, 0.5, 1.0, 0.5])
        self.assertEqual(w.grad, [2.0, 3.0])

    def test_autodiff_activation_and_scalar_broadcast(self):
        x = Tensor([-1.0, 0.0, 2.0], requires_grad=True)
        loss = (x.relu() * 3.0).sum()
        loss.backward()
        self.assertEqual(x.grad, [0.0, 0.0, 3.0])

    def test_rejects_incompatible_shapes(self):
        with self.assertRaises(ValueError):
            Tensor([1, 2]) + Tensor([1, 2, 3])
        with self.assertRaises(ValueError):
            Tensor([[1, 2]]) @ Tensor([[1, 2]])
        with self.assertRaises(ValueError):
            Tensor([1, 2]).reshape((3,))


if __name__ == "__main__":
    unittest.main()
