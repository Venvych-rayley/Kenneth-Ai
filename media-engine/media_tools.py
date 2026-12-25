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

