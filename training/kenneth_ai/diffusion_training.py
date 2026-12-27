"""Train and sample the compact DDPM U-Net on a labelled image folder."""
from __future__ import annotations
import argparse, csv, json, random
from pathlib import Path
import numpy as np
import torch
from PIL import Image
from torch.nn import functional as F
from torch.utils.data import Dataset, DataLoader
from kenneth_ai.diffusion import DiffusionSchedule
from kenneth_ai.unet import KennethUNet, parameter_count

class ImageFolderDataset(Dataset):
    def __init__(self, root: Path, split: str, size: int = 32):
        rows = list(csv.DictReader((root / "manifest.csv").open(encoding="utf-8")))
        self.rows = [r for r in rows if r.get("split") == split]
        self.classes = sorted({r["label"] for r in rows})
        self.label_ids = {name:i for i,name in enumerate(self.classes)}
        self.root, self.size = root.resolve(), size
        if not self.rows:
            raise ValueError(f"No images found for split={split}")
        for row in self.rows:
            path = (self.root / row["file"]).resolve()
            if self.root not in path.parents or not path.is_file():
                raise ValueError(f"Invalid or missing image path: {row['file']}")
    def __len__(self): return len(self.rows)
    def __getitem__(self, index):
        row = self.rows[index]
        with Image.open(self.root / row["file"]) as im:
            im = im.convert("RGB").resize((self.size,self.size), Image.Resampling.BICUBIC)
            arr = np.asarray(im,dtype=np.float32)/127.5-1.0
        return torch.from_numpy(arr).permute(2,0,1), self.label_ids[row["label"]]

def train(data: Path, output: Path, epochs=10, batch_size=16, learning_rate=2e-4,
          image_size=32, timesteps=100, base_channels=32, seed=2026, device=None):
    if epochs < 1 or batch_size < 1 or image_size < 16 or image_size % 4:
        raise ValueError("epochs/batch_size must be positive; image_size >=16 and divisible by 4")
    random.seed(seed); np.random.seed(seed); torch.manual_seed(seed)
    device = torch.device(device or ("cuda" if torch.cuda.is_available() else "cpu"))
    train_set=ImageFolderDataset(data,"train",image_size)
    val_set=ImageFolderDataset(data,"validation",image_size)
    if train_set.classes != val_set.classes: raise ValueError("Train/validation class sets differ")
    generator=torch.Generator().manual_seed(seed)
    train_loader=DataLoader(train_set,batch_size=batch_size,shuffle=True,generator=generator,
                            num_workers=0,pin_memory=device.type=="cuda")
    val_loader=DataLoader(val_set,batch_size=batch_size,shuffle=False,num_workers=0)
    model=KennethUNet(base_channels=base_channels,num_classes=len(train_set.classes)).to(device)
    optimizer=torch.optim.AdamW(model.parameters(),lr=learning_rate)
    schedule=DiffusionSchedule.cosine(timesteps)
    betas=torch.tensor(schedule.betas,dtype=torch.float32,device=device)
    alpha_bars=torch.cumprod(1.0-betas,dim=0)
    history=[]; best=float("inf")
    output.mkdir(parents=True,exist_ok=True)
    for epoch in range(epochs):
        model.train(); losses=[]
        for clean,labels in train_loader:
            clean=clean.to(device); labels=labels.to(device)
            t=torch.randint(0,timesteps,(clean.shape[0],),device=device)
            noise=torch.randn_like(clean)
            a=alpha_bars[t].sqrt().view(-1,1,1,1)
            b=(1-alpha_bars[t]).sqrt().view(-1,1,1,1)
            noisy=a*clean+b*noise
            drop=torch.rand(labels.shape,device=device)<0.1
            conditioned_labels=labels.clone()
            # Classifier-free training uses a reserved null class embedding.
            conditioned_labels[drop]=len(train_set.classes)
            if model.class_embedding.num_embeddings == len(train_set.classes):
                # For legacy models without null token, retain class conditioning.
                conditioned_labels=labels
            predicted=model(noisy,t,conditioned_labels)
            loss=F.mse_loss(predicted,noise)
            optimizer.zero_grad(set_to_none=True); loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(),1.0)
            optimizer.step(); losses.append(float(loss.detach().cpu()))
        model.eval(); val_losses=[]
        with torch.no_grad():
            for clean,labels in val_loader:
                clean=clean.to(device); labels=labels.to(device)
                t=torch.randint(0,timesteps,(clean.shape[0],),device=device)
                noise=torch.randn_like(clean)
                a=alpha_bars[t].sqrt().view(-1,1,1,1)
                b=(1-alpha_bars[t]).sqrt().view(-1,1,1,1)
                val_losses.append(float(F.mse_loss(model(a*clean+b*noise,t,labels),noise).cpu()))
        train_loss=float(np.mean(losses)); val_loss=float(np.mean(val_losses))
        history.append({"epoch":epoch+1,"train_mse":train_loss,"validation_mse":val_loss})
        checkpoint={"model":model.state_dict(),"optimizer":optimizer.state_dict(),
          "epoch":epoch+1,"classes":train_set.classes,"image_size":image_size,
          "timesteps":timesteps,"base_channels":base_channels,"seed":seed,
          "history":history}
        torch.save(checkpoint,output/"latest.pt")
        if val_loss<best:
            best=val_loss; torch.save(checkpoint,output/"best.pt")
    report={"device":str(device),"classes":train_set.classes,"train_images":len(train_set),
      "validation_images":len(val_set),"parameters":parameter_count(model),
      "epochs":epochs,"best_validation_mse":best,"history":history}
    (output/"metrics.json").write_text(json.dumps(report,indent=2),encoding="utf-8")
    return report

