"""Detection metrics: class-aware greedy matching, precision, recall and AP@IoU.

Metrics are computed per class and globally. AP uses the 11-point interpolated
precision-recall definition; mAP50 is the mean AP at IoU >= 0.50.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

from .detection import Box, intersection_over_union
from .detection_dataset import iter_detection_dataset


def _average_precision(recall_values, precision_values):
    if not recall_values:
        return 0.0
    return sum(
        max((p for r, p in zip(recall_values, precision_values) if r >= threshold), default=0.0)
        for threshold in (i / 10 for i in range(11))
    ) / 11.0


def evaluate_detections(predictions, ground_truths, classes, iou_threshold=0.5):
    """Evaluate lists of per-image Box predictions and ground truths."""
    if not 0 < iou_threshold <= 1:
        raise ValueError("iou_threshold must be in (0, 1].")
    if len(predictions) != len(ground_truths):
        raise ValueError("Predictions and ground truths must have equal image counts.")
    class_names = sorted(set(classes) | {box.label for image_boxes in ground_truths for box in image_boxes})
    results = {}
    total_tp = total_fp = total_fn = 0
    ap_values = []
    matched_ious = []

    for label in class_names:
        gt_by_image = [
            [box for box in boxes if box.label == label]
            for boxes in ground_truths
        ]
        gt_count = sum(map(len, gt_by_image))
        matched = [set() for _ in ground_truths]
        ranked = []
        for image_index, boxes in enumerate(predictions):
            for box in boxes:
                if box.label == label:
                    ranked.append((float(box.score), image_index, box))
        ranked.sort(key=lambda item: item[0], reverse=True)

        tp_flags, fp_flags, ious = [], [], []
        for score, image_index, pred in ranked:
            candidates = [
                (intersection_over_union(pred, gt), gt_index)
                for gt_index, gt in enumerate(gt_by_image[image_index])
                if gt_index not in matched[image_index]
            ]
            best_iou, best_index = max(candidates, default=(0.0, None))
            if best_index is not None and best_iou >= iou_threshold:
                matched[image_index].add(best_index)
                tp_flags.append(1)
                fp_flags.append(0)
                ious.append(best_iou)
            else:
                tp_flags.append(0)
                fp_flags.append(1)

        cumulative_tp = cumulative_fp = 0
        recalls, precisions = [], []
        for tp, fp in zip(tp_flags, fp_flags):
            cumulative_tp += tp
            cumulative_fp += fp
            recalls.append(cumulative_tp / gt_count if gt_count else 0.0)
            precisions.append(cumulative_tp / (cumulative_tp + cumulative_fp))

        tp_count = sum(tp_flags)
        fp_count = sum(fp_flags)
        fn_count = gt_count - tp_count
        precision = tp_count / (tp_count + fp_count) if tp_count + fp_count else 0.0
        recall = tp_count / gt_count if gt_count else 0.0
        f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
        ap = _average_precision(recalls, precisions) if gt_count else 0.0
        mean_iou = sum(ious) / len(ious) if ious else 0.0
        results[label] = {
            "ground_truths": gt_count, "true_positives": tp_count,
            "false_positives": fp_count, "false_negatives": fn_count,
            "precision": precision, "recall": recall, "f1": f1,
            "mean_iou": mean_iou, "ap11": ap,
        }
        total_tp += tp_count
        total_fp += fp_count
        total_fn += fn_count
        ap_values.append(ap)
        matched_ious.extend(ious)

    precision = total_tp / (total_tp + total_fp) if total_tp + total_fp else 0.0
    recall = total_tp / (total_tp + total_fn) if total_tp + total_fn else 0.0
    f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
    return {
        "iou_threshold": iou_threshold,
        "images": len(predictions),
        "true_positives": total_tp, "false_positives": total_fp,
        "false_negatives": total_fn,
        "precision": precision, "recall": recall, "f1": f1,
        "mean_iou": sum(matched_ious) / len(matched_ious) if matched_ious else 0.0,
        "map50_11point": sum(ap_values) / len(ap_values) if ap_values else 0.0,
        "per_class": results,
    }


def evaluate_model(model, samples, confidence_threshold=0.25, iou_threshold=0.5):
    predictions, ground_truths = [], []
    for sample in samples:
        import numpy as np
        image = np.asarray(sample.pixels, dtype=np.float32).reshape(32, 32, 3)
        predictions.append(model.predict(image, confidence_threshold=confidence_threshold))
        ground_truths.append(list(sample.boxes))
    return evaluate_detections(predictions, ground_truths, model.classes, iou_threshold)


def main():
    parser = argparse.ArgumentParser(description="Evaluate a trained KENNETH AI grid detector.")
    parser.add_argument("--model", type=Path, required=True)
    parser.add_argument("--data", type=Path, required=True)
    parser.add_argument("--annotations", type=Path, default=Path("annotations.jsonl"))
    parser.add_argument("--confidence", type=float, default=0.25)
    parser.add_argument("--iou", type=float, default=0.5)
    args = parser.parse_args()
    if not 0 <= args.confidence <= 1:
        parser.error("confidence must be between 0 and 1")
    from .detection_model import TinyGridDetector
    model = TinyGridDetector.load(args.model)
    samples = list(iter_detection_dataset(args.data, args.annotations,
                                          image_size=(32, 32), include_pixels=True))
    metrics = evaluate_model(model, samples, args.confidence, args.iou)
    print(json.dumps(metrics, indent=2))


if __name__ == "__main__":
    main()
