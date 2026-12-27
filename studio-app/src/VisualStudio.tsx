import { useMemo, useState } from 'react'

type AssetKind = 'person' | 'place' | 'fantasy' | 'object'
type Shot = 'portrait' | 'closeup' | 'full'
type CharacterStyle = 'cinematic' | 'anime' | 'comic' | 'fantasy' | 'editorial'
type CharacterGender = 'Femme' | 'Homme' | 'Androgyne' | 'Personnage non humain'
type SkinTone = 'Porcelaine' | 'Claire' | 'Dorée' | 'Mate' | 'Brune' | 'Ébène' | 'Fantaisie'
type VisualAsset = { id:string; name:string; kind:AssetKind; style:string; primary:string; accent:string; description:string; createdAt:string; svg:string }
const STORAGE='kenneth-ai-visual-assets-v1'
const palettes=[{name:'Nuit cinématique',a:'#101a36',b:'#5267a8',c:'#f2c078'},{name:'Aube chaude',a:'#3d2344',b:'#d66b58',c:'#ffd38b'},{name:'Océan',a:'#06283d',b:'#087e8b',c:'#a5e8e0'},{name:'Forêt',a:'#102b24',b:'#28734c',c:'#c6e6a1'},{name:'Néon',a:'#17112e',b:'#673ab7',c:'#5ce1e6'}]
const kindLabels:Record<AssetKind,string>={person:'Personnage / personne',place:'Lieu / espace public',fantasy:'Univers imaginaire',object:'Objet / accessoire'}
function escapeXml(value:string){const entities:Record<string,string>={'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'};return value.replace(/[<>&"']/g,c=>entities[c]??c)}
function makeArtwork(kind:AssetKind,name:string,description:string,primary:string,secondary:string,accent:string,shot:Shot,photoData:string,skinTone:SkinTone,characterStyle:CharacterStyle,gender:CharacterGender){
 const safe=escapeXml(name||'Création sans titre'),detail=escapeXml((description||'Création originale')+' · '+characterStyle+' · '+gender)
 const close=shot==='closeup',full=shot==='full'
 const skinMap:Record<SkinTone,[string,string,string]>={Porcelaine:['#ffe1d3','#eab9a6','#bd8277'],Claire:['#f6c8a5','#d99a78','#9b6254'],Dorée:['#e9b184','#c98258','#8a503d'],Mate:['#c98a63','#a96749','#70402f'],Brune:['#a96b4d','#814b36','#512d27'],Ébène:['#754735','#4f2d25','#281b1b'],Fantaisie:['#b9a4ed','#826bc4','#44326f']}
 const skin=skinMap[skinTone]
 const common=`<defs>
 <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${primary}"/><stop offset=".55" stop-color="${secondary}"/><stop offset="1" stop-color="#050811"/></linearGradient>
 <radialGradient id="keyLight"><stop stop-color="${accent}" stop-opacity=".75"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/></radialGradient>
 <linearGradient id="skin" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${skin[0]}"/><stop offset=".48" stop-color="${skin[1]}"/><stop offset="1" stop-color="${skin[2]}"/></linearGradient>
 <linearGradient id="cloth" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#53647e"/><stop offset=".5" stop-color="#202b43"/><stop offset="1" stop-color="#090f1d"/></linearGradient>
 <linearGradient id="hair" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#594037"/><stop offset=".35" stop-color="#211b20"/><stop offset="1" stop-color="#080b13"/></linearGradient>
 <filter id="blur"><feGaussianBlur stdDeviation="32"/></filter><filter id="soft"><feGaussianBlur stdDeviation="8"/></filter>
 <filter id="shadow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="22"/></filter>
 </defs>
 <rect width="1920" height="1080" fill="url(#bg)"/>
 <circle cx="1450" cy="260" r="500" fill="url(#keyLight)"/>
 <g opacity=".22" filter="url(#blur)" fill="${accent}"><ellipse cx="300" cy="260" rx="220" ry="95"/><ellipse cx="1650" cy="740" rx="320" ry="110"/></g>
 <g opacity=".22" fill="#fff"><circle cx="160" cy="170" r="4"/><circle cx="420" cy="350" r="3"/><circle cx="1570" cy="160" r="4"/><circle cx="1770" cy="430" r="3"/><circle cx="1300" cy="850" r="4"/></g>
 <rect y="890" width="1920" height="190" fill="#050811" opacity=".38"/>`
 let scene=''
 if(kind==='person'){
  const headY=close?390:full?300:330, headScale=close?1.42:(full ? 0.82 : 1)
  scene=`<ellipse cx="960" cy="1000" rx="480" ry="95" fill="#000" opacity=".4" filter="url(#shadow)"/>
  <path d="M${full?620:440} 1080 Q${full?650:580} 650 760 640 L1160 640 Q${full?1270:1340} 770 ${full?1300:1480} 1080Z" fill="url(#cloth)"/>
  <path d="M770 680 Q960 820 1150 680 L1220 1080 H700Z" fill="#111b2d" opacity=".85"/>
  <path d="M845 575 L1075 575 L1100 735 Q960 830 820 735Z" fill="url(#skin)"/>
  <g transform="translate(960 ${headY}) scale(${headScale}) translate(-960 -330)">
   <ellipse cx="730" cy="365" rx="54" ry="92" fill="#a96c57"/><ellipse cx="1190" cy="365" rx="54" ry="92" fill="#a96c57"/>
   <path d="M760 220 Q770 75 960 70 Q1150 75 1160 220 L1140 445 Q1100 590 960 610 Q820 590 780 445Z" fill="url(#skin)"/>
   <path d="M790 300 Q805 130 960 125 Q1115 130 1130 300 L1100 240 Q1040 210 960 225 Q870 215 820 255Z" fill="#4b302c" opacity=".34"/>
   <path d="M800 315 Q825 110 960 100 Q1110 95 1130 315 Q1080 220 1030 195 Q920 245 820 205Z" fill="url(#hair)"/>
   <path d="M820 195 Q900 85 1010 115 M850 175 Q925 105 1040 125 M1080 145 Q1145 195 1150 280" stroke="#9a7561" stroke-opacity=".42" stroke-width="12" fill="none" stroke-linecap="round"/>
   <path d="M835 355 Q885 320 930 350 M990 350 Q1040 320 1085 355" stroke="#392522" stroke-width="17" fill="none" stroke-linecap="round"/>
   <path d="M835 382 Q885 350 930 382 Q885 414 835 382Z M990 382 Q1040 350 1085 382 Q1040 414 990 382Z" fill="#f4e8d9"/>
   <ellipse cx="884" cy="382" rx="18" ry="22" fill="#3a514c"/><ellipse cx="1036" cy="382" rx="18" ry="22" fill="#3a514c"/>
   <circle cx="888" cy="381" r="8" fill="#10151b"/><circle cx="1040" cy="381" r="8" fill="#10151b"/>
   <circle cx="894" cy="373" r="5" fill="#fff"/><circle cx="1046" cy="373" r="5" fill="#fff"/>
   <path d="M960 390 Q945 455 935 475 Q960 492 985 475" fill="none" stroke="#9d6656" stroke-width="12" stroke-linecap="round"/>
   <path d="M900 525 Q960 545 1020 525 Q960 580 900 525Z" fill="#8b454c"/><path d="M918 526 Q960 536 1002 526" stroke="#f4c1aa" stroke-width="7" fill="none"/>
   <path d="M805 420 Q825 500 870 530 M1115 420 Q1095 500 1050 530" stroke="#f6d1b6" stroke-opacity=".35" stroke-width="12" fill="none"/>
   <path d="M790 300 Q760 430 830 560 M1130 300 Q1160 430 1090 560" stroke="#fff" stroke-opacity=".08" stroke-width="24" fill="none"/>
  </g>
  <path d="M650 1080 Q710 760 820 710 L900 1080 M1270 1080 Q1210 760 1100 710 L1020 1080" fill="#8190a8" opacity=".12"/>
  <path d="M760 760 Q960 900 1160 760" stroke="${accent}" stroke-opacity=".55" stroke-width="9" fill="none"/>
  <rect x="0" y="0" width="1920" height="1080" fill="none" stroke="${accent}" stroke-opacity=".22" stroke-width="8"/>`
 }else if(kind==='place') scene=`<path d="M0 780 L0 430 210 300 390 470 610 210 830 465 1050 250 1280 460 1500 270 1710 470 1920 350V1080H0Z" fill="#111c30"/>
 <g fill="${accent}" opacity=".52"><path d="M120 820V360H420V820Z"/><path d="M520 820V230H820V820Z"/><path d="M940 820V350H1210V820Z"/><path d="M1320 820V280H1640V820Z"/></g>
 <g fill="#18263d"><path d="M165 400H375V820H165Z"/><path d="M570 280H770V820H570Z"/><path d="M990 400H1160V820H990Z"/><path d="M1370 330H1590V820H1370Z"/></g>
 <g fill="#ffe4ad" opacity=".9">${Array.from({length:28},(_,i)=>{const x=185+(i%7)*52,y=440+Math.floor(i/7)*90;return `<rect x="${x}" y="${y}" width="20" height="36" rx="3"/>`}).join('')}</g>
 <path d="M0 850 Q450 760 900 860 T1920 830V1080H0Z" fill="#070d18"/>`
 else if(kind==='fantasy') scene=`<path d="M0 830 L260 390 510 770 800 210 1090 770 1410 330 1660 790 1920 420V1080H0Z" fill="${accent}" opacity=".48"/><path d="M0 900 Q500 740 960 900 T1920 860V1080H0Z" fill="#10172b"/><circle cx="960" cy="360" r="190" fill="${accent}" opacity=".16"/><circle cx="960" cy="360" r="92" fill="${accent}" opacity=".8"/><g fill="#fff">${Array.from({length:36},(_,i)=>`<circle cx="${(i*137+77)%1920}" cy="${(i*83+43)%650}" r="${i%3+2}" opacity=".7"/>`).join('')}</g>`
 else scene=`<ellipse cx="960" cy="850" rx="430" ry="85" fill="#000" opacity=".35"/><path d="M960 210 L1280 470 L1170 850 H750 L640 470Z" fill="${accent}" opacity=".92"/><path d="M960 210 L1280 470 L960 570 L640 470Z" fill="#fff" opacity=".22"/><path d="M960 570V850" stroke="#fff" stroke-opacity=".45" stroke-width="12"/><circle cx="960" cy="500" r="95" fill="${primary}" stroke="#fff" stroke-opacity=".45" stroke-width="12"/>`
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" width="1920" height="1080">${common}${kind==='person' && photoData ? '<image href="'+photoData+'" x="430" y="90" width="1060" height="900" preserveAspectRatio="xMidYMid slice"/>' : scene}
 <text x="110" y="955" fill="#fff" font-family="Arial,sans-serif" font-size="54" font-weight="700" letter-spacing="2">${safe}</text>
 <text x="112" y="1005" fill="#fff" opacity=".72" font-family="Arial,sans-serif" font-size="25">${detail.slice(0,120)}</text>
 <text x="1810" y="1005" fill="#fff" opacity=".55" text-anchor="end" font-family="Arial,sans-serif" font-size="20" letter-spacing="5">KENNETH AI STUDIO · CINEMA CONCEPT</text>
 <rect x="28" y="28" width="1864" height="1024" rx="8" fill="none" stroke="#fff" stroke-opacity=".13" stroke-width="2"/></svg>`
}
function loadAssets():VisualAsset[]{try{return JSON.parse(localStorage.getItem(STORAGE)||'[]') as VisualAsset[]}catch{return []}}
export default function VisualStudio(){
 const [kind,setKind]=useState<AssetKind>('person'),[name,setName]=useState('Héroïne principale'),[description,setDescription]=useState('Jeune adulte, tenue contemporaine, expression déterminée'),[paletteIndex,setPaletteIndex]=useState(0),[shot,setShot]=useState<Shot>('portrait'),[characterStyle,setCharacterStyle]=useState<CharacterStyle>('cinematic'),[gender,setGender]=useState<CharacterGender>('Femme'),[skinTone,setSkinTone]=useState<SkinTone>('Dorée'),[photoData,setPhotoData]=useState(''),[assets,setAssets]=useState<VisualAsset[]>(loadAssets),[selected,setSelected]=useState(''),[status,setStatus]=useState('Moteur de concept cinématographique local · rendu vectoriel détaillé 1920 × 1080.')
 const palette=palettes[paletteIndex]
 const preview=useMemo(()=>makeArtwork(kind,name,description+' · '+gender+' · '+characterStyle,palette.a,palette.b,palette.c,shot,photoData,skinTone,characterStyle,gender),[kind,name,description,palette,shot,photoData,skinTone,characterStyle,gender])
 const selectedAsset=assets.find(a=>a.id===selected)
 function loadReference(file?:File){if(!file)return;if(!file.type.startsWith('image/')){setStatus('Choisis un fichier image.');return}if(file.size>1024*1024){setStatus('Image trop volumineuse : maximum 1 Mo.');return}const reader=new FileReader();reader.onload=()=>{setPhotoData(String(reader.result||''));setStatus('Photo de référence chargée dans la composition.')};reader.readAsDataURL(file)}
 function save(){const asset:VisualAsset={id:crypto.randomUUID(),name:name.trim()||'Création sans titre',kind,style:palette.name,primary:palette.a,accent:palette.c,description,createdAt:new Date().toISOString(),svg:preview};const next=[asset,...assets].slice(0,100);setAssets(next);localStorage.setItem(STORAGE,JSON.stringify(next));setSelected(asset.id);setStatus('Concept enregistré dans ta bibliothèque locale.')}
 function download(svg:string,fileName:string){const blob=new Blob([svg],{type:'image/svg+xml'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=fileName.replace(/[^a-z0-9-_]/gi,'_')+'.svg';a.click();URL.revokeObjectURL(url)}
 async function downloadPng(svg:string,fileName:string){try{const blob=new Blob([svg],{type:'image/svg+xml;charset=utf-8'});const url=URL.createObjectURL(blob);const img=new Image();img.onload=()=>{const canvas=document.createElement('canvas');canvas.width=1920;canvas.height=1080;const ctx=canvas.getContext('2d');if(!ctx){URL.revokeObjectURL(url);setStatus('Export PNG impossible sur ce navigateur.');return}ctx.drawImage(img,0,0,1920,1080);canvas.toBlob(png=>{if(!png){setStatus('La création PNG a échoué.');URL.revokeObjectURL(url);return}const pngUrl=URL.createObjectURL(png);const a=document.createElement('a');a.href=pngUrl;a.download=fileName.replace(/[^a-z0-9-_]/gi,'_')+'-Full-HD.png';a.click();URL.revokeObjectURL(pngUrl);setStatus('Image exportée en Full HD 1920 × 1080.');URL.revokeObjectURL(url)},'image/png')} ;img.onerror=()=>{URL.revokeObjectURL(url);setStatus('Impossible de préparer l’image PNG.')} ;img.src=url}catch{setStatus('Erreur pendant la préparation du PNG.')}}
 function remove(id:string){const next=assets.filter(a=>a.id!==id);setAssets(next);localStorage.setItem(STORAGE,JSON.stringify(next));if(selected===id)setSelected('');setStatus('Élément supprimé de la bibliothèque.')}
 return <section className="visual-studio">
  <div className="page-heading"><div className="eyebrow">03 / CINEMA VISUAL LAB</div><h1>Image Studio</h1><p>Crée des concepts de personnages, décors, objets et univers avec une composition cinématographique Full HD, puis réutilise-les dans tes scènes vidéo.</p></div>
  <div className="visual-grid">
   <div className="panel visual-controls"><h2>Direction artistique</h2>
    <label className="core-label">Type de création<select value={kind} onChange={e=>setKind(e.target.value as AssetKind)}><option value="person">Personnage / personne</option><option value="place">Lieu / espace public</option><option value="fantasy">Univers imaginaire</option><option value="object">Objet / accessoire</option></select></label>
    <label className="core-label">Nom du sujet<input value={name} maxLength={65} onChange={e=>setName(e.target.value)} placeholder="Ex. Aïcha, héroïne du film"/></label>
    <label className="core-label">Description visuelle<textarea rows={4} value={description} maxLength={500} onChange={e=>setDescription(e.target.value)} placeholder="Apparence, tenue, expression, décor, ambiance..."/></label>
    {kind==='person'&&<div className="character-customizer"><h3>Personnalisation du personnage</h3><label className="core-label">Style artistique<select value={characterStyle} onChange={e=>setCharacterStyle(e.target.value as CharacterStyle)}><option value="cinematic">Cinéma illustré</option><option value="anime">Anime / manga</option><option value="comic">Bande dessinée</option><option value="fantasy">Fantasy</option><option value="editorial">Illustration éditoriale</option></select></label><label className="core-label">Genre / présentation<select value={gender} onChange={e=>setGender(e.target.value as CharacterGender)}>{['Femme','Homme','Androgyne','Personnage non humain'].map(v=><option key={v}>{v}</option>)}</select></label><label className="core-label">Carnation<select value={skinTone} onChange={e=>setSkinTone(e.target.value as SkinTone)}>{['Porcelaine','Claire','Dorée','Mate','Brune','Ébène','Fantaisie'].map(v=><option key={v}>{v}</option>)}</select></label><label className="core-label">Photo de référence (facultatif)<input type="file" accept="image/*" onChange={e=>loadReference(e.target.files?.[0])}/><small>Pour un rendu photo plus fidèle, charge une image dont tu as le droit d'utilisation. Maximum 1 Mo.</small></label>{photoData&&<button type="button" className="button-quiet" onClick={()=>setPhotoData('')}>Retirer la photo</button>}</div>}
    <label className="core-label">Cadrage<select value={shot} onChange={e=>setShot(e.target.value as Shot)}><option value="portrait">Portrait cinématographique</option><option value="closeup">Gros plan visage</option><option value="full">Plan en pied</option></select></label>
    <label className="core-label">Éclairage / palette<select value={paletteIndex} onChange={e=>setPaletteIndex(Number(e.target.value))}>{palettes.map((p,i)=><option value={i} key={p.name}>{p.name}</option>)}</select></label>
    <button className="button-primary" type="button" onClick={save}>＋ Enregistrer le concept</button>
    <p className="core-footnote">Le moteur produit des concepts vectoriels stylisés et peut intégrer une photo de référence dans une composition Full HD. Les choix de style et de présentation sont proposés comme paramètres de direction artistique ; le moteur ne génère pas encore de nouveaux visages photoréalistes. Aucun service payant ni API externe n'est utilisé.</p>
   </div>
   <div className="panel visual-preview"><div className="visual-preview-head"><div><div className="eyebrow">APERÇU CINÉMA · FULL HD</div><h2>{name||'Nouvelle création'}</h2></div><span className="visual-kind">{kindLabels[kind]}</span></div>
    <img src={'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(preview)} alt={'Concept cinématographique : '+name}/>
    <div className="visual-actions"><button className="button-quiet" onClick={()=>download(preview,name||'kenneth-artwork')}>Exporter SVG</button><button className="button-primary" onClick={()=>void downloadPng(preview,name||'kenneth-cinema')}>Exporter PNG Full HD</button><button className="button-quiet" onClick={save}>Sauvegarder</button></div>
   </div>
  </div>
  <div className="panel visual-library"><div className="section-heading"><div><div className="eyebrow">ASSET LIBRARY</div><h2>Bibliothèque visuelle</h2></div><span className="visual-kind">{assets.length}/100 éléments</span></div>
   {assets.length===0?<div className="empty-state compact"><h3>Ta bibliothèque est vide.</h3><p>Crée un personnage, un lieu, un objet ou un univers pour commencer.</p></div>:<div className="asset-grid">{assets.map(asset=><article className={'asset-card '+(selected===asset.id?'asset-selected':'')} key={asset.id}><button className="asset-open" onClick={()=>setSelected(asset.id)}><img src={'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(asset.svg)} alt={asset.name}/><b>{asset.name}</b><small>{kindLabels[asset.kind]} · {asset.style}</small></button><div className="asset-buttons"><button onClick={()=>download(asset.svg,asset.name)}>SVG</button><button onClick={()=>void downloadPng(asset.svg,asset.name)}>PNG HD</button><button onClick={()=>remove(asset.id)}>Supprimer</button></div></article>)}</div>}
   {selectedAsset&&<div className="asset-detail"><b>Élément sélectionné : {selectedAsset.name}</b><p>{selectedAsset.description}</p><button className="button-quiet" onClick={()=>download(selectedAsset.svg,selectedAsset.name)}>Exporter cet élément</button></div>}
  </div><p className="muted" role="status">{status}</p>
 </section>
}
