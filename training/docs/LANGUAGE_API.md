# Local KENNETH AI language API

This optional HTTP service exposes the trained character Transformer. It does not provide model weights or hosting by itself.

## Install and start

    cd training
    pip install -e ".[language-api]"
    export KENNETH_AI_CHECKPOINT=artifacts/language-model/best.pt
    export KENNETH_AI_CORS_ORIGINS=http://localhost:5173
    uvicorn kenneth_ai.api:app --host 127.0.0.1 --port 8000

Check `GET /health`, then send `POST /generate` with JSON such as `{"prompt":"Bonjour","max_new_tokens":100,"temperature":0.8,"top_k":30}`.

## Connect the web interface

Set `VITE_KENNETH_AI_API_URL=http://127.0.0.1:8000` in the Vite environment before building. The interface sends requests to `/generate`. If the variable is absent or the API is unreachable, the existing local rule-based helper remains as a fallback. Do not publish a public API without HTTPS, authentication, rate limits and resource quotas.

## Limits

The endpoint only loads a local checkpoint. The current character-level prototype needs an actual licensed text corpus and training; its output quality may be very poor. The browser-hosted GitHub Pages site cannot run this Python service by itself. The service must run on a separate machine or compatible host.
