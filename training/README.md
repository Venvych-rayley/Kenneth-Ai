# KENNETH AI Training Runtime

A pure-Python, standard-library-only research foundation. No paid inference endpoint or external numerical package is required.

## Included

- Dense MLP with forward propagation, backpropagation, SGD and JSON checkpoints.
- CPU tensor engine with rectangular shapes, scalar broadcasting, elementwise arithmetic, 2D matrix multiplication, transpose, reshape, sum and mean.
- Reverse-mode automatic differentiation for the supported operations.
- ReLU, sigmoid and tanh activations.
- Deterministic tests and a GitHub Actions CI workflow.

## Run locally

Requires Python 3.10+.

```bash
cd training
python -m unittest discover -s tests -v
python -m kenneth_ai.cli --epochs 5000
```

The demo writes a checkpoint to `training/artifacts/xor-demo.json`. Do not commit trained weight files to Git.

## Tensor engine limits

The tensor engine is deliberately small and CPU-only. Elementwise operations support identical shapes or scalar broadcasting; general NumPy-style broadcasting, GPU kernels, convolution, batching and optimizers are not implemented yet. Autodiff covers the operations listed above and is not a mature deep-learning framework.

Next: numerical gradient checks, batched tensor operations, convolution primitives, then a tiny convolutional autoencoder trained on a curated, licensed dataset.


## Image recognition starter

The optional vision runtime uses NumPy and Pillow; the base MLP/tensor runtime remains standard-library-only.

```bash
cd training
pip install -e ".[vision]"
python -m kenneth_ai.vision_dataset --output artifacts/vision-shapes --samples-per-class 120
python -m kenneth_ai.vision_audit --data artifacts/vision-shapes
python -m kenneth_ai.vision_cnn --data artifacts/vision-shapes --epochs 80 --learning-rate 0.01 --output artifacts/vision-cnn
python -m kenneth_ai.vision_predict --model artifacts/vision-cnn --image /path/to/your-image.png
```

Run the dataset audit before training: it validates image decoding, manifest paths and dimensions, class/split coverage, provenance fields and exact duplicate images (including duplicates leaking across splits).

The current CNN is a small educational classifier trained on six synthetic geometric-shape classes. Its predictions are not meaningful for arbitrary real-world objects until it is trained on suitable labelled examples. See `docs/ADDING_REAL_IMAGES.md` for preparing a properly licensed local image collection. The manifest builder does not scrape or upload files.


## Object detection foundations

The dependency-free `kenneth_ai.detection` module provides bounding-box validation, Intersection over Union (IoU), class-aware Non-Maximum Suppression (NMS), and box transforms for horizontal flips and image resizing. These are building blocks only, not a trained detector. See `docs/OBJECT_DETECTION_FOUNDATIONS.md`.


## Object-detection data

The object-detection annotation loader accepts one JSON object per image in a
JSONL file. Each object contains an image path relative to the dataset root and
a list of labelled pixel-coordinate boxes. It checks image paths, box
boundaries and duplicate image rows; it can resize images and boxes together
and optionally return normalized RGB pixels.

See docs/OBJECT_DETECTION_DATA.md for the format and examples.

    cd training
    pip install -e ".[vision]"
    python -m kenneth_ai.detection_dataset --data path/to/dataset --annotations annotations.jsonl

This is annotation ingestion, not a trained object detector. Use only images
you have permission to use, and record accurate licence and provenance.


## Trainable object-detection prototype

A first grid-based neural detector is now included. It predicts objectness,
bounding boxes and classes on a 4x4 grid, trains from local JSONL annotations,
decodes predictions and applies NMS.

    cd training
    pip install -e ".[vision]"
    python -m kenneth_ai.detection_dataset --data path/to/data --annotations annotations.jsonl
    python -m kenneth_ai.detection_model --data path/to/data --annotations annotations.jsonl --epochs 20 --output artifacts/grid-detector

See docs/GRID_OBJECT_DETECTOR.md. This is an educational prototype with one
object per grid cell and fixed 32x32 input, not a production detector. It is
not trained on general real-world objects until you provide suitable labelled
images and evaluate it on a separate test set.


## Evaluating object detection

Evaluate a trained detector on a separate held-out dataset. The report includes
precision, recall, F1, mean IoU, per-class AP11 and mAP at IoU 0.50:

    cd training
    pip install -e ".[vision]"
    python -m kenneth_ai.detection_metrics --model artifacts/grid-detector --data path/to/test-data --annotations annotations.jsonl

