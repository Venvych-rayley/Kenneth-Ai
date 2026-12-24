"""HTTP API for the independent KENNETH AI local media engine.

Run from this directory with:
    uvicorn api:app --host 0.0.0.0 --port 7861

For safety, keep this service private or put authentication in front of it
before exposing it to the public internet.
"""
from __future__ import annotations

import os
import tempfile
from pathlib import Path

import imageio.v2 as imageio
import numpy as np
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from PIL import Image

from engine import engine

app = FastAPI(title="KENNETH AI STUDIO Local Engine", version="0.1.0")

origins = [
    item.strip()
    for item in os.getenv(
        "KENNETH_CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",")
    if item.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    history: list[dict] = Field(default_factory=list)


class ImageRequest(BaseModel):
    prompt: str = Field(min_length=1, max_length=2000)
    style: str = "realistic"
    negative_prompt: str = ""
    seed: int = 0
    steps: int = Field(default=4, ge=1, le=8)


@app.get("/health")
def health():
    return engine.health()


@app.post("/api/chat")
def chat(request: ChatRequest):
    try:
        return {"answer": engine.chat(request.message, request.history)}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Local assistant error: {exc}") from exc


@app.post("/api/images/generate")
def generate_image(request: ImageRequest):
    try:
        image = engine.generate_image(
            request.prompt,
            request.style,
            request.negative_prompt,
            request.seed,
            request.steps,
        )
        handle, path = tempfile.mkstemp(suffix=".png")
        os.close(handle)
        image.save(path, format="PNG")
        return FileResponse(path, media_type="image/png", filename="kenneth-ai-image.png")
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Local image engine error: {exc}") from exc


@app.post("/api/videos/animate")
async def animate_image(image: UploadFile = File(...), seconds: int = 4):
    if seconds < 2 or seconds > 8:
        raise HTTPException(status_code=400, detail="La durée doit être comprise entre 2 et 8 secondes.")
    if image.content_type not in {"image/png", "image/jpeg", "image/webp"}:
        raise HTTPException(status_code=415, detail="Format accepté : PNG, JPEG ou WEBP.")
    try:
        raw = await image.read()
        if len(raw) > 12 * 1024 * 1024:
            raise HTTPException(status_code=413, detail="Image trop volumineuse (maximum 12 Mo).")
        from io import BytesIO
        base = Image.open(BytesIO(raw)).convert("RGB").resize((640, 640), Image.Resampling.LANCZOS)
        handle, path = tempfile.mkstemp(suffix=".mp4")
        os.close(handle)
        fps = 20
        writer = imageio.get_writer(path, fps=fps, codec="libx264", quality=7)
        try:
            total = seconds * fps
            for index in range(total):
                zoom = 1.0 + 0.12 * index / max(1, total - 1)
                width = int(640 / zoom)
                height = int(640 / zoom)
                left = (640 - width) // 2
                top = (640 - height) // 2
                frame = base.crop((left, top, left + width, top + height))
                frame = frame.resize((640, 640), Image.Resampling.LANCZOS)
                writer.append_data(np.asarray(frame))
        finally:
            writer.close()
        return FileResponse(path, media_type="video/mp4", filename="kenneth-ai-motion.mp4")
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Local video engine error: {exc}") from exc
