# Local text-corpus preparation

This stage prepares local files explicitly authorized by the user. It does not scrape websites, upload documents, train a model, or ingest chat history.

## Supported inputs

Recursive \`.txt\`, \`.md\`, \`.html\` and \`.htm\` files, decoded as UTF-8. HTML extraction omits script, style, noscript and SVG content. Unsupported or unreadable files are skipped and listed in the manifest.

## Prepare a corpus

\`\`\`bash
cd training
python -m kenneth_ai.corpus_ingest \\
  --input /path/to/authorized-documents \\
  --output artifacts/curated-corpus \\
  --license "My own writing; permission granted for model training" \\
  --confirm-rights
python -m kenneth_ai.corpus_validate --data artifacts/curated-corpus
\`\`\`

Outputs:
- \`chunks.jsonl\`: text chunks with source path, title, SHA-256, chunk index, split and licence declaration.
- \`train.txt\`, \`validation.txt\`, \`test.txt\`: plain-text files for the language-model trainer.
- \`manifest.json\`: counts, source hashes, split assignments and skipped-file report.

Chunks default to 1,200 characters with 160 characters of overlap. Splits are deterministic and assigned per source document, so chunks from one document cannot leak across train/validation/test. Small corpora may have empty validation/test splits; add independent documents rather than splitting chunks from one source.

## Rights and privacy

The \`--confirm-rights\` flag and \`--license\` declaration are safeguards, not a legal review. Use only material you wrote, own, or have explicit permission/licensing to use for model training. Do not include private conversations, credentials, personal records or sensitive information. The tool runs locally and writes only to the selected output directory.

## Training is separate

Nothing trains automatically. Review the manifest, inspect the text files, validate the corpus, then decide whether to pass \`train.txt\` to the experimental character-level language model. Corpus preparation alone does not make the model a capable assistant.