See docs/DETECTOR_EVALUATION.md for metric definitions and limitations.


## Diffusion engine foundations

The optional NumPy-based DDPM scheduler implements linear/cosine noise schedules, forward noising, epsilon-to-clean reconstruction, reverse posterior steps, sinusoidal time embeddings and classifier-free guidance mathematics. It is a scheduler, not a trained image generator. See `docs/DIFFUSION_ENGINE_FOUNDATIONS.md`.


## Trainable diffusion U-Net

A compact, authored U-Net denoiser is available in `kenneth_ai.unet`. It includes sinusoidal timestep embeddings, residual encoder/decoder blocks, skip connections, bottleneck spatial attention, and optional class conditioning. Install with `pip install -e ".[diffusion]"`. It predicts noise but is not yet a complete text-to-image trainer; see `docs/UNET_DENOISER.md`.


## Train and sample the diffusion U-Net

Install `pip install -e ".[diffusion]"`, then train with `python -m kenneth_ai.diffusion_training train --data path/to/labelled-dataset --epochs 10 --output artifacts/diffusion-unet`. Generate class-conditioned samples with `python -m kenneth_ai.diffusion_training sample --checkpoint artifacts/diffusion-unet/best.pt --count 4 --output artifacts/generated`. Dataset manifests require `file`, `label`, and `split` columns. See `docs/DIFFUSION_TRAINING.md`. The starter shapes teach only geometric classes; text-to-image and photorealistic people require a caption encoder and a substantial licensed image dataset.


## Language model foundations

A small character-level decoder-only Transformer is included for next-token training experiments. It has causal multi-head self-attention, embeddings, residual blocks, AdamW training, validation, checkpoints and temperature/top-k sampling. Install with `pip install -e ".[language]"`. Train using `python -m kenneth_ai.language_training train --text artifacts/curated-corpus/train.txt --validation-text artifacts/curated-corpus/validation.txt --epochs 10`. Generate using `python -m kenneth_ai.language_training sample --checkpoint artifacts/language-model/best.pt --prompt "Bonjour"`. See `docs/LANGUAGE_MODEL_FOUNDATIONS.md`.

This is an untrained educational prototype. No large French corpus or pretrained language weights are included; it is not yet a general-purpose assistant. A small corpus and small model cannot produce ChatGPT-level reasoning.


## Optional language model HTTP API

A FastAPI service can load a trained language checkpoint and expose `/health` and `/generate`. Install `pip install -e ".[language-api]"`, set `KENNETH_AI_CHECKPOINT` and start `uvicorn kenneth_ai.api:app --host 127.0.0.1 --port 8000`. Set `VITE_KENNETH_AI_API_URL` in the web app build environment to connect the Assistant page. The GitHub Pages frontend cannot host this Python service itself. See `docs/LANGUAGE_API.md`; do not expose an unauthenticated public service without HTTPS, quotas and rate limiting.


## Local document memory

The runtime includes a SQLite-backed note store with lightweight keyword retrieval. The language API exposes `POST /memory`, `GET /memory/search?q=...` and `GET /memory/recent`. Retrieved notes and the last eight chat turns are passed as limited context to the language model. Configure the database path with `KENNETH_AI_MEMORY_DB`; see `docs/LOCAL_MEMORY.md`.

This is retrieval, not model learning or vector/semantic memory. Keep the database out of Git and do not expose these endpoints publicly without authentication, authorization, HTTPS and rate limits.


## Local text-corpus preparation

A rights-aware local ingestion pipeline now prepares UTF-8 TXT, Markdown and HTML files for language-model experiments. It strips executable/style content from HTML, deduplicates identical documents, chunks text with overlap, records provenance/licence metadata, and assigns train/validation/test splits per source document to prevent chunk leakage. It never scrapes, uploads or starts training automatically.

```bash
cd training
python -m kenneth_ai.corpus_ingest --input /path/to/authorized-documents --output artifacts/curated-corpus --license "My own writing or licensed material" --confirm-rights
python -m kenneth_ai.corpus_validate --data artifacts/curated-corpus
```

Review `manifest.json` and all generated text before training. Small corpora may not populate validation and test splits. See `docs/CORPUS_INGESTION.md`; do not include private conversations, credentials or sensitive records.
