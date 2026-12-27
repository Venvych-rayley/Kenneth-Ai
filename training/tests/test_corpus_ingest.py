import json, tempfile, unittest
from pathlib import Path
from kenneth_ai.corpus_ingest import chunk_text, extract_text, prepare
from kenneth_ai.corpus_validate import validate

class CorpusIngestTests(unittest.TestCase):
    def test_chunk_overlap(self):
        source = " ".join(f"word{i}" for i in range(80))
        chunks = chunk_text(source, 100, 20)
        self.assertGreater(len(chunks), 1)
        self.assertTrue(any(set(chunks[i].split()) & set(chunks[i+1].split()) for i in range(len(chunks)-1)))

    def test_html_removes_executable_and_style_content(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "doc.html"
            path.write_text("<style>hidden css</style><p>Hello <b>world</b></p><script>secret()</script>", encoding="utf-8")
            result = extract_text(path)
            self.assertIn("Hello", result)
            self.assertIn("world", result)
            self.assertNotIn("hidden", result)
            self.assertNotIn("secret", result)

    def test_prepare_validate_and_source_split(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp); source = root / "in"; output = root / "out"
            source.mkdir()
            (source / "a.txt").write_text(" ".join(f"subject{i}" for i in range(300)), encoding="utf-8")
            (source / "b.md").write_text("A different short document.", encoding="utf-8")
            result = prepare(source, output, "User-owned or licensed", 100, 15)
            self.assertEqual(result["source_count"], 2)
            self.assertEqual(validate(output), [])
            rows = [json.loads(x) for x in (output / "chunks.jsonl").read_text(encoding="utf-8").splitlines()]
            splits = {}
            for row in rows:
                splits.setdefault(row["source"], set()).add(row["split"])
            self.assertTrue(all(len(v) == 1 for v in splits.values()))

    def test_requires_license(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            with self.assertRaises(ValueError):
                prepare(root, root / "out", " ")

    def test_validator_detects_source_leakage(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "manifest.json").write_text(json.dumps({"chunk_count":2,"source_count":1,"license_declaration":"ok"}), encoding="utf-8")
            rows = [{"source":"a.txt","title":"a","source_sha256":"abc","split":s,"license":"ok","text":"hello","chunk_id":i} for i,s in enumerate(("train","test"))]
            (root / "chunks.jsonl").write_text("\n".join(json.dumps(x) for x in rows), encoding="utf-8")
            self.assertTrue(any("source leakage" in x for x in validate(root)))

if __name__ == "__main__":
    unittest.main()
