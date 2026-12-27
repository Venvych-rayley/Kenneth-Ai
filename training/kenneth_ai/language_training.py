"""Train and sample the tiny KENNETH AI character-level Transformer."""
from __future__ import annotations
import argparse,json,math
from pathlib import Path
import torch
import torch.nn.functional as F
from torch.utils.data import DataLoader,Dataset
from .language_model import KennethLanguageModel,parameter_count
from .tokenizer import CharacterTokenizer

class NextTokenDataset(Dataset):
    def __init__(self,token_ids:list[int],block_size:int):
        if block_size<2 or len(token_ids)<=block_size: raise ValueError("Need more tokens than block_size, and block_size >= 2")
        self.data=torch.tensor(token_ids,dtype=torch.long); self.block_size=block_size
    def __len__(self)->int: return len(self.data)-self.block_size
    def __getitem__(self,index:int):
        chunk=self.data[index:index+self.block_size+1]; return chunk[:-1],chunk[1:]

def evaluate(model,loader,device)->float:
    model.eval(); losses=[]
    with torch.no_grad():
        for x,y in loader:
            x,y=x.to(device),y.to(device); logits=model(x)
            losses.append(F.cross_entropy(logits.reshape(-1,logits.size(-1)),y.reshape(-1)).item())
    return sum(losses)/max(1,len(losses))

def train(args):
    torch.manual_seed(args.seed)
    text=Path(args.text).read_text(encoding="utf-8")
    if args.validation_text:
        validation_text=Path(args.validation_text).read_text(encoding="utf-8")
        if len(text)<=args.block_size or len(validation_text)<=args.block_size:
            raise ValueError("Training and validation texts must each contain more characters than block_size")
        tokenizer=CharacterTokenizer.from_text(text)
        train_data=NextTokenDataset(tokenizer.encode(text),args.block_size)
        val_data=NextTokenDataset(tokenizer.encode(validation_text),args.block_size)
    else:
        if len(text)<args.block_size*11:
            raise ValueError("Training text is too short for an internal 90/10 split; provide --validation-text or more text")
        tokenizer=CharacterTokenizer.from_text(text); ids=tokenizer.encode(text)
        split=int(len(ids)*0.9)
        train_data=NextTokenDataset(ids[:split],args.block_size)
        val_data=NextTokenDataset(ids[split:],args.block_size)
    train_loader=DataLoader(train_data,batch_size=args.batch_size,shuffle=True); val_loader=DataLoader(val_data,batch_size=args.batch_size)
    device=torch.device("cuda" if torch.cuda.is_available() and not args.cpu else "cpu")
    model=KennethLanguageModel(tokenizer.vocab_size,width=args.width,layers=args.layers,heads=args.heads,max_length=args.block_size,dropout=args.dropout).to(device)
    optimizer=torch.optim.AdamW(model.parameters(),lr=args.learning_rate); output=Path(args.output); output.mkdir(parents=True,exist_ok=True)
    best=math.inf; history=[]
    for epoch in range(1,args.epochs+1):
        model.train(); total=0.; batches=0
        for x,y in train_loader:
            x,y=x.to(device),y.to(device); optimizer.zero_grad(set_to_none=True); logits=model(x)
            loss=F.cross_entropy(logits.reshape(-1,logits.size(-1)),y.reshape(-1)); loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(),1.0); optimizer.step(); total+=loss.item(); batches+=1
        train_loss=total/max(1,batches); val_loss=evaluate(model,val_loader,device)
        row={"epoch":epoch,"train_loss":train_loss,"validation_loss":val_loss}; history.append(row); print(json.dumps(row))
        if val_loss<best:
            best=val_loss
            torch.save({"model":model.state_dict(),"vocab":tokenizer.tokens,"config":{"width":args.width,"layers":args.layers,"heads":args.heads,"max_length":args.block_size,"dropout":args.dropout}},output/"best.pt")
    tokenizer.save(output/"tokenizer.json")
    (output/"metrics.json").write_text(json.dumps({"history":history,"parameters":parameter_count(model),"device":str(device)},indent=2),encoding="utf-8")

def sample(args):
    device=torch.device("cuda" if torch.cuda.is_available() and not args.cpu else "cpu")
    checkpoint=torch.load(args.checkpoint,map_location=device,weights_only=False); tokenizer=CharacterTokenizer(checkpoint["vocab"])
    model=KennethLanguageModel(tokenizer.vocab_size,**checkpoint["config"]).to(device); model.load_state_dict(checkpoint["model"])
    prompt=torch.tensor([tokenizer.encode(args.prompt,add_bos=True,add_eos=False)],device=device)
    generated=model.generate(prompt,max_new_tokens=args.tokens,temperature=args.temperature,top_k=args.top_k)
    print(tokenizer.decode(generated[0].tolist()))

def main():
    parser=argparse.ArgumentParser(description=__doc__); sub=parser.add_subparsers(dest="command",required=True)
    fit=sub.add_parser("train"); fit.add_argument("--text",required=True); fit.add_argument("--validation-text",default=None,help="Optional held-out validation text file; otherwise text is split 90/10"); fit.add_argument("--output",default="artifacts/language-model")
    fit.add_argument("--epochs",type=int,default=10); fit.add_argument("--batch-size",type=int,default=32); fit.add_argument("--block-size",type=int,default=128)
    fit.add_argument("--width",type=int,default=128); fit.add_argument("--layers",type=int,default=4); fit.add_argument("--heads",type=int,default=4)
    fit.add_argument("--dropout",type=float,default=0.1); fit.add_argument("--learning-rate",type=float,default=3e-4); fit.add_argument("--seed",type=int,default=42); fit.add_argument("--cpu",action="store_true"); fit.set_defaults(func=train)
    gen=sub.add_parser("sample"); gen.add_argument("--checkpoint",required=True); gen.add_argument("--prompt",default="Bonjour"); gen.add_argument("--tokens",type=int,default=200)
    gen.add_argument("--temperature",type=float,default=0.9); gen.add_argument("--top-k",type=int,default=40); gen.add_argument("--cpu",action="store_true"); gen.set_defaults(func=sample)
    args=parser.parse_args()
    if getattr(args,"epochs",1)<1 or getattr(args,"tokens",1)<1: parser.error("epochs and tokens must be positive")
    args.func(args)
if __name__=="__main__": main()
