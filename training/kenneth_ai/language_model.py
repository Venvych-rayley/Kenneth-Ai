"""Small decoder-only Transformer for next-character prediction experiments."""
from __future__ import annotations
try:
    import torch
    from torch import nn
except ImportError as exc:
    raise ImportError("Install the language extra: pip install -e '.[language]'") from exc

class CausalSelfAttention(nn.Module):
    def __init__(self,width:int,heads:int,dropout:float=0.1):
        super().__init__()
        if width % heads: raise ValueError("width must be divisible by heads")
        self.heads=heads; self.head_width=width//heads
        self.qkv=nn.Linear(width,width*3); self.projection=nn.Linear(width,width); self.dropout=nn.Dropout(dropout)
    def forward(self,x:torch.Tensor)->torch.Tensor:
        batch,length,width=x.shape
        qkv=self.qkv(x).view(batch,length,3,self.heads,self.head_width)
        q,k,v=qkv.permute(2,0,3,1,4).unbind(0)
        mask=torch.tril(torch.ones(length,length,device=x.device,dtype=torch.bool))
        scores=(q @ k.transpose(-2,-1))*(self.head_width**-0.5)
        scores=scores.masked_fill(~mask,torch.finfo(scores.dtype).min)
        weights=self.dropout(torch.softmax(scores,dim=-1))
        out=(weights @ v).transpose(1,2).contiguous().view(batch,length,width)
        return self.projection(out)

class TransformerBlock(nn.Module):
    def __init__(self,width:int,heads:int,dropout:float):
        super().__init__(); self.norm1=nn.LayerNorm(width); self.attention=CausalSelfAttention(width,heads,dropout)
        self.norm2=nn.LayerNorm(width)
        self.feed_forward=nn.Sequential(nn.Linear(width,width*4),nn.GELU(),nn.Linear(width*4,width),nn.Dropout(dropout))
    def forward(self,x:torch.Tensor)->torch.Tensor:
        x=x+self.attention(self.norm1(x)); return x+self.feed_forward(self.norm2(x))

class KennethLanguageModel(nn.Module):
    """Compact GPT-like model; educational scale, not a pretrained assistant."""
    def __init__(self,vocab_size:int,width:int=128,layers:int=4,heads:int=4,max_length:int=256,dropout:float=0.1):
        super().__init__()
        if vocab_size<4 or min(width,layers,heads,max_length)<=0: raise ValueError("Invalid model dimensions")
        if width%heads: raise ValueError("width must be divisible by heads")
        self.vocab_size=vocab_size; self.max_length=max_length
        self.token_embedding=nn.Embedding(vocab_size,width); self.position_embedding=nn.Embedding(max_length,width)
        self.blocks=nn.Sequential(*[TransformerBlock(width,heads,dropout) for _ in range(layers)])
        self.final_norm=nn.LayerNorm(width); self.output=nn.Linear(width,vocab_size,bias=False)
        self.output.weight=self.token_embedding.weight
    def forward(self,tokens:torch.Tensor)->torch.Tensor:
        if tokens.ndim!=2: raise ValueError("tokens must have shape [batch, sequence]")
        _,length=tokens.shape
        if length>self.max_length: raise ValueError(f"sequence length {length} exceeds max_length {self.max_length}")
        positions=torch.arange(length,device=tokens.device)
        x=self.token_embedding(tokens)+self.position_embedding(positions)[None,:,:]
        return self.output(self.final_norm(self.blocks(x)))
    @torch.no_grad()
    def generate(self,prompt:torch.Tensor,max_new_tokens:int=100,temperature:float=0.9,top_k:int|None=40)->torch.Tensor:
        if temperature<=0: raise ValueError("temperature must be greater than zero")
        self.eval(); result=prompt
        for _ in range(max_new_tokens):
            logits=self(result[:,-self.max_length:])[:,-1,:]/temperature
            if top_k is not None:
                k=min(max(1,top_k),logits.shape[-1]); threshold=torch.topk(logits,k).values[:,-1,None]
                logits=logits.masked_fill(logits<threshold,float("-inf"))
            result=torch.cat((result,torch.multinomial(torch.softmax(logits,dim=-1),1)),dim=1)
        return result

def parameter_count(model:nn.Module)->int:
    return sum(p.numel() for p in model.parameters() if p.requires_grad)
