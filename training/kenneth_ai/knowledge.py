"""SQLite FTS5 knowledge base with source-aware retrieval."""
from __future__ import annotations
import hashlib
import re
import sqlite3
import unicodedata
from pathlib import Path

_WORD = re.compile(r"[\wÀ-ÿ]+", re.UNICODE)

# Small transparent French vocabulary expansion; this is lexical retrieval,
# not a semantic embedding model.
_SYNONYMS = {
    "ia": ("intelligence", "artificielle"),
    "intelligence": ("ia",),
    "artificielle": ("ia",),
    "modele": ("moteur", "reseau", "systeme"),
    "moteur": ("modele", "systeme"),
    "entrainement": ("apprentissage", "formation"),
    "apprentissage": ("entrainement", "formation"),
    "image": ("photo", "visuel", "illustration"),
    "photo": ("image", "visuel"),
    "voix": ("audio", "parole", "son"),
    "audio": ("voix", "parole", "son"),
    "parole": ("voix", "audio"),
    "texte": ("document", "contenu"),
    "document": ("texte", "fichier"),
    "recherche": ("retrouver", "chercher"),
    "chercher": ("recherche", "retrouver"),
}


def split_chunks(text: str, size: int = 900, overlap: int = 120) -> list[str]:
    text = re.sub(r"\s+", " ", text).strip()
    if size < 100 or overlap < 0 or overlap >= size:
        raise ValueError("Invalid chunk size or overlap")
    chunks, start = [], 0
    while start < len(text):
        end = min(start + size, len(text))
        if end < len(text):
            boundary = text.rfind(" ", start + size // 2, end)
            if boundary > start:
                end = boundary
        chunk = text[start:end].strip()
        if chunk:
            chunks.append(chunk)
        if end >= len(text):
            break
        start = max(start + 1, end - overlap)
    return chunks


def _fts_query(query: str) -> str:
    original = [
        "".join(char for char in unicodedata.normalize("NFKD", word.casefold())
                if not unicodedata.combining(char))
        for word in _WORD.findall(query) if len(word) > 1
    ][:12]
    expanded: list[str] = []
    seen: set[str] = set()
    for word in original:
        for candidate in (word, *_SYNONYMS.get(word, ())):
            if candidate not in seen:
                expanded.append(candidate)
                seen.add(candidate)
    # Keep the expression bounded even when several query terms have aliases.
    terms = ['"' + word.replace('"', '""') + '"' for word in expanded[:24]]
    return " OR ".join(terms)


class KnowledgeBase:
    """Private local index; retrieval does not train model weights."""
    def __init__(self, path: str | Path = "kenneth_knowledge.sqlite3"):
        self.path = str(path)
        self._init()

    def _connect(self):
        db = sqlite3.connect(self.path, timeout=15)
        db.row_factory = sqlite3.Row
        return db

    def _init(self):
        with self._connect() as db:
            db.execute("""CREATE TABLE IF NOT EXISTS knowledge_sources (
                id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL,
                source_name TEXT NOT NULL, license TEXT NOT NULL,
                sha256 TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            )""")
            db.execute("""CREATE TABLE IF NOT EXISTS knowledge_chunks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                source_id INTEGER NOT NULL REFERENCES knowledge_sources(id),
                chunk_index INTEGER NOT NULL, content TEXT NOT NULL,
                UNIQUE(source_id, chunk_index)
            )""")
            try:
                db.execute("CREATE VIRTUAL TABLE IF NOT EXISTS knowledge_fts USING fts5(content, title, source_name, tokenize='unicode61')")
            except sqlite3.OperationalError as exc:
                raise RuntimeError("SQLite FTS5 is required") from exc

    def add_document(self, title: str, content: str, source_name: str, license: str) -> dict:
        title, content, source_name, license = title.strip(), content.strip(), source_name.strip(), license.strip()
        if not title or not content or not source_name or not license:
            raise ValueError("title, content, source_name and license are required")
        if len(title) > 180 or len(source_name) > 300 or len(license) > 300 or len(content) > 200000:
            raise ValueError("Document exceeds allowed length")
        digest = hashlib.sha256(content.encode("utf-8")).hexdigest()
        chunks = split_chunks(content)
        with self._connect() as db:
            old = db.execute("SELECT id FROM knowledge_sources WHERE sha256=?", (digest,)).fetchone()
            if old:
                return {"source_id": int(old["id"]), "chunks_added": 0, "duplicate": True}
            cur = db.execute("INSERT INTO knowledge_sources(title,source_name,license,sha256) VALUES(?,?,?,?)",
                             (title, source_name, license, digest))
            source_id = int(cur.lastrowid)
            for index, chunk in enumerate(chunks):
                cur = db.execute("INSERT INTO knowledge_chunks(source_id,chunk_index,content) VALUES(?,?,?)",
                                 (source_id, index, chunk))
                db.execute("INSERT INTO knowledge_fts(rowid,content,title,source_name) VALUES(?,?,?,?)",
                           (cur.lastrowid, chunk, title, source_name))
            return {"source_id": source_id, "chunks_added": len(chunks), "duplicate": False}

    def search(self, query: str, limit: int = 5) -> list[dict]:
        match = _fts_query(query)
        if not match:
            return []
        limit = max(1, min(int(limit), 10))
        with self._connect() as db:
            rows = db.execute("""
                SELECT c.id AS chunk_id, c.content, c.chunk_index, s.id AS source_id,
                       s.title, s.source_name, s.license, s.sha256, s.created_at,
                       bm25(knowledge_fts, 1.0, 0.2, 0.1) AS rank
                FROM knowledge_fts
                JOIN knowledge_chunks c ON c.id=knowledge_fts.rowid
                JOIN knowledge_sources s ON s.id=c.source_id
                WHERE knowledge_fts MATCH ? ORDER BY rank LIMIT ?
            """, (match, limit)).fetchall()
        return [{**dict(row), "rank": round(float(row["rank"]), 6)} for row in rows]

    def sources(self, limit: int = 50) -> list[dict]:
        with self._connect() as db:
            rows = db.execute("""
                SELECT s.id,s.title,s.source_name,s.license,s.sha256,s.created_at,
                       COUNT(c.id) AS chunk_count
                FROM knowledge_sources s LEFT JOIN knowledge_chunks c ON c.source_id=s.id
                GROUP BY s.id ORDER BY s.id DESC LIMIT ?
            """, (max(1, min(int(limit), 100)),)).fetchall()
        return [dict(row) for row in rows]
