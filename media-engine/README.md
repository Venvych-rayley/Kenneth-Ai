# KENNETH AI STUDIO — Independent Local Engines

This service executes Python code and open model weights locally. It does not call OpenAI, fal.ai, Hugging Face Inference, or another paid inference API.

## Capabilities
- Local text assistant (Flan-T5 Small baseline).
- Local image generation (Tiny-SD).
- Image OCR using Tesseract and image captioning using BLIP.
- Speech-to-text using faster-whisper (tiny model by default).
- Offline text-to-speech using an operating-system voice through pyttsx3.
- Video analysis: local speech transcription plus sampled-frame OCR/captions.
- Video creation: deterministic pan/zoom MP4 from a still image (not text-to-video diffusion).

## Run
Install a PyTorch build compatible with your hardware, then:
```bash
pip install -r requirements.txt
uvicorn api:app --host 127.0.0.1 --port 7861
```
OCR requires the Tesseract executable and English/French language packs. Offline TTS requires an installed system voice engine (for example eSpeak NG on Linux). These are local system dependencies, not online services.

## API
- GET /health
- POST /api/chat
- POST /api/images/generate
- POST /api/images/analyze (multipart image; OCR + BLIP caption)
- POST /api/audio/transcribe (multipart audio; local Whisper)
- POST /api/audio/speech (form text; local system voice)
- POST /api/videos/analyze (multipart video; speech transcript + sampled frame OCR/captions)
- POST /api/videos/animate (multipart image; local pan/zoom MP4)

Models are downloaded once from public model repositories and cached locally. This is model acquisition, not remote inference. Respect each model's licence.

## Hardware and limits
The text model and Whisper tiny can run on CPU but may be slow. Diffusion image generation and BLIP captioning need substantial RAM/VRAM. A free hosted CPU instance may not have enough capacity. Free GPU sessions are limited and are not an always-on production server.

The browser frontend cannot execute these Python models by itself; it must connect to a computer/server running Python. Do not expose this development API publicly without authentication, request limits, private file handling and rate limiting.
