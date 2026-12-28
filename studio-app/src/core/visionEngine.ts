export type VisionReport={width:number;height:number;sampleWidth:number;sampleHeight:number;brightness:number;contrast:number;edgeDensity:number;dominantColors:{hex:string;share:number}[];colorGroups:number;description:string[]};
const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));
const hex=(r:number,g:number,b:number)=>'#'+[r,g,b].map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');
export async function analyzeImageFile(file:File):Promise<VisionReport>{
 if(!file.type.startsWith('image/'))throw new Error('Choisis un fichier image valide.');
 if(file.size>12*1024*1024)throw new Error('Fichier trop volumineux. Maximum : 12 Mo.');
 const url=URL.createObjectURL(file);
 try{
  const img=new Image();
  await new Promise<void>((resolve,reject)=>{img.onload=()=>resolve();img.onerror=()=>reject(new Error('Image illisible ou format non pris en charge.'));img.src=url;});
  const scale=Math.min(1,384/Math.max(img.naturalWidth,img.naturalHeight));
  const w=Math.max(1,Math.round(img.naturalWidth*scale)),h=Math.max(1,Math.round(img.naturalHeight*scale));
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw new Error('Canvas non disponible sur cet appareil.');
  ctx.drawImage(img,0,0,w,h);const data=ctx.getImageData(0,0,w,h).data;
  const bins=new Map<string,{r:number;g:number;b:number;n:number}>();let luminance=0,luminance2=0,edges=0,edgeSamples=0;
  const gray=new Float32Array(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const i=(y*w+x)*4,r=data[i],g=data[i+1],b=data[i+2];
   const q=[r,g,b].map(v=>Math.round(v/32)*32),key=q.join(',');
   const entry=bins.get(key)||{r:0,g:0,b:0,n:0};entry.r+=r;entry.g+=g;entry.b+=b;entry.n++;bins.set(key,entry);
   const l=.2126*r+.7152*g+.0722*b;gray[y*w+x]=l;luminance+=l;luminance2+=l*l;
  }
  for(let y=1;y<h-1;y+=2)for(let x=1;x<w-1;x+=2){
   const i=y*w+x;
   const gx=-gray[i-w-1]+gray[i-w+1]-2*gray[i-1]+2*gray[i+1]-gray[i+w-1]+gray[i+w+1];
   const gy=-gray[i-w-1]-2*gray[i-w]-gray[i-w+1]+gray[i+w-1]+2*gray[i+w]+gray[i+w+1];
   if(Math.hypot(gx,gy)>150)edges++;edgeSamples++;
  }
  const total=w*h,mean=luminance/total,contrast=Math.sqrt(Math.max(0,luminance2/total-mean*mean));
  const dominant=[...bins.values()].sort((a,b)=>b.n-a.n).slice(0,5).map(v=>({hex:hex(v.r/v.n,v.g/v.n,v.b/v.n),share:Math.round(v.n/total*1000)/10}));
  const groups=bins.size;const density=edgeSamples?edges/edgeSamples:0;
  const descriptions=[mean<75?'Image globalement sombre.':mean>185?'Image globalement claire.':'Luminosité moyenne.'];
  descriptions.push(contrast>65?'Contraste marqué.':contrast<28?'Contraste faible.':'Contraste modéré.');
  descriptions.push(density>.22?'Beaucoup de contours et de détails locaux.':density<.07?'Peu de contours détectés.':'Densité de contours intermédiaire.');
  descriptions.push(groups>90?'Palette très variée.':groups<18?'Palette de couleurs limitée.':'Palette de couleurs modérément variée.');
  return {width:img.naturalWidth,height:img.naturalHeight,sampleWidth:w,sampleHeight:h,brightness:Math.round(mean),contrast:Math.round(contrast),edgeDensity:Math.round(density*1000)/10,dominantColors:dominant,colorGroups:groups,description:descriptions};
 }finally{URL.revokeObjectURL(url);}
}
