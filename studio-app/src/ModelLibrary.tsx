import { useEffect, useState } from 'react'

type LibraryModel={name:string;pageUrl:string;category:string;style?:string;triangles?:number;glbBytes?:number;downloadUrl?:string;glbUrl?:string;previewImageUrl?:string}
type SearchResponse={models?:LibraryModel[];license?:{name?:string;commercialUse?:boolean;attributionRequired?:boolean};total?:number}
const categories=[{id:'humains',label:'Humains',query:'human'},{id:'animaux',label:'Animaux',query:'animal'},{id:'oiseaux',label:'Oiseaux & créatures',query:'bird'},{id:'vehicules',label:'Véhicules',query:'car'},{id:'architecture',label:'Maisons & bâtiments',query:'house'},{id:'objets',label:'Objets & accessoires',query:'sword'}]
export default function ModelLibrary({onLoad}:{onLoad:(url:string,name:string)=>void}){
 const [category,setCategory]=useState('humains')
 const [query,setQuery]=useState('')
 const [models,setModels]=useState<LibraryModel[]>([])
 const [total,setTotal]=useState(0)
 const [loading,setLoading]=useState(false)
 const [error,setError]=useState('')
 const [license,setLicense]=useState('CC0 1.0 Universal')
 useEffect(()=>{let alive=true;const selected=categories.find(c=>c.id===category)!;const term=query.trim()||selected.query;setLoading(true);setError('');fetch('https://mint.gg/free-3d-models/search.json?q='+encodeURIComponent(term)).then(r=>{if(!r.ok)throw new Error('Réponse catalogue indisponible ('+r.status+')');return r.json()}).then((data:SearchResponse)=>{if(!alive)return;setModels((data.models||[]).filter(m=>m.glbUrl||m.downloadUrl).slice(0,12));setTotal(data.total||0);setLicense(data.license?.name||'Licence indiquée sur la fiche du modèle');}).catch(()=>{if(alive){setModels([]);setError('La bibliothèque ne répond pas pour le moment. Vérifiez la connexion puis réessayez.')}}).finally(()=>{if(alive)setLoading(false)});return()=>{alive=false}},[category,query])
 return <section className="model-library">
  <div className="model-library-head"><div><b>Bibliothèque 3D en ligne</b><small>Rechercher et charger des modèles sans importer de fichier depuis le téléphone.</small></div><a href="https://mint.gg/free-3d-models" target="_blank" rel="noreferrer">Ouvrir la bibliothèque ↗</a></div>
  <div className="model-library-search"><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Rechercher : femme, cheval, avion, maison…"/><button type="button" onClick={()=>setQuery('')}>Effacer</button></div>
  <div className="model-library-categories">{categories.map(c=><button type="button" key={c.id} className={category===c.id?'active':''} onClick={()=>{setCategory(c.id);setQuery('')}}>{c.label}</button>)}</div>
  <div className="model-library-meta">{loading?'Recherche dans le catalogue…':error?'':models.length+' modèles affichés · '+total+' résultat(s) · '+license}</div>
  {error&&<div className="video-3d-empty">{error}<p><a href="https://mint.gg/free-3d-models" target="_blank" rel="noreferrer">Consulter le catalogue Mint</a></p></div>}
  {!loading&&!error&&models.length===0&&<div className="video-3d-empty">Aucun modèle GLB trouvé pour cette recherche. Essayez un autre mot.</div>}
  <div className="model-library-grid">{models.map((m,i)=><article className="model-library-card" key={m.pageUrl||m.name+i}>
   {m.previewImageUrl?<img src={m.previewImageUrl} alt={m.name} loading="lazy"/>:<div className="model-library-no-image">◇ 3D</div>}
   <b>{m.name}</b><small>{m.category}{m.triangles?' · '+m.triangles.toLocaleString('fr-FR')+' triangles':''}</small>
   <div className="model-library-actions"><button type="button" onClick={()=>onLoad(m.glbUrl||m.downloadUrl!,m.name)}>Charger dans l’atelier</button><a href={m.pageUrl} target="_blank" rel="noreferrer">Détails & licence</a></div>
  </article>)}</div>
  <p className="model-library-foot">Les modèles sont chargés à la demande depuis Mint. Ils ne sont pas copiés dans le dépôt KEN AI. Les fichiers de cette bibliothèque sont annoncés sous licence CC0 ; vérifiez toujours la fiche de chaque modèle avant un usage commercial.</p>
 </section>
}
