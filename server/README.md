# KENNETH AI — lightweight inference server

This API runs a compact GGUF model with llama.cpp on the server. Visitors do not download model weights into their browser.

## Model

Default model: `bartowski/SmolLM2-135M-Instruct-GGUF`, file `SmolLM2-135M-Instruct-Q4_0.gguf` (about 92 MB). This is a very small model; French ability, reasoning and answer quality are limited.

The model file is fetched from Hugging Face on the server's first generation request and reused from the server cache afterwards. It is not bundled in Git.

## Run

```bash
cd server
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
CMAKE_ARGS="-DGGML_NATIVE=OFF" pip install --no-cache-dir llama-cpp-python
uvicorn main:app --host 0.0.0.0 --port 8000
```

For Docker, use the included Dockerfile. Persistent storage mounted at `/data` avoids downloading the model again after a restart. The free Render plan may not include persistent disks, so a restart can cause a new model download.

## Configuration

- `KENNETH_MODEL_REPO`: Hugging Face model repository.
- `KENNETH_MODEL_FILE`: exact GGUF filename.
- `KENNETH_MODEL_CACHE`: model cache directory (default `/data/models`).
- `KENNETH_CONTEXT_SIZE`: context window (default `768`).
- `KENNETH_THREADS`: CPU threads (default `1`).
- `KENNETH_ALLOWED_ORIGINS`: comma-separated browser origins.

## API

- `GET /` — service information.
- `GET /health` — model configuration and load status.
- `POST /generate` — accepts `prompt`, `history`, `max_new_tokens`, `temperature` and `top_k`; returns `response` and `model`.

## Resource and production limits

The model file is about 92 MB, but runtime memory is higher. A 512 MB free instance may still run out of memory or be slow. The first actual generation request is the real test; the health endpoint does not load the model. Free hosting may sleep, restart and limit resources.

This starter API has no authentication, rate limiting, user accounts or abuse protection. Add these before a public production launch. GitHub Pages hosts only the static interface; it does not execute this Python service.
