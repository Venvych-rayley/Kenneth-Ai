# KENNETH AI — inference server

This service runs a Hugging Face Transformers text model on the server. The browser sends messages to the API; model weights are downloaded and kept by the server process instead of being downloaded separately by every visitor.

## Endpoints

- `GET /` — service information
- `GET /health` — model ID and whether weights are loaded
- `POST /generate` — generates a reply in the format already supported by the studio frontend

## Run locally

Python 3.10+ is recommended.

```bash
cd server
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000
```

On Windows, activate the environment with `.venv\\Scripts\\activate`.

The first generation downloads the model to the server cache. Later requests reuse the same loaded model. The default is `HuggingFaceTB/SmolLM2-360M-Instruct`; select another compatible model with the `KENNETH_MODEL_ID` environment variable.

## Connect the studio

Set the frontend build variable `VITE_KENNETH_AI_API_URL` to the public base URL of this service, without a trailing slash. The frontend then calls `/generate`. Add the exact GitHub Pages origin to `KENNETH_ALLOWED_ORIGINS` if the frontend is hosted elsewhere.

## Important limits

- GitHub Pages only hosts the static frontend; it cannot run this Python service.
- The server must have enough RAM, CPU/GPU, disk space and bandwidth for the selected model and its users.
- A free CPU server can be slow, sleep when idle, or impose usage limits. Do not promise permanent availability or GPU-level speed on a free tier.
- The default model is a modest starting point, not a ChatGPT-level model. A larger model requires more compute.
- Do not put private access tokens in frontend code or commit them to this repository.
- This starter API has no user accounts, rate limiting, abuse protection, or persistent chat storage yet. Add those before public production use.
