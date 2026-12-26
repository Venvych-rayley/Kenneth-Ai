import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { deleteImageExample, exportImageManifest, listImageExamples, saveImageExample, type DatasetSplit, type ImageExample } from './core/datasetStore';
const categories=['Personne / personnage','Lieu / espace public','Objet','Animal','Paysage','Architecture','Fantastique','Autre'];
const formatSize=(bytes:number)=>bytes<1024*1024?(bytes/1024).toFixed(0)+' Ko':(bytes/(1024*1024)).toFixed(1)+' Mo';
export default function DatasetStudio(){
 const [examples,setExamples]=useState<ImageExample[]>([]),[file,setFile]=useState<File|null>(null),[caption,setCaption]=useState(''),[category,setCategory]=useState(categories[0]),[tags,setTags]=useState(''),[split,setSplit]=useState<DatasetSplit>('train'),[filter,setFilter]=useState('all'),[busy,setBusy]=useState(false),[message,setMessage]=useState('Les exemples sont conservés dans la base locale de ce navigateur.'),[error,setError]=useState('');
 async function refresh(){try{setExamples(await listImageExamples());}catch(e){setError(e instanceof Error?e.message:'Lecture de la base impossible.');}}
 useEffect(()=>{void refresh();},[]);
 const visible=useMemo(()=>filter==='all'?examples:examples.filter(item=>item.split===filter),[examples,filter]);
 const counts=useMemo(()=>({train:examples.filter(x=>x.split==='train').length,validation:examples.filter(x=>x.split==='validation').length,test:examples.filter(x=>x.split==='test').length}),[examples]);
 async function addExample(event:FormEvent<HTMLFormElement>){event.preventDefault();if(!file||!caption.trim()){setError('Choisis une image et écris une description précise.');return;}if(!file.type.startsWith('image/')){setError('Cette première version accepte uniquement les fichiers image.');return;}if(file.size>20*1024*1024){setError('Image trop volumineuse : limite locale de 20 Mo par fichier.');return;}setBusy(true);setError('');try{await saveImageExample({id:crypto.randomUUID(),fileName:file.name,mimeType:file.type,size:file.size,category,caption:caption.trim(),tags:tags.split(',').map(x=>x.trim()).filter(Boolean).slice(0,20),split,createdAt:new Date().toISOString(),image:file});setFile(null);setCaption('');setTags('');const input=document.getElementById('dataset-image-file') as HTMLInputElement|null;if(input)input.value='';await refresh();setMessage('Exemple enregistré durablement sur cet appareil.');}catch(e){setError(e instanceof Error?e.message:'Enregistrement impossible.');}finally{setBusy(false);}}
 async function removeExample(id:string){if(!window.confirm('Supprimer cet exemple de la base locale ?'))return;await deleteImageExample(id);await refresh();setMessage('Exemple supprimé.');}
 function downloadManifest(){const blob=new Blob([exportImageManifest(examples)],{type:'application/json'}),url=URL.createObjectURL(blob),anchor=document.createElement('a');anchor.href=url;anchor.download='kenneth-ai-image-dataset-manifest.json';anchor.click();URL.revokeObjectURL(url);}
 return <section>
 <div className="page-heading"><div className="eyebrow">DATA FOUNDATION / PHASE 01</div><h1>Dataset & apprentissage</h1><p>Constitue une collection d'images accompagnées de descriptions fiables. Ces exemples formeront une base de préparation pour les futurs entraînements.</p></div>
 <div className="dataset-notice"><b>Important — ce laboratoire prépare les données, il n'entraîne pas encore un générateur d'images.</b><span>Les images et annotations restent sur cet appareil. Elles ne sont pas envoyées automatiquement à un serveur ni partagées entre appareils.</span></div>
 <div className="stats dataset-stats"><div className="stat"><small>EXEMPLES STOCKÉS</small><strong>{examples.length}</strong></div><div className="stat"><small>ENTRAÎNEMENT</small><strong>{counts.train}</strong></div><div className="stat"><small>VALIDATION / TEST</small><strong>{counts.validation+counts.test}</strong></div></div>
 <div className="content-grid dataset-layout">
 <form className="panel form-panel" onSubmit={addExample}><h2>Ajouter un exemple image</h2>
 <label>Fichier image<input id="dataset-image-file" type="file" accept="image/*" required onChange={e=>setFile(e.target.files?.[0]??null)}/></label>
 {file&&<div className="dataset-file-preview"><SelectedFilePreview file={file}/><span>{file.name} · {formatSize(file.size)}</span></div>}
 <label>Description exacte (légende)<textarea rows={4} maxLength={1200} required value={caption} onChange={e=>setCaption(e.target.value)} placeholder="Décris ce qui est réellement visible : sujet, apparence, vêtements, environnement, lumière, cadrage..."/></label>
 <label>Catégorie<select value={category} onChange={e=>setCategory(e.target.value)}>{categories.map(item=><option key={item}>{item}</option>)}</select></label>
 <label>Mots-clés séparés par des virgules<input value={tags} onChange={e=>setTags(e.target.value)} placeholder="portrait, lumière douce, extérieur..."/></label>
 <label>Utilisation prévue<select value={split} onChange={e=>setSplit(e.target.value as DatasetSplit)}><option value="train">Entraînement</option><option value="validation">Validation</option><option value="test">Test final</option></select></label>
 <button className="button-primary" type="submit" disabled={busy||!file}>{busy?'Enregistrement…':'＋ Enregistrer cet exemple'}</button>{error&&<p className="dataset-error" role="alert">{error}</p>}<small className="muted">{message}</small></form>
 <div className="panel"><div className="dataset-library-heading"><div><h2>Bibliothèque d'exemples</h2><p className="muted">Sépare les exemples d'entraînement de ceux réservés à l'évaluation.</p></div><button className="button-quiet" type="button" onClick={downloadManifest} disabled={!examples.length}>Exporter le manifeste</button></div>
 <div className="dataset-filters"><button className={filter==='all'?'dataset-filter-active':''} onClick={()=>setFilter('all')} type="button">Tout ({examples.length})</button><button className={filter==='train'?'dataset-filter-active':''} onClick={()=>setFilter('train')} type="button">Entraînement ({counts.train})</button><button className={filter==='validation'?'dataset-filter-active':''} onClick={()=>setFilter('validation')} type="button">Validation ({counts.validation})</button><button className={filter==='test'?'dataset-filter-active':''} onClick={()=>setFilter('test')} type="button">Test ({counts.test})</button></div>
 {visible.length===0?<div className="empty-state"><h3>Aucun exemple dans cette sélection.</h3><p>Ajoute des images avec des descriptions précises pour commencer à constituer le dataset.</p></div>:<div className="dataset-list">{visible.map(item=><DatasetCard key={item.id} item={item} onDelete={removeExample}/>)}</div>}</div></div>
 <div className="panel dataset-next"><h2>Ce que cette phase prépare</h2><ul><li>Un jeu de données annoté et organisé.</li><li>Des ensembles séparés pour entraînement, validation et test.</li><li>Une base de référence pour mesurer les progrès des futurs modèles.</li><li>Une prochaine extension aux descriptions textuelles, sons et vidéos.</li></ul><p className="muted">Le manifeste exporté contient les annotations et les noms de fichiers. Il ne contient pas les images elles-mêmes : conserve également tes fichiers originaux.</p></div>
 </section>;
}
function DatasetCard({item,onDelete}:{item:ImageExample;onDelete:(id:string)=>void}){
 const [src,setSrc]=useState('');useEffect(()=>{const url=URL.createObjectURL(item.image);setSrc(url);return()=>URL.revokeObjectURL(url);},[item.image]);
 return <article className="dataset-card">{src&&<img src={src} alt={item.caption}/>}<div className="dataset-card-body"><div className="dataset-card-top"><b>{item.fileName}</b><span>{item.split==='train'?'ENTRAÎNEMENT':item.split==='validation'?'VALIDATION':'TEST'}</span></div><p>{item.caption}</p><small>{item.category} · {formatSize(item.size)}</small>{item.tags.length>0&&<div className="dataset-tags">{item.tags.map(tag=><span key={tag}>{tag}</span>)}</div>}<button className="button-quiet" type="button" onClick={()=>onDelete(item.id)}>Supprimer</button></div></article>;
}

function SelectedFilePreview({file}:{file:File}){
 const [src,setSrc]=useState('');
 useEffect(()=>{const url=URL.createObjectURL(file);setSrc(url);return()=>URL.revokeObjectURL(url);},[file]);
 return src?<img src={src} alt="Aperçu de l'image sélectionnée"/>:null;
}
