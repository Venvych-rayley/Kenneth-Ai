import unittest

import numpy as np

from kenneth_ai.diffusion import (
    DiffusionSchedule,
    classifier_free_guidance,
    cosine_beta_schedule,
    linear_beta_schedule,
    sinusoidal_time_embedding,
)


class DiffusionScheduleTests(unittest.TestCase):
    def test_schedules_are_valid_and_monotonic_cumulative(self):
        for betas in (linear_beta_schedule(32), cosine_beta_schedule(32)):
            self.assertEqual(betas.shape, (32,))
            self.assertTrue(np.all((betas > 0) & (betas < 1)))
            schedule = DiffusionSchedule(betas)
            self.assertTrue(np.all(np.diff(schedule.alpha_bars) < 0))

    def test_forward_noising_and_clean_reconstruction(self):
        schedule = DiffusionSchedule.linear(100)
        clean = np.full((2, 3, 8, 8), 0.25, dtype=np.float32)
        noise = np.linspace(-1, 1, clean.size, dtype=np.float32).reshape(clean.shape)
        noisy = schedule.add_noise(clean, noise, [12, 70])
        recovered = schedule.predict_clean(noisy, noise, [12, 70])
        np.testing.assert_allclose(recovered, clean, atol=2e-5)

    def test_scalar_timestep_broadcasts_over_batch(self):
        schedule = DiffusionSchedule.cosine(20)
        clean = np.ones((3, 4, 4, 3), dtype=np.float32)
        noise = np.zeros_like(clean)
        noisy = schedule.add_noise(clean, noise, 5)
        self.assertEqual(noisy.shape, clean.shape)
        np.testing.assert_allclose(noisy[0], noisy[2])

    def test_reverse_step_does_not_add_noise_at_t_zero(self):
        schedule = DiffusionSchedule.linear(20)
        noisy = np.ones((2, 4, 4, 3), dtype=np.float32)
        predicted = np.zeros_like(noisy)
        random_noise = np.full_like(noisy, 100.0)
        actual = schedule.reverse_step(noisy, predicted, 0, random_noise)
        expected = schedule.reverse_mean(noisy, predicted, 0)
        np.testing.assert_allclose(actual, expected)

    def test_reverse_step_uses_variance_for_nonzero_t(self):
        schedule = DiffusionSchedule.linear(20)
        noisy = np.zeros((1, 2, 2, 3), dtype=np.float32)
        predicted = np.zeros_like(noisy)
        z = np.ones_like(noisy)
        actual = schedule.reverse_step(noisy, predicted, 5, z)
        expected = schedule.reverse_mean(noisy, predicted, 5) + np.sqrt(schedule.posterior_variance[5])
        np.testing.assert_allclose(actual, expected, atol=1e-6)

    def test_time_embedding_supports_odd_dimensions(self):
        embedding = sinusoidal_time_embedding([0, 1, 2], 7)
        self.assertEqual(embedding.shape, (3, 7))
        np.testing.assert_allclose(embedding[0, :3], np.ones(3))
        self.assertTrue(np.all(np.isfinite(embedding)))

    def test_classifier_free_guidance(self):
        uncond = np.ones((2, 3), dtype=np.float32)
        cond = np.full((2, 3), 3.0, dtype=np.float32)
        np.testing.assert_allclose(classifier_free_guidance(uncond, cond, 2), 5.0)
        np.testing.assert_allclose(classifier_free_guidance(uncond, cond, 0), uncond)

    def test_invalid_shapes_and_timesteps_are_rejected(self):
        schedule = DiffusionSchedule.linear(10)
        with self.assertRaises(ValueError):
            schedule.add_noise(np.zeros((2, 3)), np.zeros((1, 3)), 2)
        with self.assertRaises(ValueError):
            schedule.add_noise(np.zeros((2, 3)), np.zeros((2, 3)), 10)
        with self.assertRaises(ValueError):
            classifier_free_guidance(np.zeros(2), np.zeros(3))


if __name__ == "__main__":
    unittest.main()
