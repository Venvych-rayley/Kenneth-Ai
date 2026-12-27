import tempfile
import unittest
from pathlib import Path
from kenneth_ai.knowledge import KnowledgeBase, split_chunks


class KnowledgeBaseTests(unittest.TestCase):
    def test_chunking(self):
        text = " ".join("mot" + str(i) for i in range(300))
        chunks = split_chunks(text, 180, 30)
        self.assertGreater(len(chunks), 1)
        self.assertTrue(set(chunks[0].split()) & set(chunks[1].split()))

    def test_index_search_and_provenance(self):
        with tempfile.TemporaryDirectory() as folder:
            kb = KnowledgeBase(Path(folder) / "knowledge.sqlite3")
            result = kb.add_document("Guide Transformer", "Un Transformer utilise une attention causale. " * 30,
                                     "guide.md", "Document personnel autorisé")
            self.assertGreater(result["chunks_added"], 0)
            hits = kb.search("attention causale Transformer")
            self.assertTrue(hits)
            self.assertEqual(hits[0]["source_name"], "guide.md")
            self.assertTrue(hits[0]["license"])
            self.assertEqual(len(kb.sources()), 1)


    def test_french_query_synonyms_and_accents(self):
        with tempfile.TemporaryDirectory() as folder:
            kb = KnowledgeBase(Path(folder) / "knowledge.sqlite3")
            kb.add_document(
                "Guide IA",
                "L'intelligence artificielle utilise un moteur de génération de texte. " * 15,
                "ia.md",
                "Document personnel autorisé",
            )
            self.assertTrue(kb.search("IA"))
            self.assertTrue(kb.search("modèle"))
            self.assertTrue(kb.search("moteur"))

    def test_duplicate_hash(self):
        with tempfile.TemporaryDirectory() as folder:
            kb = KnowledgeBase(Path(folder) / "knowledge.sqlite3")
            content = "Même contenu à dédupliquer. " * 12
            self.assertFalse(kb.add_document("A", content, "a.txt", "OK")["duplicate"])
            self.assertTrue(kb.add_document("B", content, "b.txt", "OK")["duplicate"])
            self.assertEqual(len(kb.sources()), 1)

    def test_invalid_and_empty_query(self):
        with tempfile.TemporaryDirectory() as folder:
            kb = KnowledgeBase(Path(folder) / "knowledge.sqlite3")
            with self.assertRaises(ValueError):
                kb.add_document("", "texte", "a.txt", "OK")
            self.assertEqual(kb.search("!!!"), [])


if __name__ == "__main__":
    unittest.main()
