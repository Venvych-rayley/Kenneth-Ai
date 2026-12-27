# Evaluating the grid object detector

Run evaluation on a held-out dataset (not the same images used for training):

```bash
cd training
pip install -e ".[vision]"
python -m kenneth_ai.detection_metrics --model artifacts/grid-detector \
  --data path/to/test-data --annotations annotations.jsonl
```

The evaluator performs confidence-ranked, class-aware, one-to-one matching.
A prediction is a true positive when its best unmatched ground-truth box has
IoU at or above the chosen threshold (default 0.50). Duplicate detections count
as false positives; missed annotations count as false negatives.

Reported metrics:
- precision = TP / (TP + FP)
- recall = TP / (TP + FN)
- F1 = harmonic mean of precision and recall
- mean IoU = average overlap of matched true positives
- AP11 = 11-point interpolated average precision for each class
- mAP50_11point = mean AP11 across the configured classes at IoU 0.50

This is a transparent educational metric implementation, not the full COCO
evaluation protocol. The test set must be separate from training data. Results
are meaningful only when annotations are accurate and representative.
