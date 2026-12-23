---
title: KENNETH AI STUDIO — Image Lab
emoji: 🎬
colorFrom: blue
colorTo: purple
sdk: gradio
sdk_version: 5.44.1
python_version: 3.10.13
app_file: app.py
pinned: false
---

# KENNETH AI STUDIO — Image Lab

A small text-to-image demonstration for KENNETH AI STUDIO, designed for Hugging Face Spaces with ZeroGPU.

## Setup

1. Create a new **Gradio** Space on Hugging Face.
2. Select **ZeroGPU** hardware in the Space settings.
3. Upload the files from this folder to the root of that Space.
4. Wait for the first build and model download to finish.
5. Open the Space and try a short prompt.

The demo uses the public `stabilityai/sd-turbo` model. It is intentionally limited to 512×512 images and 1–2 inference steps to keep requests short.

## API

The Gradio endpoint is named `/generate`. Hugging Face exposes the Space API from its **Use via API** section. The endpoint accepts a prompt and a numeric seed and returns an image.

## Important limits

- Free ZeroGPU usage is quota-limited and shared; it is not unlimited hosting.
- Model download and cold starts can take time.
- This Space is a standalone test engine. It is not yet connected to the KENNETH AI STUDIO Cloudflare Worker.
- Do not put Hugging Face tokens in frontend code or commit them to Git.
