"""KENNETH AI server-side text generation API.

The model is downloaded once by the server process, not by each browser.
Set KENNETH_MODEL_ID to select another compatible Hugging Face Transformers model.
"""
from __future__ import annotations

import os
import threading
from typing import Any

import torch
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from transformers import AutoModelForCausalLM, AutoTokenizer

APP_NAME = "KENNETH AI Inference Server"
MODEL_ID = os.getenv("KENNETH_MODEL_ID", "HuggingFaceTB/SmolLM2-360M-Instruct")
MAX_INPUT_MESSAGES = 24
MAX_INPUT_CHARS = 12_000
_model = None
_tokenizer = None
_model_lock = threading.Lock()
_generation_lock = threading.Lock()

app = FastAPI(title=APP_NAME, version="0.1.0")

allowed_origins = [
    origin.strip()
    for origin in os.getenv(
        "KENNETH_ALLOWED_ORIGINS",
        "https://venvych-rayley.github.io",
    ).split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)


class GenerateRequest(BaseModel):
    prompt: str = Field(default="", max_length=MAX_INPUT_CHARS)
    history: list[Any] = Field(default_factory=list, max_length=MAX_INPUT_MESSAGES)
    max_new_tokens: int = Field(default=220, ge=1, le=512)
    temperature: float = Field(default=0.7, ge=0.0, le=2.0)
    top_k: int = Field(default=40, ge=1, le=100)


def load_model() -> tuple[Any, Any]:
    global _model, _tokenizer
    if _model is not None and _tokenizer is not None:
        return _tokenizer, _model

    with _model_lock:
        if _model is not None and _tokenizer is not None:
            return _tokenizer, _model
        try:
            tokenizer = AutoTokenizer.from_pretrained(MODEL_ID)
            model = AutoModelForCausalLM.from_pretrained(
                MODEL_ID,
                torch_dtype=torch.float32,
                low_cpu_mem_usage=True,
            )
            model.to("cpu")
            model.eval()
            _tokenizer, _model = tokenizer, model
            return tokenizer, model
        except Exception as exc:
            raise RuntimeError(
                f"Impossible de charger le modèle {MODEL_ID}: {exc}"
            ) from exc


def normalize_history(history: list[Any], prompt: str) -> list[dict[str, str]]:
    messages: list[dict[str, str]] = []
    for item in history[-MAX_INPUT_MESSAGES:]:
        if isinstance(item, dict):
            role = str(item.get("role", "user")).lower()
            content = item.get("content", "")
            if role not in {"system", "user", "assistant"}:
                role = "user"
            if isinstance(content, str) and content.strip():
                messages.append({"role": role, "content": content[:MAX_INPUT_CHARS]})
        elif isinstance(item, str) and item.strip():
            messages.append({"role": "user", "content": item[:MAX_INPUT_CHARS]})
    if prompt.strip():
        if not messages or messages[-1]["content"] != prompt.strip():
            messages.append({"role": "user", "content": prompt.strip()})
    if not messages:
        raise ValueError("Le message est vide.")
    return messages


@app.get("/")
def root() -> dict[str, str]:
    return {"service": APP_NAME, "health": "/health", "generate": "/generate"}


@app.get("/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "model_id": MODEL_ID,
        "model_loaded": _model is not None,
        "device": "cpu",
    }


@app.post("/generate")
def generate(request: GenerateRequest) -> dict[str, str]:
    try:
        messages = normalize_history(request.history, request.prompt)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    try:
        tokenizer, model = load_model()
        if getattr(tokenizer, "chat_template", None):
            prompt_text = tokenizer.apply_chat_template(
                messages,
                tokenize=False,
                add_generation_prompt=True,
            )
        else:
            prompt_text = "\n".join(
                f"{item['role'].upper()}: {item['content']}" for item in messages
            ) + "\nASSISTANT:"

        inputs = tokenizer(
            prompt_text,
            return_tensors="pt",
            truncation=True,
            max_length=2048,
        )
        with _generation_lock, torch.inference_mode():
            output = model.generate(
                **inputs,
                max_new_tokens=request.max_new_tokens,
                do_sample=request.temperature > 0,
                temperature=max(request.temperature, 0.01),
                top_k=request.top_k,
                pad_token_id=tokenizer.eos_token_id,
                eos_token_id=tokenizer.eos_token_id,
            )
        new_tokens = output[0][inputs["input_ids"].shape[-1]:]
        answer = tokenizer.decode(new_tokens, skip_special_tokens=True).strip()
        if not answer:
            raise RuntimeError("Le modèle a renvoyé une réponse vide.")
        return {"response": answer, "model": MODEL_ID}
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
