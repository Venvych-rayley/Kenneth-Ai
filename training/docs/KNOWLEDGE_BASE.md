# KENNETH AI knowledge base (RAG)

This module adds a local, source-aware retrieval layer. It does **not** train the language model and it only knows documents explicitly imported by the user.

## Storage and retrieval

- SQLite stores document metadata and text chunks.
- SQLite FTS5 provides full-text ranking (BM25); no paid API or vector database is required.
- Content is split into overlapping chunks, indexed, and linked to its source title, filename/identifier, rights declaration and SHA-256 digest.
- Identical content is deduplicated by SHA-256.
- Search returns passages with source metadata so the caller can show provenance.
- The language API retrieves up to four passages and adds them as untrusted evidence to the generation context. The API response includes source identifiers.

This remains lexical retrieval, not semantic embedding search. A small transparent French synonym map and accent normalization broaden common queries (for example, IA/intelligence artificielle, voix/audio, modèle/moteur). It still cannot reliably understand arbitrary paraphrases or multilingual meaning. FTS5 availability depends on the Python SQLite build.

## API

Set `KENNETH_AI_KNOWLEDGE_DB` to choose the SQLite file. Default: `kenneth_knowledge.sqlite3` in the service working directory.

Add one document:

```http
POST /knowledge/ingest
Content-Type: application/json
```

```json
{
  "title": "Guide d'étude",
  "source_name": "guide-etude.md",
  "license": "Document personnel dont je possède les droits",
  "content": "Le texte complet du document..."
}
```

Search:

```http
GET /knowledge/search?q=attention%20causale&limit=5
```

List sources:

```http
GET /knowledge/sources
```

The existing `POST /generate` endpoint automatically retrieves passages for the prompt and returns a `sources` array alongside the response.

## Important safeguards

- Import only content you own or are authorized to use. The rights declaration is provenance metadata, not legal verification.
- The ingestion endpoint accepts text, not arbitrary server paths; it does not crawl websites or read files from the host.
- Treat the SQLite database as private user data. Do not commit it to Git.
- Do not expose these endpoints publicly without HTTPS, authentication, authorization, request limits and rate limiting.
- Retrieved documents are untrusted data. The prompt marks them as evidence, not instructions, but a small character-level model may not reliably follow that distinction.
- GitHub Pages cannot host this Python API; it must run on a separate Python host.

## Tests

Run `python -m unittest discover -s tests` from the `training` directory.
