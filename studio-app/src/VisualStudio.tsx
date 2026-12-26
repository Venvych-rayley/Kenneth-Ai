import { useMemo, useState } from 'react'

type AssetKind = 'person' | 'place' | 'fantasy' | 'object'
type VisualAsset = { id:string; name:string; kind:AssetKind; style:string; primary:string; accent:string; description:string; createdAt:string; svg:string }
const STORAGE='kenneth-ai-visual-assets-v1'
const palettes=[{name:'Nuit cinématique',a:'#101a36',b:'#5267a8',c:'#f2c078'},{name:'Aube chaude',a:'#3d2344',b:'#d66b58',c:'#ffd38b'},{name:'Océan',a:'#06283d',b:'#087e8b',c:'#a5e8e0'},{name:'Forêt',a:'#102b24',b:'#28734c',c:'#c6e6a1'},{name:'Néon',a:'#17112e',b:'#673ab7',c:'#5ce1e6'}]
const kindLabels:Record<AssetKind,string>={person:'Personnage / personne',place:'Lieu / espace public',fantasy:'Univers imaginaire',object:'Objet / accessoire'}
function escapeXml(value:string){const entities:Record<string,string>={'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'};return value.replace(/[<>&"']/g,c=>entities[c]??c)}
function makeArtwork(kind:AssetKind,name:string,description:string,style:string,primary:string,accent:string){
 const safe=escapeXml(name||'Création sans titre'),detail=escapeXml(description||'Création originale')
 const common='<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="'+primary+'"/><stop offset="1" stop-color="#080d19"/></linearGradient><radialGradient id="light"><stop stop-color="'+accent+'" stop-opacity=".85"/><stop offset="1" stop-color="'+accent+'" stop-opacity="0"/></radialGradient></defs><rect width="900" height="600" rx="28" fill="url(#bg)"/><circle cx="680" cy="150" r="230" fill="url(#light)" opacity=".55"/>'
 let scene=''
 if(kind==='person') scene='<ellipse cx="450" cy="570" rx="210" ry="40" fill="#000" opacity=".28"/><path d="M285 570 Q300 365 450 350 Q600 365 615 570Z" fill="'+accent+'" opacity=".9"/><path d="M350 265 Q330 95 450 95 Q575 95 550 270 Q530 365 450 370 Q370 360 350 265Z" fill="#d99a76"/><path d="M345 245 Q320 75 455 78 Q590 90 560 250 L530 185 Q475 215 365 175Z" fill="#241b24"/><path d="M385 260 Q405 245 425 260 M475 260 Q495 245 515 260" stroke="#30212a" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M430 315 Q450 328 470 315" stroke="#7c3e49" stroke-width="7" fill="none" stroke-linecap="round"/>'
 if(kind==='place') scene='<path d="M0 440 L900 390 L900 600 L0 600Z" fill="#111d2d"/><path d="M80 420V230H245V420 M280 420V150H450V420 M500 420V205H690V420 M730 420V270H840V420" fill="'+accent+'" opacity=".7"/><g fill="#17243c"><path d="M100 250H225V420H100Z M305 175H425V420H305Z M525 230H665V420H525Z M755 290H815V420H755Z"/></g><g fill="#ffe1a0"><path d="M125 275h22v34h-22z M175 275h22v34h-22z M330 205h22v34h-22z M380 205h22v34h-22z M550 260h22v34h-22z M610 260h22v34h-22z M770 320h18v28h-18z"/></g><path d="M0 475 Q220 420 440 475 T900 460V600H0Z" fill="#080e19" opacity=".8"/>'
 if(kind==='fantasy') scene='<path d="M0 470 L180 210 330 420 510 120 730 425 850 260 900 470V600H0Z" fill="'+accent+'" opacity=".65"/><path d="M0 500 Q200 430 400 500 T900 480V600H0Z" fill="#11172b"/><circle cx="450" cy="260" r="92" fill="'+accent+'" opacity=".22"/><circle cx="450" cy="260" r="48" fill="'+accent+'" opacity=".85"/><g fill="#fff"><circle cx="110" cy="120" r="3"/><circle cx="240" cy="85" r="4"/><circle cx="710" cy="100" r="3"/><circle cx="800" cy="190" r="4"/><circle cx="600" cy="65" r="2"/></g>'
 if(kind==='object') scene='<ellipse cx="450" cy="500" rx="230" ry="45" fill="#000" opacity=".3"/><path d="M450 120 L600 245 L550 455 L350 455 L300 245Z" fill="'+accent+'" opacity=".9"/><path d="M450 120 L600 245 L450 300 L300 245Z" fill="#fff" opacity=".22"/><path d="M450 300V455" stroke="#fff" stroke-opacity=".45" stroke-width="5"/><circle cx="450" cy="275" r="42" fill="'+primary+'" stroke="#fff" stroke-opacity=".45" stroke-width="5"/>'
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 600">'+common+scene+'<text x="54" y="525" fill="#fff" font-family="Arial,sans-serif" font-size="34" font-weight="700">'+safe+'</text><text x="56" y="558" fill="#fff" opacity=".72" font-family="Arial,sans-serif" font-size="15">'+detail.slice(0,95)+'</text><text x="840" y="555" fill="#fff" opacity=".55" text-anchor="end" font-family="Arial,sans-serif" font-size="12" letter-spacing="3">KENNETH AI STUDIO</text></svg>'
}
function loadAssets():VisualAsset[]{try{return JSON.parse(localStorage.getItem(STORAGE)||'[]') as VisualAsset[]}catch{return []}}
export default function VisualStudio(){
 const [kind,setKind]=useState<AssetKind>('person'),[name,setName]=useState('Héroïne principale'),[description,setDescription]=useState('Jeune adulte, tenue contemporaine, expression déterminée'),[paletteIndex,setPaletteIndex]=useState(0),[assets,setAssets]=useState<VisualAsset[]>(loadAssets),[selected,setSelected]=useState(''),[status,setStatus]=useState('Les créations sont générées en SVG et restent modifiables et réutilisables.')
 const palette=palettes[paletteIndex]
 const preview=useMemo(()=>makeArtwork(kind,name,description,'cinema',palette.a,palette.c),[kind,name,description,palette])
 const selectedAsset=assets.find(a=>a.id===selected)
 function save(){const asset:VisualAsset={id:crypto.randomUUID(),name:name.trim()||'Création sans titre',kind,style:palette.name,primary:palette.a,accent:palette.c,description,createdAt:new Date().toISOString(),svg:preview};const next=[asset,...assets].slice(0,100);setAssets(next);localStorage.setItem(STORAGE,JSON.stringify(next));setSelected(asset.id);setStatus('Création enregistrée dans ta bibliothèque locale.')}
 function download(svg:string,fileName:string){const blob=new Blob([svg],{type:'image/svg+xml'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=fileName.replace(/[^a-z0-9-_]/gi,'_')+'.svg';a.click();URL.revokeObjectURL(url)}
 function remove(id:string){const next=assets.filter(a=>a.id!==id);setAssets(next);localStorage.setItem(STORAGE,JSON.stringify(next));if(selected===id)setSelected('');setStatus('Élément supprimé de la bibliothèque.')}
 return <section className="visual-studio">
  <div className="page-heading"><div className="eyebrow">03 / VISUAL ASSET LAB</div><h1>Image Studio</h1><p>Construis une bibliothèque d'éléments visuels réutilisables pour tes projets et tes futurs montages vidéo.</p></div>
  <div className="visual-grid">
   <div className="panel visual-controls">
    <h2>Créer un élément visuel</h2>
    <label className="core-label">Type de création<select value={kind} onChange={e=>setKind(e.target.value as AssetKind)}><option value="person">Personnage / personne</option><option value="place">Lieu / espace public</option><option value="fantasy">Univers imaginaire</option><option value="object">Objet / accessoire</option></select></label>
    <label className="core-label">Nom<input value={name} maxLength={65} onChange={e=>setName(e.target.value)} placeholder="Ex. Aïcha, héroïne du film"/></label>
    <label className="core-label">Description visuelle<textarea rows={4} value={description} maxLength={500} onChange={e=>setDescription(e.target.value)} placeholder="Décris l'apparence, l'architecture, le décor, l'ambiance..."/></label>
    <label className="core-label">Direction artistique<select value={paletteIndex} onChange={e=>setPaletteIndex(Number(e.target.value))}>{palettes.map((p,i)=><option value={i} key={p.name}>{p.name}</option>)}</select></label>
    <button className="button-primary" type="button" onClick={save}>＋ Enregistrer dans ma bibliothèque</button>
    <p className="core-footnote">Cette première version crée des illustrations vectorielles originales et des références de production. Elle ne prétend pas produire des photos réalistes.</p>
   </div>
   <div className="panel visual-preview">
    <div className="visual-preview-head"><div><div className="eyebrow">APERÇU EN DIRECT</div><h2>{name||'Nouvelle création'}</h2></div><span className="visual-kind">{kindLabels[kind]}</span></div>
    <img src={'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(preview)} alt={'Illustration vectorielle : '+name}/>
    <div className="visual-actions"><button className="button-quiet" onClick={()=>download(preview,name||'kenneth-artwork')}>Télécharger SVG</button><button className="button-quiet" onClick={save}>Sauvegarder</button></div>
   </div>
  </div>
  <div className="panel visual-library"><div className="section-heading"><div><div className="eyebrow">ASSET LIBRARY</div><h2>Bibliothèque visuelle</h2></div><span className="visual-kind">{assets.length}/100 éléments</span></div>
   {assets.length===0?<div className="empty-state compact"><h3>Ta bibliothèque est vide.</h3><p>Crée un personnage, un lieu, un objet ou un univers imaginaire pour commencer.</p></div>:<div className="asset-grid">{assets.map(asset=><article className={'asset-card '+(selected===asset.id?'asset-selected':'')} key={asset.id}><button className="asset-open" onClick={()=>setSelected(asset.id)}><img src={'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(asset.svg)} alt={asset.name}/><b>{asset.name}</b><small>{kindLabels[asset.kind]} · {asset.style}</small></button><div className="asset-buttons"><button onClick={()=>download(asset.svg,asset.name)}>SVG</button><button onClick={()=>remove(asset.id)}>Supprimer</button></div></article>)}</div>}
   {selectedAsset&&<div className="asset-detail"><b>Élément sélectionné : {selectedAsset.name}</b><p>{selectedAsset.description}</p><button className="button-quiet" onClick={()=>download(selectedAsset.svg,selectedAsset.name)}>Exporter cet élément</button></div>}
  </div>
  <p className="muted" role="status">{status}</p>
 </section>
}