@torch.no_grad()
def sample(checkpoint_path: Path, output: Path, count=1, steps=None, labels=None, guidance=1.0, device=None):
    device=torch.device(device or ("cuda" if torch.cuda.is_available() else "cpu"))
    ckpt=torch.load(checkpoint_path,map_location=device,weights_only=False)
    classes=ckpt["classes"]; model=KennethUNet(base_channels=ckpt["base_channels"],
      num_classes=len(classes)+1).to(device)
    # Checkpoints trained before null-token support use class-conditional only.
    try: model.load_state_dict(ckpt["model"])
    except RuntimeError:
      model=KennethUNet(base_channels=ckpt["base_channels"],num_classes=len(classes)).to(device)
      model.load_state_dict(ckpt["model"])
    model.eval(); size=ckpt["image_size"]; total=ckpt["timesteps"]
    schedule=DiffusionSchedule.cosine(total)
    betas=torch.tensor(schedule.betas,dtype=torch.float32,device=device)
    alphas=1-betas; alpha_bars=torch.cumprod(alphas,0)
    indices=list(range(total-1,-1,-1))
    if steps and 1 < steps < total:
      indices=sorted(set(np.linspace(0,total-1,steps,dtype=int).tolist()),reverse=True)
    if labels is None: label_ids=torch.zeros(count,dtype=torch.long,device=device)
    else:
      if len(labels)!=count: raise ValueError("Provide one class name per generated image")
      label_ids=torch.tensor([classes.index(x) for x in labels],device=device)
    x=torch.randn(count,3,size,size,device=device)
    for ti in indices:
      t=torch.full((count,),ti,device=device,dtype=torch.long)
      eps=model(x,t,label_ids)
      if guidance != 1.0 and model.class_embedding.num_embeddings > len(classes):
        null=torch.full_like(label_ids,len(classes))
        eps0=model(x,t,null); eps=eps0+guidance*(eps-eps0)
      beta=betas[ti]; alpha=alphas[ti]; abar=alpha_bars[ti]
      mean=(x-(beta/torch.sqrt(1-abar))*eps)/torch.sqrt(alpha)
      if ti>0:
        variance=betas[ti]*(1-alpha_bars[ti-1])/(1-abar)
        x=mean+torch.sqrt(variance)*torch.randn_like(x)
      else: x=mean
    output.mkdir(parents=True,exist_ok=True)
    saved=[]
    for i,image in enumerate(x.clamp(-1,1)):
      arr=((image.cpu().permute(1,2,0).numpy()+1)*127.5).round().astype(np.uint8)
      path=output/f"kenneth-generated-{i+1:03d}.png"
      Image.fromarray(arr).save(path); saved.append(str(path))
    return saved

def main():
    p=argparse.ArgumentParser(description="Train/sample KENNETH AI DDPM U-Net")
    sub=p.add_subparsers(dest="command",required=True)
    tr=sub.add_parser("train"); tr.add_argument("--data",type=Path,required=True)
    tr.add_argument("--output",type=Path,default=Path("artifacts/diffusion-unet"))
    tr.add_argument("--epochs",type=int,default=10); tr.add_argument("--batch-size",type=int,default=16)
    tr.add_argument("--learning-rate",type=float,default=2e-4); tr.add_argument("--image-size",type=int,default=32)
    tr.add_argument("--timesteps",type=int,default=100); tr.add_argument("--base-channels",type=int,default=32)
    tr.add_argument("--device",default=None)
    sm=sub.add_parser("sample"); sm.add_argument("--checkpoint",type=Path,required=True)
    sm.add_argument("--output",type=Path,default=Path("artifacts/generated"))
    sm.add_argument("--count",type=int,default=1); sm.add_argument("--steps",type=int,default=None)
    sm.add_argument("--class-name",action="append",dest="labels"); sm.add_argument("--device",default=None)
    args=p.parse_args()
    if args.command=="train": result=train(args.data,args.output,args.epochs,args.batch_size,args.learning_rate,args.image_size,args.timesteps,args.base_channels,device=args.device)
    else: result=sample(args.checkpoint,args.output,args.count,args.steps,args.labels,device=args.device)
    print(json.dumps(result,indent=2))
if __name__=="__main__": main()
