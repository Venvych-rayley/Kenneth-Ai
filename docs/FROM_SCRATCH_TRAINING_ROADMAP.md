# KENNETH AI STUDIO — From-scratch research and training roadmap

## Strategic decision
The selected direction is **A: build the learning and generation architecture from scratch**, progressing through all modalities: images, characters, video, audio, speech and language.

"From scratch" means KENNETH AI owns its architecture, training code, data pipeline, evaluation, checkpoints and inference runtime. It does **not** mean GitHub Pages or a phone browser can train a frontier-scale model. Training requires datasets, substantial GPU memory, compute time and storage. A free-only plan must begin with small experiments and measured limits.

## Engineering principles
1. No hidden paid inference endpoint and no claim that a procedural renderer is a trained generative model.
2. Preserve the current React/Vite application and existing tools.
3. Keep heavy training separate from the browser UI. The UI manages datasets, jobs, checkpoints and previews; a dedicated runtime performs tensor operations.
4. Record dataset provenance, licence, consent, source, caption, dimensions and split. Do not train on private faces or copyrighted material without appropriate rights and permission.
5. Record architecture version, dataset version, seed, hyperparameters, hardware, loss, validation metrics and checkpoint hash for every experiment.
6. Use train/validation/test splits; never tune on the final test set.
7. Save resumable checkpoints and verify that they reload.
8. Keep large model weights out of Git history; use a suitable artifact/object store.

## Phases
### Phase 01 — Data foundation
- [x] Local IndexedDB image example store.
- [x] Captions, categories, tags and train/validation/test split.
- [x] Dataset manifest export.
- [ ] Portable dataset archive containing metadata and original media.
- [ ] Quality checks: dimensions, duplicate hashes, corrupt files, missing captions and class balance.
- [ ] Provenance, licence and consent fields.

### Phase 02 — Tensor and training runtime
- [x] Add a Python training package in a separate training/ directory.
- [x] Establish deterministic seeds, tensor shapes, automatic gradients and checkpoint format.
- [x] Add CPU unit tests for tensor operations, gradients and the MLP training loop.
- [ ] Add numerical gradient checks and batch training.
- [ ] Add an educational image model and synthetic dataset tests.
- [ ] Add GPU detection and an experiment registry with resumable metadata.

### Phase 03 — Image understanding and visual representations
- [x] Define a staged visual-learning curriculum: pixels, formats, preprocessing, shapes, classification, detection, segmentation, scene understanding, OCR, embeddings and data responsibility.
- [x] Add a deterministic CC0 synthetic PNG dataset generator with six labelled shape classes.
- [x] Generate train/validation/test manifests and publish the dataset as a CI artifact.
- [ ] Implement robust PNG/JPEG/WebP decoding, resizing, channel normalization and augmentation.
- [ ] Implement and train a small CNN for the synthetic shape dataset.
- [ ] Report validation/test metrics and confusion matrix; verify generalization on held-out variations.
- [ ] Add licensed, consented real-world image datasets for objects, animals, people, vehicles, buildings and scenes.
- [ ] Add object detection, segmentation, OCR and image retrieval as separate evaluated tasks.

### Phase 04 — Image generation
- [ ] Implement a small diffusion/noise-prediction model from first principles.
- [ ] Start at low resolution; publish actual training curves and sample grids.
- [ ] Add text conditioning only after unconditional training is reproducible.
- [ ] Track prompt adherence, diversity, artifacts and validation performance.
- [ ] Scale only when compute and dataset capacity justify it.

### Phase 05 — Character identity and scene consistency
- [ ] Define structured character identity records and approved reference sets.
- [ ] Measure identity consistency across held-out poses, lighting and scenes.
- [ ] Separate identity conditioning from style and scene conditioning.

### Phase 06 — Video, audio and speech
- [ ] Build temporal datasets and frame sampling; test motion coherence.
- [ ] Train small audio/speech experiments independently before multimodal fusion.
- [ ] Define synchronization and temporal evaluation.
- [ ] Do not claim coherent video generation from stitched procedural frames.

### Phase 07 — Unified multimodal orchestration
- [ ] Versioned model registry for each modality.
- [ ] Shared prompt, asset and character metadata.
- [ ] Job queue, progress, cancellation, retry and resource accounting.
- [ ] Export formats and reproducible inference manifests.

## Current limitations and honest status
The existing TypeScript TinyNetwork is a small dense MLP for numerical learning demonstrations. It is not a convolutional image model, transformer, diffusion model or video model. The SVG image studio and canvas video engine are procedural renderers, not learned generative models. Browser-based speech transcription is an inference integration, not a speech model trained by this project.

The Dataset Studio stores original image blobs and annotations in IndexedDB on the current browser/device. Browser storage can be cleared, quota-limited or unavailable in private browsing. The current manifest export contains metadata only, not binary image files. Back up original media separately.

The Python tensor engine is a deliberately small CPU implementation. It supports limited broadcasting and reverse-mode gradients for its implemented operations; it is not a mature framework and does not yet include GPU execution or convolution.

The new vision starter dataset is generated synthetic data: useful for validating image pipelines and learning basic shape classification, but not representative of real-world images or sufficient to identify actual people, animals, vehicles, buildings or scenes.

## First measurable milestone
Generate and inspect the CC0 shape dataset; implement image loading and normalization; train a tiny CNN; then publish reproducible train/validation curves, a held-out confusion matrix and a reloadable checkpoint. Only after this milestone should KENNETH AI move to carefully licensed real-world images and broader visual tasks.
