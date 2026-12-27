# Vision learning curriculum and starter dataset

## What KENNETH AI must learn about images

1. **Image representation** — raster pixels, width/height, RGB/RGBA/grayscale, bit depth, PNG/JPEG/WebP, coordinate systems and file validation.
2. **Pre-processing** — decode, resize, crop, normalize, channel ordering, batching and train-only augmentation.
3. **Visual primitives** — edges, corners, contours, geometric shapes, color distributions and textures.
4. **Classification** — labels, class balance, train/validation/test separation, cross-entropy, accuracy, precision, recall, confusion matrices and calibration.
5. **Object detection** — bounding boxes, objectness, class scores, IoU and non-maximum suppression. Initial geometry primitives and tests are in `kenneth_ai.detection`; no learned detector is claimed yet.
6. **Segmentation** — pixel masks, semantic vs instance segmentation and intersection-over-union.
7. **Scene understanding** — objects, attributes, spatial relations, indoor/outdoor context and scene labels.
8. **OCR and document vision** — text regions, character recognition, reading order and layout.
9. **Image similarity and retrieval** — feature embeddings, cosine similarity, nearest neighbours and duplicate detection.
10. **Robustness and responsible data** — lighting, viewpoint, occlusion, blur, domain shift, dataset provenance, licence, consent and privacy.

This list is a learning roadmap, not a claim that these abilities are already implemented.

## First self-generated dataset

Run:

```bash
cd training
python -m kenneth_ai.vision_dataset --output artifacts/vision-shapes --samples-per-class 60
```

It creates 360 deterministic 64×64 RGB PNGs in six classes: circle, square, triangle, star, cross and diamond. Each image has a CSV label, train/validation/test split and provenance. The generated images are synthetic and released as CC0-1.0.

The first dataset teaches pixel handling and simple shape classification only. It does not teach recognition of real people, animals, vehicles, buildings or natural scenes. Those require separately sourced and carefully annotated real-world datasets.

## Reproducibility and evaluation

- Fixed random seed for reproducible generation.
- Stratified split per class (70% train, 15% validation, 15% test).
- The test split must remain untouched until final evaluation.
- The generator uses only the Python standard library; no paid API or external image service is involved.
- The GitHub Actions workflow generates the dataset as a downloadable build artifact rather than committing hundreds of binary images into Git history.

## Next implementation stages

1. Image decoder and tensor loader with channel/shape validation.
2. Resize and normalization with unit tests.
3. Numerical gradient checks and mini-batch training.
4. Small CNN for six-class shape recognition, trained and evaluated on the generated dataset.
5. Add licensed, consented real-world image collections and broader labels.
6. Build object detection, segmentation, OCR and scene-description tasks as separate measurable models.
