# Grid-based neural object detector

The current prototype adds a trainable detector to KENNETH AI's learning runtime.
It divides a 32x32 RGB image into a 4x4 grid. Each cell predicts objectness,
center offsets, normalized width/height and class probabilities. Training uses
binary cross-entropy for objectness, squared error for box coordinates and
softmax cross-entropy for classes. Predictions are decoded to pixel boxes and
filtered with non-maximum suppression.

## Important limitations

- One object center per grid cell; collisions are rejected instead of silently
  losing annotations.
- A small linear per-cell head, not a full YOLO/RetinaNet/Faster R-CNN model.
- Fixed 32x32 input, CPU/NumPy training, no GPU or feature pyramid.
- The model learns only from correctly labelled images supplied by the user.
  Synthetic shape classification data is not a substitute for detection boxes.
- This prototype needs real evaluation (precision, recall, mAP) before any
  claim of useful real-world detection.

## Annotation format and training

See OBJECT_DETECTION_DATA.md. Place images and annotations.jsonl in one dataset
folder, then run:

    cd training
    pip install -e ".[vision]"
    python -m kenneth_ai.detection_dataset --data path/to/data --annotations annotations.jsonl
    python -m kenneth_ai.detection_model --data path/to/data --annotations annotations.jsonl --epochs 20 --output artifacts/grid-detector

The saved model consists of grid-detector.npz and classes.json. Keep private
photos and datasets local and use only material you have permission to process.
