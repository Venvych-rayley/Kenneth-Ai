# Adding real images to KENNETH AI

The synthetic shape set is only a first exercise. To add real-world examples,
prepare a local folder collection with one subfolder per label:

```text
my-images/
  cat/
    cat-001.jpg
    cat-002.jpg
  dog/
    dog-001.jpg
    dog-002.jpg
```

Use at least three images per class for a basic split; larger and diverse
collections are strongly preferred. Make sure you have the right to use every
image, and do not include private or identifiable people's photos without
appropriate permission.

Create a manifest:

```bash
cd training
python -m kenneth_ai.image_manifest \
  --input /path/to/my-images \
  --output /path/to/manifest.csv \
  --license "CC BY 4.0" \
  --source "Name of dataset / permission basis"
```

The script only indexes files already on the machine. It does not scrape,
download, or upload images. It records the source and licence in the manifest.
The current training loader expects image paths to be relative to the dataset
root and a manifest with file, label and split columns; place/copy the manifest
and its images into a common dataset root before training.

Never claim that a dataset is public-domain or CC0 unless its actual licence
says so. Keep the original source and attribution details.
