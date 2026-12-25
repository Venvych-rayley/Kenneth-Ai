"""Offline OCR, speech recognition, speech synthesis and video analysis."""
from __future__ import annotations
import os, shutil, subprocess, tempfile
from pathlib import Path
from typing import Any
import imageio.v2 as imageio
import imageio_ffmpeg
import numpy as np
from PIL import Image

CACHE_DIR = Path(os.getenv("KENNETH_MODEL_CACHE", str(Path.home()/".cache"/"kenneth-ai")))
WHISPER_MODEL = os.getenv("KENNETH_WHISPER_MODEL", "tiny")
CAPTION_MODEL = os.getenv("KENNETH_CAPTION_MODEL", "Salesforce/blip-image-captioning-base")

class OfflineMediaTools:
    def __init__(self):
        self._whisper = self._caption_processor = self._caption_model = None

    def health(self) -> dict[str, Any]:
        return {"ocr_available": shutil.which("tesseract") is not None,
                "speech_to_text_loaded": self._whisper is not None,
                "image_caption_loaded": self._caption_model is not None,
                "offline_tts_available": self._tts_available(),
                "video_ffmpeg_available": True, "whisper_model": WHISPER_MODEL}

    @staticmethod
    def _tts_available():
        try:
            import pyttsx3
            return True
        except ImportError:
            return False

    def read_image(self, image: Image.Image, language="eng+fra") -> dict[str, str]:
        text, caption = "", ""
        try:
            import pytesseract
            text = pytesseract.image_to_string(image, lang=language).strip()
            ocr_status = "ok"
        except Exception as exc:
            ocr_status = f"unavailable: {exc}"
        try:
            from transformers import BlipForConditionalGeneration, BlipProcessor
            if self._caption_model is None:
                self._caption_processor = BlipProcessor.from_pretrained(CAPTION_MODEL, cache_dir=str(CACHE_DIR))
                self._caption_model = BlipForConditionalGeneration.from_pretrained(CAPTION_MODEL, cache_dir=str(CACHE_DIR))
                self._caption_model.eval()
            import torch
            inputs = self._caption_processor(images=image.convert("RGB"), return_tensors="pt")
            with torch.inference_mode():
                output = self._caption_model.generate(**inputs, max_new_tokens=60)
            caption = self._caption_processor.decode(output[0], skip_special_tokens=True).strip()
            caption_status = "ok"
        except Exception as exc:
            caption_status = f"unavailable: {exc}"
        return {"text": text, "caption": caption, "ocr_status": ocr_status, "caption_status": caption_status}

    def _load_whisper(self):
        if self._whisper is None:
            from faster_whisper import WhisperModel
            device = os.getenv("KENNETH_WHISPER_DEVICE", "cpu")
            self._whisper = WhisperModel(WHISPER_MODEL, device=device,
                compute_type="float16" if device == "cuda" else "int8",
                download_root=str(CACHE_DIR/"whisper"))

    def transcribe_audio(self, path: str, language: str | None = None) -> dict[str, Any]:
        self._load_whisper()
        segments, info = self._whisper.transcribe(path, language=language or None, vad_filter=True, beam_size=3)
        rows = [{"start": round(s.start,2), "end": round(s.end,2), "text": s.text.strip()} for s in segments]
        return {"text": " ".join(x["text"] for x in rows).strip(), "language": info.language,
                "language_probability": round(float(info.language_probability),3), "segments": rows}

    @staticmethod
    def synthesize_speech(text: str, output_path: str, voice: str | None = None, rate: int = 170):
        import pyttsx3
        tts = pyttsx3.init()
        tts.setProperty("rate", max(100,min(int(rate),240)))
        if voice:
            for item in tts.getProperty("voices"):
                if voice.lower() in (item.id+" "+item.name).lower():
                    tts.setProperty("voice",item.id); break
        tts.save_to_file(text,output_path); tts.runAndWait(); tts.stop()
        if not Path(output_path).exists() or Path(output_path).stat().st_size == 0:
            raise RuntimeError("Aucune voix hors ligne installée sur ce système.")
        return output_path

    def analyze_video(self, path: str, language: str | None = None, max_frames: int = 8):
        ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
        handle, audio_path = tempfile.mkstemp(suffix=".wav"); os.close(handle)
        try:
            result = subprocess.run([ffmpeg,"-y","-i",path,"-vn","-ac","1","-ar","16000","-c:a","pcm_s16le",audio_path],
                                    capture_output=True,text=True)
            transcript = {"text":"","segments":[],"language":None}
            if result.returncode == 0 and Path(audio_path).stat().st_size > 44:
                transcript = self.transcribe_audio(audio_path,language)
        finally:
            Path(audio_path).unlink(missing_ok=True)
        reader = imageio.get_reader(path)
        meta = reader.get_meta_data(); fps = float(meta.get("fps") or 1)
        try: count = reader.count_frames()
        except Exception: count = max_frames
        indices = np.linspace(0,max(0,count-1),min(max_frames,max(1,count)),dtype=int)
        frames=[]
        for index in indices:
            try:
                result = self.read_image(Image.fromarray(reader.get_data(int(index))).convert("RGB"))
                frames.append({"time":round(float(index)/max(fps,.001),2),"caption":result["caption"],"text":result["text"]})
            except Exception: continue
        reader.close()
        return {"transcription":transcript,"frames":frames,"duration_seconds":round(count/max(fps,.001),2)}



    @staticmethod
    def generate_text_video(prompt: str, output_path: str, seconds: int = 6, width: int = 720, height: int = 1280):
        """Create an original animated motion-graphics clip using code only (no model/API)."""
        import math, textwrap
        from PIL import ImageDraw, ImageFont, ImageFilter
        clean = " ".join(prompt.strip().split())
        if not clean:
            raise ValueError("Le prompt vidéo ne peut pas être vide.")
        seconds = max(3, min(int(seconds), 12))
        fps = 20
        try:
            title_font = ImageFont.truetype("DejaVuSans-Bold.ttf", 52)
            body_font = ImageFont.truetype("DejaVuSans.ttf", 27)
        except OSError:
            title_font, body_font = ImageFont.load_default(), ImageFont.load_default()
        words = clean.split()
        title = " ".join(words[:7])
        subtitle = " ".join(words[7:]) or "Une création originale de KENNETH AI STUDIO"
        def wrap(text, limit):
            lines, line = [], ""
            for word in text.split():
                candidate = (line + " " + word).strip()
                if len(candidate) > limit and line:
                    lines.append(line); line = word
                else: line = candidate
            if line: lines.append(line)
            return lines[:5]
        title_lines, body_lines = wrap(title, 19), wrap(subtitle, 34)
        writer = imageio.get_writer(output_path, fps=fps, codec="libx264", quality=7, macro_block_size=16)
        total = seconds * fps
        try:
            for frame_index in range(total):
                t = frame_index / max(1, total - 1)
                pulse = 0.5 + 0.5 * math.sin(t * math.pi * 2)
                canvas = Image.new("RGB", (width, height))
                pixels = canvas.load()
                for y in range(height):
                    for x in range(width):
                        glow = max(0, 1 - math.sqrt(((x-width*.72)/(width*.9))**2 + ((y-height*.22)/(height*.65))**2))
                        pixels[x,y] = (int(8+15*glow+8*t), int(13+25*glow), int(31+55*glow))
                draw = ImageDraw.Draw(canvas, "RGBA")
                # Moving geometric accents, generated mathematically.
                for n in range(14):
                    x = int((n*83 + t*width*.42) % (width+100)) - 50
                    y = int((n*137 + math.sin(t*math.tau+n)*38) % height)
                    radius = 3 + (n % 4) * 2
                    draw.ellipse((x-radius,y-radius,x+radius,y+radius), fill=(112,145,255,100))
                # Decorative orbital rings and a moving light bar.
                cx, cy = width//2, int(height*.34)
                radius = int(130 + 16*pulse)
                draw.ellipse((cx-radius,cy-radius,cx+radius,cy+radius), outline=(119,148,255,75), width=2)
                draw.ellipse((cx-radius//2,cy-radius//2,cx+radius//2,cy+radius//2), outline=(111,215,208,80), width=2)
                bar_y = int(height*(.53 + .025*math.sin(t*math.tau)))
                draw.rounded_rectangle((int(width*.12),bar_y,int(width*.88),bar_y+5), radius=3, fill=(111,215,208,210))
                y = int(height*.60)
                for line in title_lines:
                    box = draw.textbbox((0,0),line,font=title_font)
                    draw.text(((width-(box[2]-box[0]))/2,y),line,font=title_font,fill=(245,248,255,255),stroke_width=1,stroke_fill=(20,30,55,180))
                    y += 64
                y += 22
                for line in body_lines:
                    box = draw.textbbox((0,0),line,font=body_font)
                    draw.text(((width-(box[2]-box[0]))/2,y),line,font=body_font,fill=(174,193,222,255))
                    y += 39
                footer = "KENNETH AI STUDIO  •  CODE-GENERATED VIDEO"
                box = draw.textbbox((0,0),footer,font=body_font)
                draw.text(((width-(box[2]-box[0]))/2,height-88),footer,font=body_font,fill=(120,151,194,220))
                writer.append_data(np.asarray(canvas))
        finally:
            writer.close()
        return output_path
