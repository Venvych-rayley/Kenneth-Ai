"""Prepare a local, rights-cleared text corpus. No scraping, upload or training."""
from __future__ import annotations
import argparse, hashlib, html, json, re
from html.parser import HTMLParser
from pathlib import Path

SUPPORTED = {".txt", ".md", ".html", ".htm"}

class VisibleText(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts, self.hidden = [], 0
    def handle_starttag(self, tag, attrs):
        if tag.lower() in {"script", "style", "noscript", "svg"}:
            self.hidden += 1
        elif tag.lower() in {"p", "div", "br", "li", "h1", "h2", "h3", "tr"} and not self.hidden:
            self.parts.append("\n")
    def handle_endtag(self, tag):
        if tag.lower() in {"script", "style", "noscript", "svg"} and self.hidden:
            self.hidden -= 1
        elif tag.lower() in {"p", "div", "li", "h1", "h2", "h3", "tr"} and not self.hidden:
            self.parts.append("\n")
    def handle_data(self, data):
        if not self.hidden:
            self.parts.append(data)

def extract_text(path: Path) -> str:
    raw = path.read_text(encoding="utf-8-sig")
    if path.suffix.lower() in {".html", ".htm"}:
        parser = VisibleText()
        parser.feed(raw)
        raw = " ".join(parser.parts)
    raw = html.unescape(raw).replace("\x00", " ")
    raw = re.sub(r"[ \t\f\v]+", " ", raw)
    raw = re.sub(r" *\n *", "\n", raw)
    return re.sub(r"\n{3,}", "\n\n", raw).strip()

def chunk_text(text: str, size: int = 1200, overlap: int = 160) -> list[str]:
    if size < 1 or overlap < 0 or overlap >= size:
        raise ValueError("chunk size must be positive and overlap in [0, size)")
    text = text.strip()
    chunks, start = [], 0
    while start < len(text):
        end = min(start + size, len(text))
        if end < len(text):
            boundary = text.rfind(" ", start + size // 2, end)
            if boundary > start:
                end = boundary
        piece = text[start:end].strip()
        if piece:
            chunks.append(piece)
        if end >= len(text):
            break
        start = max(start + 1, end - overlap)
    return chunks

def source_split(digest: str) -> str:
    bucket = int(digest[:8], 16) % 100
    return "train" if bucket < 80 else ("validation" if bucket < 90 else "test")

def prepare(input_dir: Path, output_dir: Path, license_name: str,
            chunk_size: int = 1200, overlap: int = 160) -> dict:
    if not license_name.strip():
        raise ValueError("A non-empty rights/licence declaration is required.")
    input_dir, output_dir = input_dir.resolve(), output_dir.resolve()
    if not input_dir.is_dir():
        raise ValueError(f"Input directory does not exist: {input_dir}")
    sources, seen, skipped = [], set(), []
    for path in sorted(input_dir.rglob("*")):
        if not path.is_file() or path.suffix.lower() not in SUPPORTED:
            continue
        if output_dir == path or output_dir in path.parents:
            continue
        relative = path.relative_to(input_dir).as_posix()
        try:
            content = extract_text(path)
        except (UnicodeDecodeError, OSError) as exc:
            skipped.append({"path": relative, "reason": str(exc)})
            continue
        if not content:
            skipped.append({"path": relative, "reason": "empty after extraction"})
            continue
        digest = hashlib.sha256(content.encode("utf-8")).hexdigest()
        if digest in seen:
            skipped.append({"path": relative, "reason": "duplicate content"})
            continue
        seen.add(digest)
        pieces = chunk_text(content, chunk_size, overlap)
        if pieces:
            sources.append({"path": relative, "title": path.stem, "sha256": digest,
                            "split": source_split(digest), "chunks": pieces})
    output_dir.mkdir(parents=True, exist_ok=True)
    rows, split_text = [], {"train": [], "validation": [], "test": []}
    for source in sources:
        for index, piece in enumerate(source["chunks"]):
            rows.append({"source": source["path"], "title": source["title"],
                         "source_sha256": source["sha256"], "chunk_id": index,
                         "split": source["split"], "license": license_name.strip(), "text": piece})
            split_text[source["split"]].append(piece)
    with (output_dir / "chunks.jsonl").open("w", encoding="utf-8") as handle:
        for row in rows:
            handle.write(json.dumps(row, ensure_ascii=False) + "\n")
    for split, pieces in split_text.items():
        (output_dir / f"{split}.txt").write_text("\n\n".join(pieces), encoding="utf-8")
    manifest = {
        "format_version": 1, "input_directory": str(input_dir),
        "license_declaration": license_name.strip(), "chunk_size": chunk_size,
        "overlap": overlap, "source_count": len(sources), "chunk_count": len(rows),
        "split_source_counts": {s: sum(x["split"] == s for x in sources) for s in split_text},
        "split_chunk_counts": {s: len(v) for s, v in split_text.items()},
        "sources": [{k: x[k] for k in ("path", "title", "sha256", "split")} |
                    {"chunk_count": len(x["chunks"])} for x in sources],
        "skipped": skipped,
        "note": "Splits are assigned per source to prevent source leakage; small corpora may have empty evaluation splits."
    }
    (output_dir / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return manifest

def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--license", required=True, help="Accurate rights/licence declaration for all input files")
    parser.add_argument("--confirm-rights", action="store_true", help="Confirm you own or have permission to use the files")
    parser.add_argument("--chunk-size", type=int, default=1200)
    parser.add_argument("--overlap", type=int, default=160)
    args = parser.parse_args(argv)
    if not args.confirm_rights:
        parser.error("Refusing to process files without --confirm-rights.")
    try:
        result = prepare(args.input, args.output, args.license, args.chunk_size, args.overlap)
    except (ValueError, OSError) as exc:
        parser.error(str(exc))
    print(json.dumps({k: result[k] for k in ("source_count", "chunk_count", "split_source_counts", "split_chunk_counts")}, indent=2))
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
