"""Local model runtime for KENNETH AI STUDIO.

Model weights are downloaded from public model repositories on first use,
then inference runs in this Python process. No paid inference API is called.
"""
from __future__ import annotations

import os
from pathlib import Path
from typing import Optional

import torch
from PIL import Image
from transformers import AutoModelForSeq2SeqLM, AutoTokenizer
from diffusers import DiffusionPipeline

TEXT_MODEL_ID = os.getenv("KENNETH_TEXT_MODEL", "google/flan-t5-small")
IMAGE_MODEL_ID = os.getenv("KENNETH_IMAGE_MODEL", "segmind/tiny-sd")
CACHE_DIR = os.getenv("KENNETH_MODEL_CACHE", str(Path.home() / ".cache" / "kenneth-ai"))

STYLE_SUFFIXES = {
    "realistic": "photorealistic, natural lighting, detailed textures, professional photography",
    "anime": "high quality anime illustration, expressive character, detailed background",
    "fantasy": "epic fantasy artwork, magical atmosphere, intricate details",
    "cinematic": "cinematic composition, dramatic lighting, film color grading, depth of field",
    "cartoon": "polished 3D cartoon illustration, playful colors, expressive character design",
    "artistic": "fine art composition, expressive brushwork, carefully balanced colors",
}


class LocalAIEngine:
    """Lazy-load open models so the API can start without downloading weights."""

    def __init__(self) -> None:
        self.device = "cuda" if torch.cuda.is_available() else "cpu"
        self.text_tokenizer = None
        self.text_model = None
        self.image_pipeline = None

    def health(self) -> dict:
        return {
            "status": "ok",
            "device": self.device,
            "text_model": TEXT_MODEL_ID,
            "image_model": IMAGE_MODEL_ID,
            "text_loaded": self.text_model is not None,
            "image_loaded": self.image_pipeline is not None,
            "paid_inference_api": False,
        }

    def _load_text_model(self) -> None:
        if self.text_model is not None:
            return
        self.text_tokenizer = AutoTokenizer.from_pretrained(
            TEXT_MODEL_ID, cache_dir=CACHE_DIR
        )
        self.text_model = AutoModelForSeq2SeqLM.from_pretrained(
            TEXT_MODEL_ID, cache_dir=CACHE_DIR
        ).to(self.device)
        self.text_model.eval()

    def chat(self, message: str, history: Optional[list] = None) -> str:
        message = (message or "").strip()
        if not message:
            raise ValueError("Le message est vide.")
        self._load_text_model()
        recent = []
        for item in (history or [])[-4:]:
            if isinstance(item, dict):
                role = str(item.get("role", ""))
                content = str(item.get("content", "")).strip()
                if content and role in {"user", "assistant"}:
                    recent.append(f"{role}: {content}")
        context = "\n".join(recent)
        prompt = (
            "You are Kenneth AI, a helpful assistant. Answer clearly and accurately. "
            "If you do not know, say so.\n"
            f"{context}\nuser: {message}\nassistant:"
        )
        tokens = self.text_tokenizer(
            prompt, return_tensors="pt", truncation=True, max_length=512
        ).to(self.device)
        with torch.inference_mode():
            output = self.text_model.generate(
                **tokens, max_new_tokens=180, num_beams=2
            )
        return self.text_tokenizer.decode(
            output[0], skip_special_tokens=True
        ).strip()

    def _load_image_model(self) -> None:
        if self.image_pipeline is not None:
            return
        dtype = torch.float16 if self.device == "cuda" else torch.float32
        self.image_pipeline = DiffusionPipeline.from_pretrained(
            IMAGE_MODEL_ID,
            torch_dtype=dtype,
            cache_dir=CACHE_DIR,
            use_safetensors=True,
        )

    def generate_image(
        self,
        prompt: str,
        style: str = "realistic",
        negative_prompt: str = "",
        seed: int = 0,
        steps: int = 4,
    ) -> Image.Image:
        prompt = (prompt or "").strip()
        if not prompt:
            raise ValueError("La description de l'image est vide.")
        self._load_image_model()
        suffix = STYLE_SUFFIXES.get(style.lower(), STYLE_SUFFIXES["realistic"])
        final_prompt = f"{prompt}, {suffix}"
        generator = None
        if int(seed) > 0:
            generator = torch.Generator(device=self.device).manual_seed(int(seed))
        self.image_pipeline = self.image_pipeline.to(self.device)
        try:
            result = self.image_pipeline(
                prompt=final_prompt,
                negative_prompt=negative_prompt or None,
                width=512,
                height=512,
                num_inference_steps=max(1, min(int(steps), 8)),
                generator=generator,
            )
            return result.images[0]
        finally:
            if self.device == "cuda":
                self.image_pipeline = self.image_pipeline.to("cpu")
                torch.cuda.empty_cache()


engine = LocalAIEngine()
