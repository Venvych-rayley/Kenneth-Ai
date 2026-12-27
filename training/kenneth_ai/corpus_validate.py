"""Validate corpus provenance, integrity and source-level split isolation."""
import argparse, json
from pathlib import Path

def validate(corpus_dir: Path) -> list[str]:
    errors = []
    manifest_path, chunks_path = corpus_dir / "manifest.json", corpus_dir / "chunks.jsonl"
    if not manifest_path.is_file() or not chunks_path.is_file():
        return ["manifest.json and chunks.jsonl are required"]
    try:
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        return [f"invalid manifest: {exc}"]
    rows = []
    try:
        for line_no, line in enumerate(chunks_path.read_text(encoding="utf-8").splitlines(), 1):
            if not line.strip():
                continue
            try:
                rows.append(json.loads(line))
            except json.JSONDecodeError as exc:
                errors.append(f"line {line_no}: invalid JSON ({exc})")
    except OSError as exc:
        return [f"cannot read chunks: {exc}"]
    source_splits, source_hashes = {}, {}
    for index, row in enumerate(rows, 1):
        for field in ("source", "title", "source_sha256", "split", "license", "text"):
            if not isinstance(row.get(field), str) or not row[field].strip():
                errors.append(f"record {index}: missing/empty {field}")
        if row.get("split") not in {"train", "validation", "test"}:
            errors.append(f"record {index}: invalid split")
        if not isinstance(row.get("chunk_id"), int) or row["chunk_id"] < 0:
            errors.append(f"record {index}: invalid chunk_id")
        source = row.get("source", "")
        if source:
            source_splits.setdefault(source, set()).add(row.get("split", ""))
            old = source_hashes.setdefault(source, row.get("source_sha256", ""))
            if old != row.get("source_sha256", ""):
                errors.append(f"record {index}: inconsistent source hash for {source}")
    for source, splits in source_splits.items():
        if len(splits) != 1:
            errors.append(f"source leakage: {source} occurs in {sorted(splits)}")
    if len(rows) != manifest.get("chunk_count"):
        errors.append("manifest chunk_count does not match JSONL")
    if len(source_splits) != manifest.get("source_count"):
        errors.append("manifest source_count does not match JSONL")
    if not manifest.get("license_declaration", "").strip():
        errors.append("manifest has no licence declaration")
    return errors

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", required=True, type=Path)
    args = parser.parse_args()
    errors = validate(args.data)
    if errors:
        print("CORPUS INVALID")
        for error in errors:
            print(f"- {error}")
        return 1
    print("CORPUS VALID")
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
