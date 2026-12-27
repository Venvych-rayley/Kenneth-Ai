# KENNETH AI language model foundations

The language engine now has a first decoder-only Transformer implementation. It is a small character-level next-token predictor built with PyTorch, with token and position embeddings, causal multi-head self-attention, feed-forward blocks, residual connections, layer normalization, gradient clipping, AdamW, checkpoints and temperature/top-k sampling.

## Install and train

From the repository's training directory:

    pip install -e ".[language]"
    python -m kenneth_ai.language_training train --text path/to/licensed-french-corpus.txt --epochs 10 --output artifacts/language-model
    python -m kenneth_ai.language_training sample --checkpoint artifacts/language-model/best.pt --prompt "Bonjour, je suis"

The input is a UTF-8 plain-text corpus that you have permission to use. Keep private or sensitive material out of training data. This starter uses a simple sequential 90/10 split for quick experiments; serious evaluation requires a separate held-out test corpus.

## Important limitations

This is a research and learning foundation, not a trained general assistant. The repository does not include a substantial French corpus or pretrained weights. Character-level tokenization is inefficient, and a tiny model trained on a small corpus will mostly imitate local patterns rather than reason reliably. Training a capable assistant requires large, high-quality, legally usable data, significant compute, robust evaluation and safety work. Do not describe this prototype as ChatGPT-level or as already trained.
