# Object-detection annotation format

KENNETH AI accepts one JSON object per image in a JSON Lines (.jsonl) file:

    {"image":"images/street-001.jpg","boxes":[{"label":"person","bbox":[42,18,156,390]},{"label":"car","bbox":[190,140,520,360]}]}
    {"image":"images/park-002.png","boxes":[{"label":"dog","bbox":[75,60,240,255]}]}

- image: path relative to the dataset root.
- label: object class, for example person, dog, car or tree.
- bbox: pixel coordinates [x_min, y_min, x_max, y_max] in the original image.
- Boxes must have positive area and remain inside the image.
- An image must appear only once in the annotation file.
- Images and annotation files stay local; the loader does not scrape, download,
  or upload anything.

## Install and validate

    cd training
    pip install -e ".[vision]"
    python -m kenneth_ai.detection_dataset --data path/to/dataset --annotations annotations.jsonl

The loader can resize images and boxes together and optionally decode RGB pixels
normalized to [0, 1]. This is the data-ingestion layer, not a trained detector.
The next learning stage is a small grid-based neural detector with objectness,
class and box regression losses. Use only images you have permission to use;
do not claim CC0 unless the actual licence grants it.
