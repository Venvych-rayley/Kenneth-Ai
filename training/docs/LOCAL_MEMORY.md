# KENNETH AI local document memory

The Python runtime now includes a lightweight SQLite note store with lexical retrieval. It is intentionally simple and dependency-free: add labelled notes, search by overlapping terms, and retrieve the most relevant snippets. It is not semantic/vector search and it does not learn model weights.

The API exposes `POST /memory` with `{\"title\":\"...\",\"content\":\"...\",\"tags\":\"...\"}` and `GET /memory/search?q=...`. Set `KENNETH_AI_MEMORY_DB` to choose the SQLite file location. The default is `kenneth_memory.sqlite3` in the service working directory.

Treat this database as private user data. Back it up securely, do not commit it to Git, and do not expose write/search endpoints publicly without authentication, authorization, HTTPS and rate limiting. Retrieval can surface sensitive notes, so only store information you intend the assistant to use.

This memory is separate from the browser's chat history and does not fine-tune the Transformer.
