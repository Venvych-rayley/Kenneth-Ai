"""Optional FastAPI service for a locally trained KENNETH AI language model."""
from __future__ import annotations
import os
from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
import torch
from .language_model import KennethLanguageModel
from .tokenizer import CharacterTokenizer

app=FastAPI(title="KENNETH AI Language API",version="0.1.0")
origins=[item.strip() for item in os.getenv("KENNETH_AI_CORS_ORIGINS","http://localhost:5173,http://127.0.0.1:5173").split(",") if item.strip()]
app.add_middleware(CORSMiddleware,allow_origins=origins,allow_credentials=False,allow_methods=["GET","POST"],allow_headers=["Content-Type"])
model=None
tokenizer=None
device=torch.device("cuda" if torch.cuda.is_available() else "cpu")

class GenerateRequest(BaseModel):
    prompt: str=Field(min_length=1,max_length=1200)
    max_new_tokens: int=Field(default=160,ge=1,le=400)
    temperature: float=Field(default=0.8,gt=0.05,le=2.0)
    top_k: int=Field(default=30,ge=1,le=100)

@app.on_event("startup")
def load_model():
    global model,tokenizer
    checkpoint_path=os.getenv("KENNETH_AI_CHECKPOINT","")
    if not checkpoint_path: return
    path=Path(checkpoint_path)
    if not path.is_file(): raise RuntimeError(f"Checkpoint not found: {path}")
    checkpoint=torch.load(path,map_location=device,weights_only=False)
    tokenizer=CharacterTokenizer(checkpoint["vocab"])
    model=KennethLanguageModel(tokenizer.vocab_size,**checkpoint["config"]).to(device)
    model.load_state_dict(checkpoint["model"]); model.eval()

@app.get("/health")
def health():
    return {"status":"ok","model_loaded":model is not None,"device":str(device)}

@app.post("/generate")
def generate(request:GenerateRequest):
    if model is None or tokenizer is None:
        raise HTTPException(status_code=503,detail="No language checkpoint is loaded. Set KENNETH_AI_CHECKPOINT.")
    try:
        prompt_ids=tokenizer.encode(request.prompt,add_bos=True,add_eos=False)
        prompt_tensor=torch.tensor([prompt_ids],dtype=torch.long,device=device)
        with torch.inference_mode():
            output=model.generate(prompt_tensor,max_new_tokens=request.max_new_tokens,temperature=request.temperature,top_k=request.top_k)
        completion=tokenizer.decode(output[0,len(prompt_ids):].tolist())
        return {"response":completion,"model":"kenneth-character-transformer","tokens_generated":request.max_new_tokens}
    except (ValueError,RuntimeError) as exc:
        raise HTTPException(status_code=400,detail=str(exc)) from exc
