# KENNETH AI STUDIO — Local Media Engine

This service runs open model weights inside its own Python process. It does not call a paid image, video or chat inference API.

## Engines in this first milestone

- **Text assistant:** `google/flan-t5-small`, loaded on first chat request.
- **Image generation:** `segmind/tiny-sd` through Diffusers, loaded on first image request.
- **Video:** local pan/zoom animation of an uploaded image to MP4. This is a video-processing feature, not yet text-to-video generation.

Model weights are downloaded from their public model repositories on first use and cached locally. That is a one-time model download, not a per-request inference API. Check each model's licence and usage restrictions before commercial deployment.

## Run locally

Use Python 3.11 or 3.12. Install a PyTorch build compatible with your machine (CPU or CUDA) first, then:

```bash
pip install -r requirements.txt
uvicorn api:app --host 127.0.0.1 --port 7861
```

Open `http://127.0.0.1:7861/health` to check the service.

## API routes

- `GET /health`
- `POST /api/chat` with JSON `{ "message": "..." }`
- `POST /api/images/generate` with JSON prompt/style/seed/steps; returns PNG.
- `POST /api/videos/animate` with multipart image and optional seconds; returns MP4.

## Hardware reality

The text model is small enough for CPU inference, although it may be slow. Image generation is much more practical with a compatible GPU and sufficient VRAM. Free hosted CPU instances may be too slow or memory-limited. This service does not create GPU capacity; it uses whatever hardware runs it.

## Security

The API is intended for local development or a private trusted network. Do not expose it publicly without authentication, upload limits, rate limiting and private storage.
