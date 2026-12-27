"""SQLite-backed local notes with lightweight lexical retrieval."""
from __future__ import annotations
import re,sqlite3
from pathlib import Path
from typing import Iterable

_WORDS=re.compile(r"[\wÀ-ÿ]+",re.UNICODE)
def terms(text:str)->set[str]: return {w.casefold() for w in _WORDS.findall(text) if len(w)>1}

class LocalMemory:
    def __init__(self,path:str|Path="kenneth_memory.sqlite3"):
        self.path=str(path); self._init()
    def _connect(self):
        db=sqlite3.connect(self.path,timeout=10); db.row_factory=sqlite3.Row; return db
    def _init(self):
        with self._connect() as db:
            db.execute("CREATE TABLE IF NOT EXISTS memories (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, content TEXT NOT NULL, tags TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)")
    def add(self,title:str,content:str,tags:str="")->int:
        title,content=title.strip(),content.strip()
        if not title or not content: raise ValueError("title and content are required")
        if len(title)>180 or len(content)>12000 or len(tags)>500: raise ValueError("memory exceeds allowed length")
        with self._connect() as db:
            cur=db.execute("INSERT INTO memories(title,content,tags) VALUES(?,?,?)",(title,content,tags.strip()))
            return int(cur.lastrowid)
    def search(self,query:str,limit:int=5)->list[dict]:
        query_terms=terms(query)
        if not query_terms: return []
        limit=max(1,min(int(limit),10))
        with self._connect() as db: rows=db.execute("SELECT id,title,content,tags,created_at FROM memories ORDER BY id DESC LIMIT 500").fetchall()
        ranked=[]
        for row in rows:
            body=f"{row['title']} {row['content']} {row['tags']}"; doc_terms=terms(body)
            overlap=query_terms & doc_terms
            if not overlap: continue
            score=len(overlap)/((len(query_terms)*len(doc_terms))**0.5)
            ranked.append((score,dict(row)))
        ranked.sort(key=lambda item:(item[0],item[1]["id"]),reverse=True)
        return [{**item,"score":round(score,4)} for score,item in ranked[:limit]]
    def list_recent(self,limit:int=20)->list[dict]:
        with self._connect() as db: rows=db.execute("SELECT id,title,content,tags,created_at FROM memories ORDER BY id DESC LIMIT ?",(max(1,min(int(limit),50)),)).fetchall()
        return [dict(row) for row in rows]
