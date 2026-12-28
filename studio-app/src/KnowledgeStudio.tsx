import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'

type LocalDocument = { id:string; title:string; fileName:string; license:string; content:string; addedAt:number; words:number }
type Hit = { document:LocalDocument; score:number; excerpt:string }
const DB_NAME='kenneth-ai-local-knowledge'
const STORE='documents'
const MAX_FILE_BYTES=1024*1024
const MAX_DOCUMENTS=100

function openDatabase():Promise<IDBDatabase>{
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open(DB_NAME,1)
  request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains(STORE))db.createObjectStore(STORE,{keyPath:'id'})}
  request.onsuccess=()=>resolve(request.result)
  request.onerror=()=>reject(request.error??new Error('Ouverture de la base locale impossible'))
 })
}
async function getDocuments():Promise<LocalDocument[]>{
 const db=await openDatabase()
 return new Promise((resolve,reject)=>{const request=db.transaction(STORE,'readonly').objectStore(STORE).getAll();request.onsuccess=()=>resolve((request.result as LocalDocument[]).sort((a,b)=>b.addedAt-a.addedAt));request.onerror=()=>reject(request.error);request.onsuccess=()=>{resolve((request.result as LocalDocument[]).sort((a,b)=>b.addedAt-a.addedAt));db.close()}})
}
async function saveDocument(document:LocalDocument):Promise<void>{
 const db=await openDatabase()
 return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).put(document);tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>{db.close();reject(tx.error)}})
}
async function removeAllDocuments():Promise<void>{
 const db=await openDatabase()
 return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).clear();tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>{db.close();reject(tx.error)}})
}
function cleanText(raw:string,fileName:string):string{
 if(/\.html?$/i.test(fileName)){
  const doc=new DOMParser().parseFromString(raw,'text/html')
  doc.querySelectorAll('script,style,noscript,svg').forEach(node=>node.remove())
  return (doc.body.textContent??'').replace(/\\s+/g,' ').trim()
 }
 return raw.replace(/\\r/g,'').replace(/[ \\t]+/g,' ').replace(/\\n{3,}/g,'\\n\\n').trim()
}
function terms(value:string):string[]{return value.toLocaleLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').match(/[\\p{L}\\p{N}]{2,}/gu)??[]}
function searchDocuments(documents:LocalDocument[],query:string):Hit[]{
 const queryTerms=terms(query);if(!queryTerms.length)return []
 const unique=[...new Set(queryTerms)]
 return documents.map(document=>{
  const title=terms(document.title).join(' ')
  const body=terms(document.content)
  const counts=new Map<string,number>()
  body.forEach(term=>counts.set(term,(counts.get(term)??0)+1))
  let score=0
  unique.forEach(term=>{const frequency=counts.get(term)??0;if(frequency)score+=(1+Math.log(frequency))*((title.includes(term)?3:1));if(title.includes(term))score+=2})
  const normalized=document.content.toLocaleLowerCase()
  const phrase=query.trim().toLocaleLowerCase()
  if(phrase.length>3&&normalized.includes(phrase))score+=8
  if(score<=0)return null
  const first=unique.map(term=>normalized.indexOf(term)).filter(index=>index>=0).sort((a,b)=>a-b)[0]??0
  const start=Math.max(0,first-180)
  const excerpt=(start>0?'…':'')+document.content.slice(start,start+520)+(start+520<document.content.length?'…':'')
  return {document,score,excerpt}
 }).filter((hit):hit is Hit=>hit!==null).sort((a,b)=>b.score-a.score).slice(0,12)
}

export default function KnowledgeStudio(){
 const [files,setFiles]=useState<File[]>([])
 const [license,setLicense]=useState('Document personnel dont je possède les droits')
 const [query,setQuery]=useState('')
 const [documents,setDocuments]=useState<LocalDocument[]>([])
 const [hits,setHits]=useState<Hit[]>([])
 const [busy,setBusy]=useState(false)
 const [notice,setNotice]=useState('Chargement de la bibliothèque locale…')
 const [expanded,setExpanded]=useState<string|null>(null)
 useEffect(()=>{void getDocuments().then(items=>{setDocuments(items);setNotice(items.length+' document(s) conservé(s) sur cet appareil.')}).catch(()=>setNotice('Le stockage local du navigateur est indisponible.'))},[])
 async function ingest(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!files.length||!license.trim())return
  setBusy(true);let added=0,duplicates=0,failed=0
  try{
   for(const file of files){
    try{
     if(!/\.(txt|md|html|htm)$/i.test(file.name))throw Error('Format non pris en charge')
     if(file.size>MAX_FILE_BYTES)throw Error('Fichier supérieur à 1 Mo')
     const text=cleanText(await file.text(),file.name)
     if(text.length<10)throw Error('Document vide ou trop court')
     const id=file.name.toLowerCase()+'-'+file.size+'-'+text.length
     if(documents.some(item=>item.id===id)){duplicates++;continue}
     const doc:LocalDocument={id,title:file.name.replace(/\.[^.]+$/,''),fileName:file.name,license:license.trim(),content:text,addedAt:Date.now(),words:terms(text).length}
     if(documents.length+added>=MAX_DOCUMENTS)throw Error('Limite de 100 documents atteinte')
     await saveDocument(doc);added++
    }catch{failed++}
   }
   const refreshed=await getDocuments();setDocuments(refreshed);setFiles([]);setNotice(added+' document(s) ajouté(s), '+duplicates+' doublon(s), '+failed+' échec(s). Les fichiers restent sur cet appareil.')
  }catch{setNotice('Impossible d’enregistrer les documents dans le stockage du navigateur.')}
  finally{setBusy(false)}
 }
 function runSearch(event:FormEvent<HTMLFormElement>){event.preventDefault();const result=searchDocuments(documents,query);setHits(result);setNotice(result.length+' résultat(s) local(aux). Aucune recherche externe n’a été effectuée.')}
 function fileChange(event:ChangeEvent<HTMLInputElement>){setFiles(Array.from(event.target.files??[]))}
 async function clearLibrary(){if(!window.confirm('Supprimer tous les documents indexés sur cet appareil ?'))return;setBusy(true);try{await removeAllDocuments();setDocuments([]);setHits([]);setNotice('Bibliothèque locale vidée.')}catch{setNotice('Suppression impossible.')}finally{setBusy(false)}}
 return <section className="knowledge-page">
  <div className="page-heading"><div className="eyebrow">KENNETH SEARCH · LOCAL INDEX</div><h1>KENNETH Search</h1><p>Un moteur de recherche privé qui indexe tes propres documents directement dans le navigateur, sans API, sans compte externe et sans frais de requête.</p></div>
  <div className="knowledge-notice" role="status">{notice}</div>
  <div className="knowledge-grid">
   <form className="panel form-panel" onSubmit={ingest}><div className="eyebrow">BIBLIOTHÈQUE PERSONNELLE</div><h2>Indexer des documents</h2><p className="muted">Formats TXT, Markdown et HTML · 1 Mo maximum par fichier · 100 documents maximum.</p><label>Choisir les fichiers<input type="file" accept=".txt,.md,.html,.htm,text/plain,text/html" multiple onChange={fileChange}/></label>
    {files.map(file=><small className="muted" key={file.name}>{file.name} · {Math.ceil(file.size/1024)} Ko</small>)}
    <label>Droits / licence déclarée<input value={license} onChange={event=>setLicense(event.target.value)} maxLength={300} required/></label>
    <button className="button-primary" type="submit" disabled={!files.length||busy}>{busy?'Indexation…':'Indexer sur cet appareil'}</button><small className="muted">Les documents ne sont pas envoyés sur Internet. Importe uniquement les fichiers que tu peux utiliser.</small>
   </form>
   <div className="panel"><div className="eyebrow">RECHERCHE LOCALE</div><h2>Interroger les documents</h2><form className="knowledge-search" onSubmit={runSearch}><input value={query} onChange={event=>setQuery(event.target.value)} placeholder="Ex. intelligence artificielle, histoire…"/><button className="button-primary" disabled={!query.trim()||busy}>Rechercher</button></form>
    <div className="knowledge-results">{hits.map(hit=><article className="knowledge-hit" key={hit.document.id}><button type="button" className="knowledge-hit-title" onClick={()=>setExpanded(expanded===hit.document.id?null:hit.document.id)}><b>{hit.document.title}</b><span>{hit.document.fileName} · {hit.document.words} mots</span></button><p>{expanded===hit.document.id?hit.document.content:hit.excerpt}</p><small>Licence : {hit.document.license} · Pertinence : {hit.score.toFixed(1)}</small></article>)}{hits.length===0&&<p className="muted">Aucun résultat affiché. Saisis un mot ou une expression puis lance une recherche.</p>}</div>
   </div>
  </div>
  <div className="panel knowledge-sources"><div className="section-heading"><div><div className="eyebrow">INDEX LOCAL · INDEXEDDB</div><h2>Documents enregistrés ({documents.length}/{MAX_DOCUMENTS})</h2></div><button className="button-quiet" type="button" onClick={()=>void getDocuments().then(setDocuments)} disabled={busy}>Actualiser</button></div>
   {documents.length===0?<p className="muted">La bibliothèque est vide. Ajoute un document pour commencer.</p>:documents.map(document=><div className="knowledge-source" key={document.id}><div><b>{document.title}</b><small>{document.fileName} · {document.words} mots</small><small>{document.license}</small></div><span>{new Date(document.addedAt).toLocaleDateString()}</span></div>)}
   <button className="button-quiet" type="button" onClick={()=>void clearLibrary()} disabled={busy||documents.length===0}>Effacer toute la bibliothèque locale</button>
  </div>
 </section>
}
