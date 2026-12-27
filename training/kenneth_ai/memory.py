"""SQLite-backed local notes with lightweight synonym-aware retrieval."""
from __future__ import annotations
import re, sqlite3, unicodedata
from pathlib import Path

_WORDS = re.compile(r"[\\wÀ-ÿ]+", re.UNICODE)
_SYNONYM_GROUPS = (
    {"projet", "travail", "application", "logiciel", "plateforme"},
    {"objectif", "but", "ambition", "cible", "plan"},
    {"apprendre", "étudier", "formation", "études", "maîtriser", "compétence"},
    {"mémoire", "souvenir", "rappel", "retenir", "enregistrer"},
    {"image", "photo", "visuel", "illustration", "dessin"},
    {"audio", "voix", "son", "parole", "transcription"},
    {"langage", "langue", "texte", "conversation", "discussion"},
    {"créer", "construire", "développer", "fabriquer", "réaliser"},
    {"préférence", "aimer", "préférer", "goût", "choix"},
)

def normalize(text: str) -> str:
    value = unicodedata.normalize("NFKD", text.casefold())
    return "".join(char for char in value if not unicodedata.combining(char))

def terms(text: str) -> set[str]:
    return {normalize(word) for word in _WORDS.findall(text) if len(word) > 1}

def expand_terms(values: set[str]) -> set[str]:
    expanded = set(values)
    normalized_groups = [{normalize(word) for word in group} for group in _SYNONYM_GROUPS]
    for group in normalized_groups:
        if expanded & group:
            expanded.update(group)
    # Simple French suffix normalization catches common inflections.
    for word in tuple(expanded):
        for suffix in ("ements", "ement", "ations", "ation", "iques", "ique", "ées", "es", "s"):
            if len(word) - len(suffix) >= 4 and word.endswith(suffix):
                expanded.add(word[:-len(suffix)])
                break
    return expanded

class LocalMemory:
    def __init__(self, path: str | Path = "kenneth_memory.sqlite3"):
        self.path = str(path)
        self._init()

    def _connect(self):
        db = sqlite3.connect(self.path, timeout=10)
        db.row_factory = sqlite3.Row
        return db

    def _init(self):
        with self._connect() as db:
            db.execute("CREATE TABLE IF NOT EXISTS memories (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, content TEXT NOT NULL, tags TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)")

    def add(self, title: str, content: str, tags: str = "") -> int:
        title, content = title.strip(), content.strip()
        if not title or not content:
            raise ValueError("title and content are required")
        if len(title) > 180 or len(content) > 12000 or len(tags) > 500:
            raise ValueError("memory exceeds allowed length")
        with self._connect() as db:
            cur = db.execute("INSERT INTO memories(title,content,tags) VALUES(?,?,?)", (title, content, tags.strip()))
            return int(cur.lastrowid)

    def search(self, query: str, limit: int = 5) -> list[dict]:
        query_terms = expand_terms(terms(query))
        if not query_terms:
            return []
        limit = max(1, min(int(limit), 10))
        with self._connect() as db:
            rows = db.execute("SELECT id,title,content,tags,created_at FROM memories ORDER BY id DESC LIMIT 500").fetchall()
        ranked = []
        for row in rows:
            body_terms = terms(f"{row['title']} {row['content']} {row['tags']}")
            overlap = query_terms & body_terms
            if not overlap:
                continue
            # Query-side expansion is intentionally down-weighted to avoid synonym noise.
            exact = terms(query) & body_terms
            score = (len(exact) + 0.35 * (len(overlap) - len(exact))) / ((len(query_terms) * len(body_terms)) ** 0.5)
            ranked.append((score, dict(row)))
        ranked.sort(key=lambda item: (item[0], item[1]["id"]), reverse=True)
        return [{**item, "score": round(score, 4)} for score, item in ranked[:limit]]

    def list_recent(self, limit: int = 20) -> list[dict]:
        with self._connect() as db:
            rows = db.execute("SELECT id,title,content,tags,created_at FROM memories ORDER BY id DESC LIMIT ?", (max(1, min(int(limit), 50)),)).fetchall()
        return [dict(row) for row in rows]
