# DDPM U-Net training and sampling

Train from a labelled local image dataset containing manifest.csv with file,
label and split columns (train/validation/test). Images must be in the dataset
root and must be licensed for this use.

    cd training
    pip install -e ".[diffusion]"
    python -m kenneth_ai.diffusion_training train --data artifacts/vision-shapes --epochs 10 --image-size 32 --timesteps 100 --output artifacts/diffusion-unet
    python -m kenneth_ai.diffusion_training sample --checkpoint artifacts/diffusion-unet/best.pt --count 4 --steps 50 --output artifacts/generated

Training optimizes noise-prediction MSE and saves latest.pt, best.pt and
metrics.json. Sampling uses the trained class-conditioned model and writes PNG
files. CPU works for tiny experiments; CUDA is used when available.

This is not yet text-to-image. The supplied starter dataset contains synthetic
geometric shapes, so generated samples learn those simple categories only.
For human portraits, clothing, locations and photographic styles, prepare a
large, diverse, correctly licensed image dataset with class labels. Prompt
generation requires a text encoder and paired image-caption training, neither
of which is implemented here.
