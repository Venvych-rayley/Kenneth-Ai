import { useEffect, useState } from 'react'

type LibraryModel={name:string;pageUrl:string;category:string;style?:string;triangles?:number;glbBytes?:number;downloadUrl?:string;glbUrl?:string;previewImageUrl?:string}
type SearchResponse={models?:LibraryModel[];license?:{name?:string;commercialUse?:boolean;attributionRequired?:boolean};total?:number}
type Category={id:string;label:string;query:string;suggestions:string[]}
const categories:Category[]=[
 {id:'humains',label:'Personnages humains',query:'human character',suggestions:['realistic man','realistic woman','child character','elderly person','African character','soldier','doctor','police officer','fantasy warrior','sci-fi android','pirate','historical character']},
 {id:'creatures',label:'Monstres & créatures',query:'creature monster',suggestions:['dragon','dinosaur','alien creature','giant monster','fantasy beast','robot creature','zombie','skeleton warrior','griffin','sea monster']},
 {id:'animaux',label:'Animaux terrestres',query:'animal',suggestions:['lion','elephant','horse','dog','cat','wolf','cow','snake','monkey','giraffe','rhino','bear']},
 {id:'oiseaux',label:'Oiseaux & animaux volants',query:'bird',suggestions:['eagle','parrot','crow','owl','flamingo','pigeon','bat','butterfly','bee','dragonfly']},
 {id:'marins',label:'Vie marine',query:'sea animal',suggestions:['shark','dolphin','whale','octopus','turtle','crocodile','fish','jellyfish','coral reef']},
 {id:'voitures',label:'Voitures & motos',query:'car vehicle',suggestions:['sports car','SUV','sedan','vintage car','race car','motorcycle','scooter','taxi','bus','truck','police car','ambulance']},
 {id:'transport',label:'Avions, trains & bateaux',query:'aircraft train ship',suggestions:['passenger airplane','fighter jet','helicopter','cargo plane','train','subway train','sailboat','yacht','cargo ship','spaceship','rocket']},
 {id:'architecture',label:'Maisons & architecture',query:'house building architecture',suggestions:['modern house','African village house','mansion','apartment building','skyscraper','castle','cabin','school','hospital','factory','church','mosque']},
 {id:'rues',label:'Rues, routes & villes',query:'city street road',suggestions:['city street','African street','highway','village road','urban intersection','sidewalk','bridge','tunnel','parking lot','street market','city block']},
 {id:'interieurs',label:'Intérieurs & pièces',query:'interior room',suggestions:['living room','bedroom','kitchen','office','classroom','hospital room','restaurant interior','hotel lobby','warehouse','laboratory','prison cell']},
 {id:'nature',label:'Paysages & terrains',query:'landscape terrain',suggestions:['mountain landscape','desert','beach','island','forest','jungle','savanna','canyon','waterfall','river','lake','volcano','snow landscape']},
 {id:'vegetation',label:'Arbres & végétation',query:'plants trees vegetation',suggestions:['palm tree','baobab tree','oak tree','pine forest','grass','bush','flowers','crop field','cactus','tropical plants']},
 {id:'mobilier',label:'Mobilier & décoration',query:'furniture props',suggestions:['sofa','chair','table','bed','wardrobe','bookshelf','lamp','curtain','carpet','office desk','street bench']},
 {id:'accessoires',label:'Accessoires & costumes',query:'props accessories clothing',suggestions:['backpack','suitcase','helmet','pirate hat','superhero mask','armor','crown','glasses','watch','jewelry','shoes','uniform']},
 {id:'armes',label:'Objets de fiction & accessoires de scène',query:'fantasy props',suggestions:['fantasy sword','shield','magic staff','bow prop','treasure chest','ancient artifact','sci-fi gadget','laser prop','medieval tool']},
 {id:'technologie',label:'Technologie & machines',query:'technology machinery',suggestions:['computer','smartphone','camera','robot','industrial machine','server rack','drone','satellite','laboratory equipment','3D printer']},
 {id:'nourriture',label:'Nourriture & commerce',query:'food market props',suggestions:['fruit basket','vegetables','bread','restaurant table','market stall','shop counter','supermarket shelf','street food cart']},
 {id:'sport',label:'Sports & loisirs',query:'sports equipment',suggestions:['football goal','basketball hoop','bicycle','skateboard','surfboard','gym equipment','tennis court','chess set','musical instrument']},
 {id:'effets',label:'Décors spéciaux & science-fiction',query:'sci fi fantasy environment',suggestions:['spaceship interior','space station','alien planet','underwater base','cyberpunk city','post apocalyptic street','medieval village','temple ruins','haunted house']},
 {id:'objets',label:'Objets divers',query:'3d props objects',suggestions:['barrel','crate','container','street lamp','traffic light','sign post','fire hydrant','trash bin','toolbox','door','window']}
]
const sources=[
 {name:'Poly Pizza',url:'https://poly.pizza/',desc:'Grande collection de modèles low-poly, utile pour jeux, animation et scènes légères.',tags:'Low-poly · véhicules · personnages · objets'},
 {name:'Quaternius',url:'https://quaternius.com/',desc:'Packs de personnages, environnements, bâtiments, véhicules et accessoires.',tags:'Packs cohérents · jeux · environnements'},
 {name:'Kenney Assets',url:'https://kenney.nl/assets',desc:'Ressources de jeu, personnages stylisés, véhicules, décors et objets.',tags:'Packs · stylisé · vérifier la licence du pack'},
 {name:'Poly Haven',url:'https://polyhaven.com/',desc:'Modèles 3D, textures et HDRI de haute qualité pour décors et éclairage.',tags:'CC0 annoncé · modèles · textures · HDRI'},
 {name:'ambientCG',url:'https://ambientcg.com/',desc:'Matériaux PBR, surfaces, sols, murs et textures pour rendre les scènes réalistes.',tags:'CC0 annoncé · matériaux · textures'},
 {name:'Sketchfab — modèles téléchargeables',url:'https://sketchfab.com/search?features=downloadable&type=models',desc:'Catalogue très vaste : humains, animaux, véhicules, architecture et objets. Filtrer par licence et format GLB/glTF.',tags:'Très vaste · licences variables'},
 {name:'OpenGameArt',url:'https://opengameart.org/',desc:'Objets, personnages, décors, sprites et ressources audio pour projets créatifs.',tags:'2D + 3D · licences variables'},
 {name:'Mixamo',url:'https://www.mixamo.com/',desc:'Personnages et animations humanoïdes prêts à l’emploi. Compte Adobe requis ; conditions d’utilisation à vérifier.',tags:'Personnages riggés · animations'},
 {name:'CGTrader — Free 3D',url:'https://www.cgtrader.com/free-3d-models',desc:'Catalogue gratuit très varié, avec qualité et conditions différentes selon les auteurs.',tags:'Gratuit selon les fiches · licences variables'},
 {name:'Free3D',url:'https://free3d.com/',desc:'Modèles de véhicules, architecture, personnages, objets et scènes.',tags:'Catalogue général · licences variables'}
]
export default function ModelLibrary({onLoad}:{onLoad:(url:string,name:string)=>void}){
 const [category,setCategory]=useState('humains')
 const [query,setQuery]=useState('')
 const [models,setModels]=useState<LibraryModel[]>([])
 const [total,setTotal]=useState(0)
 const [loading,setLoading]=useState(false)
 const [error,setError]=useState('')
 const [license,setLicense]=useState('')
 const [showSources,setShowSources]=useState(true)
 const selected=categories.find(c=>c.id===category)!
 useEffect(()=>{let alive=true;const term=query.trim()||selected.query;setLoading(true);setError('');fetch('https://mint.gg/free-3d-models/search.json?q='+encodeURIComponent(term)).then(r=>{if(!r.ok)throw new Error('Catalogue distant indisponible ('+r.status+')');return r.json()}).then((data:SearchResponse)=>{if(!alive)return;setModels((data.models||[]).filter(m=>m.glbUrl||m.downloadUrl).slice(0,16));setTotal(data.total||0);setLicense(data.license?.name||'Licence à vérifier sur chaque fiche');}).catch(()=>{if(alive){setModels([]);setError('La recherche intégrée Mint ne répond pas actuellement. Utilisez les catalogues vérifiés ci-dessous : la disponibilité et les formats varient selon les sites.')}}).finally(()=>{if(alive)setLoading(false)});return()=>{alive=false}},[category,query])
 function searchFor(term:string){setQuery(term)}
 return <section className="model-library">
  <div className="model-library-head"><div><b>Bibliothèque universelle de ressources 3D</b><small>Personnages, créatures, véhicules, architecture, paysages, objets et accessoires.</small></div><button type="button" onClick={()=>setShowSources(v=>!v)}>{showSources?'Masquer les catalogues':'Voir les catalogues gratuits'}</button></div>
  <div className="model-library-search"><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Rechercher : lion, voiture sportive, rue africaine, château…"/><button type="button" onClick={()=>setQuery('')}>Effacer</button></div>
  <div className="model-library-categories">{categories.map(c=><button type="button" key={c.id} className={category===c.id?'active':''} onClick={()=>{setCategory(c.id);setQuery('')}}>{c.label}</button>)}</div>
  <div className="model-library-suggestions"><b>Recherches rapides — {selected.label}</b><div>{selected.suggestions.map(term=><button type="button" key={term} onClick={()=>searchFor(term)}>{term}</button>)}</div></div>
  <div className="model-library-meta">{loading?'Recherche dans le catalogue intégré…':error?'Catalogue intégré indisponible':models.length+' modèles affichés · '+total+' résultat(s) · '+(license||'Licence à vérifier sur chaque fiche')}</div>
  {error&&<div className="model-library-warning">{error}</div>}
  {!loading&&!error&&models.length===0&&<div className="video-3d-empty">Aucun modèle GLB trouvé ici pour cette recherche. Essayez un terme voisin ou ouvrez un catalogue ci-dessous.</div>}
  <div className="model-library-grid">{models.map((m,i)=><article className="model-library-card" key={m.pageUrl||m.name+i}>
   {m.previewImageUrl?<img src={m.previewImageUrl} alt={m.name} loading="lazy"/>:<div className="model-library-no-image">◇ 3D</div>}
   <b>{m.name}</b><small>{m.category}{m.triangles?' · '+m.triangles.toLocaleString('fr-FR')+' triangles':''}</small>
   <div className="model-library-actions"><button type="button" onClick={()=>onLoad(m.glbUrl||m.downloadUrl!,m.name)}>Charger dans l’atelier</button><a href={m.pageUrl} target="_blank" rel="noreferrer">Détails & licence</a></div>
  </article>)}</div>
  {showSources&&<div className="model-library-sources"><div className="model-library-source-heading"><div><b>Catalogues externes de ressources</b><small>Ouvre les bibliothèques pour trouver davantage de modèles. Les sites externes ne sont pas intégrés ni contrôlés par KENNETH AI.</small></div></div><div className="model-library-source-grid">{sources.map(source=><article key={source.name}><b>{source.name}</b><p>{source.desc}</p><small>{source.tags}</small><a href={source.url} target="_blank" rel="noreferrer">Explorer le catalogue ↗</a></article>)}</div></div>}
  <p className="model-library-foot">Important : gratuit ne signifie pas automatiquement libre de droits. Vérifiez la licence de chaque fichier, l’autorisation commerciale, l’attribution et les restrictions avant publication. Pour les appareils avec 6 Go de RAM, privilégiez les modèles low-poly, les textures 1K–2K et les fichiers GLB légers ; évitez les scènes complètes très lourdes.</p>
 </section>
}
