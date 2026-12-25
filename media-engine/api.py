"""Private HTTP API for KENNETH AI's self-hosted engines."""
from __future__ import annotations
import os, tempfile
from pathlib import Path
import imageio.v2 as imageio
import numpy as np
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from PIL import Image
from engine import engine
from media_tools import OfflineMediaTools

app = FastAPI(title="KENNETH AI STUDIO Local Engine", version="0.2.0")
media = OfflineMediaTools()
origins=[x.strip() for x in os.getenv("KENNETH_CORS_ORIGINS","http://localhost:5173,http://127.0.0.1:5173").split(",") if x.strip()]
app.add_middleware(CORSMiddleware,allow_origins=origins,allow_credentials=False,allow_methods=["GET","POST"],allow_headers=["Content-Type"])

class ChatRequest(BaseModel):
    message: str = Field(min_length=1,max_length=4000)
    history: list[dict] = Field(default_factory=list)
class VideoRequest(BaseModel):
    prompt: str = Field(min_length=1,max_length=1200)
    seconds: int = Field(default=6,ge=3,le=12)

class ImageRequest(BaseModel):
    prompt: str = Field(min_length=1,max_length=2000)
    style: str = "realistic"
    negative_prompt: str = ""
    seed: int = 0
    steps: int = Field(default=4,ge=1,le=8)

@app.get("/health")
def health():
    return {**engine.health(),"media_engines":media.health()}

@app.post("/api/chat")
def chat(request: ChatRequest):
    try: return {"answer":engine.chat(request.message,request.history)}
    except Exception as exc: raise HTTPException(500,detail=f"Local assistant error: {exc}") from exc

@app.post("/api/images/generate")
def generate_image(request: ImageRequest):
    try:
        image=engine.generate_image(request.prompt,request.style,request.negative_prompt,request.seed,request.steps)
        handle,path=tempfile.mkstemp(suffix=".png"); os.close(handle); image.save(path,format="PNG")
        return FileResponse(path,media_type="image/png",filename="kenneth-ai-image.png")
    except Exception as exc: raise HTTPException(500,detail=f"Local image engine error: {exc}") from exc

async def save_upload(upload: UploadFile, allowed: set[str], max_bytes=30*1024*1024):
    if upload.content_type not in allowed: raise HTTPException(415,detail="Format de fichier non pris en charge.")
    raw=await upload.read()
    if not raw or len(raw)>max_bytes: raise HTTPException(413,detail="Fichier vide ou trop volumineux (maximum 30 Mo).")
    suffix=Path(upload.filename or "upload.bin").suffix[:10] or ".bin"
    handle,path=tempfile.mkstemp(suffix=suffix); os.close(handle); Path(path).write_bytes(raw)
    return path

@app.post("/api/images/analyze")
async def analyze_image(image: UploadFile=File(...),language: str=Form("eng+fra")):
    path=await save_upload(image,{"image/png","image/jpeg","image/webp"})
    try:
        with Image.open(path) as source: return media.read_image(source.convert("RGB"),language)
    except Exception as exc: raise HTTPException(500,detail=f"Image analysis error: {exc}") from exc
    finally: Path(path).unlink(missing_ok=True)

@app.post("/api/audio/transcribe")
async def transcribe_audio(audio: UploadFile=File(...),language: str=Form("")):
    path=await save_upload(audio,{"audio/mpeg","audio/mp3","audio/wav","audio/x-wav","audio/mp4","audio/m4a","audio/ogg","audio/webm","audio/flac"})
    try: return media.transcribe_audio(path,language.strip() or None)
    except Exception as exc: raise HTTPException(500,detail=f"Audio transcription error: {exc}") from exc
    finally: Path(path).unlink(missing_ok=True)

@app.post("/api/audio/speech")
def synthesize_speech(text: str=Form(...),rate: int=Form(170),voice: str=Form("")):
    if not text.strip() or len(text)>5000: raise HTTPException(400,detail="Le texte doit contenir entre 1 et 5000 caractères.")
    handle,path=tempfile.mkstemp(suffix=".wav"); os.close(handle)
    try:
        media.synthesize_speech(text.strip(),path,voice.strip() or None,rate)
        return FileResponse(path,media_type="audio/wav",filename="kenneth-ai-voice.wav")
    except Exception as exc: raise HTTPException(500,detail=f"Offline speech synthesis error: {exc}") from exc


@app.post("/api/videos/generate")
def generate_text_video(request: VideoRequest):
    handle, output = tempfile.mkstemp(suffix=".mp4"); os.close(handle)
    try:
        media.generate_text_video(request.prompt, output, request.seconds)
        return FileResponse(output,media_type="video/mp4",filename="kenneth-ai-generated-video.mp4")
    except Exception as exc:
        Path(output).unlink(missing_ok=True)
        raise HTTPException(500,detail=f"Code-generated video error: {exc}") from exc

@app.post("/api/videos/analyze")
async def analyze_video(video: UploadFile=File(...),language: str=Form("")):
    path=await save_upload(video,{"video/mp4","video/webm","video/quicktime","video/x-matroska"})
    try: return media.analyze_video(path,language.strip() or None)
    except Exception as exc: raise HTTPException(500,detail=f"Video analysis error: {exc}") from exc
    finally: Path(path).unlink(missing_ok=True)

@app.post("/api/videos/animate")
async def animate_image(image: UploadFile=File(...),seconds: int=4):
    if seconds<2 or seconds>8: raise HTTPException(400,detail="La durée doit être comprise entre 2 et 8 secondes.")
    path=await save_upload(image,{"image/png","image/jpeg","image/webp"},12*1024*1024)
    try:
        with Image.open(path) as source: base=source.convert("RGB").resize((640,640),Image.Resampling.LANCZOS)
        handle,output=tempfile.mkstemp(suffix=".mp4"); os.close(handle)
        writer=imageio.get_writer(output,fps=20,codec="libx264",quality=7)
        try:
            total=seconds*20
            for index in range(total):
                zoom=1+.12*index/max(1,total-1); width,height=int(640/zoom),int(640/zoom)
                left,top=(640-width)//2,(640-height)//2
                frame=base.crop((left,top,left+width,top+height)).resize((640,640),Image.Resampling.LANCZOS)
                writer.append_data(np.asarray(frame))
        finally: writer.close()
        return FileResponse(output,media_type="video/mp4",filename="kenneth-ai-motion.mp4")
    except Exception as exc: raise HTTPException(500,detail=f"Local video engine error: {exc}") from exc
    finally: Path(path).unlink(missing_ok=True)
