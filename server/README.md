# KENNETH AI — lightweight inference server

This API runs a compact GGUF model with llama.cpp on the server. Visitors do not download model weights into their browser.

## Model

Default model: `bartowski/SmolLM2-360M-Instruct-GGUF`, file `SmolLM2-360M-Instruct-Q4_0.gguf` (about 230 MB). The Q4_0 quantization reduces RAM use compared with loading full-precision Transformers weights. This is still a small model and its French ability and answer quality are limited.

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

For a Docker deployment, use the included Dockerfile. Mount persistent storage at `/data` to avoid downloading the model again after each restart.

## Configuration

- `KENNETH_MODEL_REPO`: Hugging Face model repository.
- `KENNETH_MODEL_FILE`: exact GGUF filename.
- `KENNETH_MODEL_CACHE`: model cache directory (default `/data/models`).
- `KENNETH_CONTEXT_SIZE`: context window (default `1024`).
- `KENNETH_THREADS`: CPU threads (default `2`).
- `KENNETH_ALLOWED_ORIGINS`: comma-separated browser origins.

## API

- `GET /` — service information.
- `GET /health` — model configuration and load status.
- `POST /generate` — accepts `prompt`, `history`, `max_new_tokens`, `temperature` and `top_k`; returns `response` and `model`.

## Resource and production limits

The quantized model file is approximately 230 MB, but runtime memory is higher. A 512 MB free instance may still run out of memory or be too slow. Test the actual deployment before connecting public traffic. Free hosting may sleep, restart, limit bandwidth or lack persistent disk. Do not assume the model will stay loaded or that the first download will be retained without a persistent disk.

This starter API has no authentication, rate limiting, user accounts or abuse protection. Add these before a public production launch. GitHub Pages hosts only the static interface; it does not execute this Python service.
