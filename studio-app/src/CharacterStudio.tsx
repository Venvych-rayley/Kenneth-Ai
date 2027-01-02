import { useEffect, useRef, useState } from 'react'

type CharacterShape={height:number;build:number;shoulders:number;waist:number;head:number;arms:number;legs:number;chest:number;hips:number;neck:number;jaw:number;nose:number;eyes:number;hands:number;feet:number;cheeks:number;eyeSpacing:number;eyeDepth:number;brow:number;lips:number;mouth:number;ears:number;chin:number}
const DEFAULT_SHAPE:CharacterShape={height:100,build:50,shoulders:50,waist:50,head:50,arms:50,legs:50,chest:50,hips:50,neck:50,jaw:50,nose:50,eyes:50,hands:50,feet:50,cheeks:50,eyeSpacing:50,eyeDepth:50,brow:50,lips:50,mouth:50,ears:50,chin:50}
type CharacterStyle={skin:string;outfit:string;hair:string;hairStyle:'short'|'long'|'afro'|'curly'|'braids'|'mohawk'|'bun'|'bald'|'dreadlocks'|'ponytail'|'wavy';outfitStyle:'casual'|'formal'|'uniform'|'armor'|'scifi'|'fantasy';archetype:'human'|'elf'|'orc'|'alien'|'android'|'hero';skinRoughness?:number;freckles?:number;wrinkles?:number;scar?:number;beard?:'none'|'stubble'|'short'|'full';hairLength?:number;hairDensity?:number;hairPart?:'center'|'left'|'right'|'none';accent?:string;shoeColor?:string;garment?:'shirt'|'jacket'|'coat'|'dress'|'robe';cape?:boolean;gloves?:boolean;beltPouch?:boolean}
type MorphControl={name:string;value:number}
type BoneControl={name:string;label:string}
type BonePose={x:number;y:number;z:number}
const DEFAULT_REALISTIC_MODEL='https://grab3d.com/dl/man-base-character-rigged/man-base-character-rigged.glb'
type ActorProfile={id:string;name:string;role:string;description:string;shape:CharacterShape;style:CharacterStyle;modelName:string;modelBlob?:Blob;updatedAt:number}
const ACTOR_DB='kenneth-human-engine';const ACTOR_STORE='actors'
function openActorDB():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{const r=indexedDB.open(ACTOR_DB,1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains(ACTOR_STORE))r.result.createObjectStore(ACTOR_STORE,{keyPath:'id'})};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
async function readActors():Promise<ActorProfile[]>{const db=await openActorDB();return new Promise((resolve,reject)=>{const r=db.transaction(ACTOR_STORE,'readonly').objectStore(ACTOR_STORE).getAll();r.onsuccess=()=>{db.close();resolve((r.result as ActorProfile[]).sort((a,b)=>b.updatedAt-a.updatedAt))};r.onerror=()=>{db.close();reject(r.error)}})}
async function putActor(actor:ActorProfile):Promise<void>{const db=await openActorDB();return new Promise((resolve,reject)=>{const tx=db.transaction(ACTOR_STORE,'readwrite');tx.objectStore(ACTOR_STORE).put(actor);tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>{db.close();reject(tx.error)}})}
async function deleteActor(id:string):Promise<void>{const db=await openActorDB();return new Promise((resolve,reject)=>{const tx=db.transaction(ACTOR_STORE,'readwrite');tx.objectStore(ACTOR_STORE).delete(id);tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>{db.close();reject(tx.error)}})}
type Runtime={update:(shape:CharacterShape,style:CharacterStyle)=>void;loadModel:(url:string,onMorphs:(items:MorphControl[])=>void)=>void;setMorph:(name:string,value:number)=>void;setBone:(name:string,axis:'x'|'y'|'z',value:number,mirror:boolean)=>void;play:(index:number)=>void;dispose:()=>void}

export default function CharacterStudio(){
  const host=useRef<HTMLDivElement>(null)
  const runtime=useRef<Runtime|null>(null)
  const fileInput=useRef<HTMLInputElement>(null)
  const [modelName,setModelName]=useState('')
  const [modelBlob,setModelBlob]=useState<Blob|undefined>(undefined)
  const [actorName,setActorName]=useState('')
  const [actorRole,setActorRole]=useState('Personnage principal')
  const [actorDescription,setActorDescription]=useState('')
  const [actors,setActors]=useState<ActorProfile[]>([])
  const [actorBusy,setActorBusy]=useState(false)
  const [modelUrl,setModelUrl]=useState('')
  const [animationNames,setAnimationNames]=useState<string[]>([])
  const [morphControls,setMorphControls]=useState<MorphControl[]>([])
  const [bones,setBones]=useState<BoneControl[]>([])
  const [selectedBone,setSelectedBone]=useState('')
  const [bonePose,setBonePose]=useState<BonePose>({x:0,y:0,z:0})
  const [mirrorPose,setMirrorPose]=useState(true)
  const [selectedAnimation,setSelectedAnimation]=useState(-1)
  const [shape,setShape]=useState<CharacterShape>(DEFAULT_SHAPE)
  const [style,setStyle]=useState<CharacterStyle>({skin:'#b98262',outfit:'#273b66',hair:'#20202a',hairStyle:'short',outfitStyle:'casual',archetype:'human'})
  const [status,setStatus]=useState('Préparation du studio 3D…')
  const [tab,setTab]=useState<'body'|'face'|'clothes'|'pose'>('body')
  useEffect(()=>{readActors().then(setActors).catch(()=>setStatus('Bibliothèque locale indisponible.'))},[])
  useEffect(()=>{
    let cancelled=false
    const start=async()=>{
      try{
        const THREE_URL='https://esm.sh/three@0.180.0'
        const CONTROLS_URL='https://esm.sh/three@0.180.0/examples/jsm/controls/OrbitControls.js'
        const GLTF_LOADER_URL='https://esm.sh/three@0.180.0/examples/jsm/loaders/GLTFLoader.js'
        const THREE:any=await import(/* @vite-ignore */ THREE_URL)
        const controlsModule:any=await import(/* @vite-ignore */ CONTROLS_URL)
        const loaderModule:any=await import(/* @vite-ignore */ GLTF_LOADER_URL)
        if(cancelled||!host.current)return
        const root=host.current
        const scene=new THREE.Scene();scene.background=new THREE.Color('#101a2b')
        const camera=new THREE.PerspectiveCamera(34,root.clientWidth/390,.1,100);camera.position.set(0,1.35,5.8)
        const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.6));renderer.setSize(root.clientWidth,390);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;root.replaceChildren(renderer.domElement)
        const orbit=new controlsModule.OrbitControls(camera,renderer.domElement);orbit.target.set(0,1.15,0);orbit.enableDamping=true;orbit.minDistance=2.7;orbit.maxDistance=9;orbit.maxPolarAngle=Math.PI*.92
        scene.add(new THREE.HemisphereLight(0xc9ddff,0x293044,2))
        const key=new THREE.DirectionalLight(0xffe3c5,3.2);key.position.set(3,5,4);key.castShadow=true;scene.add(key)
        const rim=new THREE.DirectionalLight(0x6c9dff,2.1);rim.position.set(-4,3,-3);scene.add(rim)
        const floor=new THREE.Mesh(new THREE.CircleGeometry(3.2,64),new THREE.MeshStandardMaterial({color:'#1a2638',roughness:.9}));floor.rotation.x=-Math.PI/2;floor.position.y=-.03;floor.receiveShadow=true;scene.add(floor)
        const character=new THREE.Group();scene.add(character)
        const imported=new THREE.Group();scene.add(imported);imported.visible=false
        let mixer:any=null,actions:any[]=[]
        const morphMeshes:any[]=[]
        const boneMap=new Map<string,any>()
        const importedMaterials:{material:any;kind:'skin'|'hair'|'outfit'}[]=[]
        const loadModel=(modelUrl:string,onMorphs:(items:MorphControl[])=>void)=>{
          const loader=new loaderModule.GLTFLoader()
          loader.load(modelUrl,(gltf:any)=>{
            imported.clear();if(mixer)mixer.stopAllAction();actions=[];mixer=null
            const model=gltf.scene
            const box=new THREE.Box3().setFromObject(model),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3())
            model.position.sub(center);const max=Math.max(size.x,size.y,size.z)||1;model.scale.setScalar(2.35/max);model.position.y=1.15
            morphMeshes.length=0;boneMap.clear();importedMaterials.length=0
            const morphMap=new Map<string,number>()
            model.traverse((o:any)=>{
              if(o.isBone)boneMap.set(o.name,o)
              if(o.isMesh){
                o.castShadow=true;o.receiveShadow=true
                if(o.material){
                  o.material=Array.isArray(o.material)?o.material.map((m:any)=>m.clone()):o.material.clone()
                  const materials=Array.isArray(o.material)?o.material:[o.material]
                  materials.forEach((mat:any)=>{
                    const key=(String(mat.name||'')+' '+String(o.name||'')).toLowerCase()
                    const kind=/hair|brow|beard|lash/.test(key)?'hair':/skin|body|face|head|hand|arm|leg/.test(key)?'skin':/cloth|shirt|pant|dress|coat|jacket|suit|armor|outfit|fabric/.test(key)?'outfit':null
                    if(kind){mat.userData.kenOriginalColor=mat.color?.clone?.();importedMaterials.push({material:mat,kind})}
                  })
                }
                if(o.morphTargetDictionary&&o.morphTargetInfluences){morphMeshes.push(o);Object.keys(o.morphTargetDictionary).forEach((name:string)=>morphMap.set(name,0))}
              }
            })
            onMorphs(Array.from(morphMap.keys()).sort().map(name=>({name,value:0})))
            const boneItems=Array.from(boneMap.keys()).sort().map(name=>({name,label:name.replace(/([a-z])([A-Z])/g,'$1 $2')}))
            setBones(boneItems);setSelectedBone(boneItems[0]?.name||'');setBonePose({x:0,y:0,z:0})
            imported.add(model);imported.visible=true;character.visible=false
            if(gltf.animations?.length){mixer=new THREE.AnimationMixer(model);actions=gltf.animations.map((clip:any)=>mixer.clipAction(clip));actions.forEach((a:any)=>a.play());setAnimationNames(gltf.animations.map((clip:any)=>clip.name||'Animation'));setSelectedAnimation(0)}
            else{setAnimationNames([]);setSelectedAnimation(-1)}
            setStatus('Personnage 3D importé · matériaux et textures du modèle conservés')
          },undefined,()=>setStatus('Impossible de charger ce modèle. Préférez un fichier GLB autonome avec textures intégrées.'))
        }
        const mats:any={}
        const material=(name:string,color:string,roughness=.72)=>{if(!mats[name])mats[name]=new THREE.MeshStandardMaterial({color,roughness});return mats[name]}
        const sphere=(parent:any,name:string,pos:number[],scale:number[],mat:any)=>{const m=new THREE.Mesh(new THREE.SphereGeometry(1,32,24),mat);m.name=name;m.position.set(...pos);m.scale.set(...scale);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m}
        const capsule=(parent:any,name:string,a:number[],b:number[],radius:number,mat:any)=>{const av=new THREE.Vector3(...a),bv=new THREE.Vector3(...b),d=new THREE.Vector3().subVectors(bv,av);const m=new THREE.Mesh(new THREE.CapsuleGeometry(radius,Math.max(.01,d.length()-radius*2),8,16),mat);m.name=name;m.position.copy(av).add(bv).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());m.castShadow=true;parent.add(m);return m}
        const build=(s:CharacterShape,st:CharacterStyle)=>{
          character.clear()
          const skin=material('skin',st.skin,st.skinRoughness??.6),cloth=material('cloth',st.outfit,.82),hair=material('hair',st.hair,.5),dark=material('detail','#171b26',.4),shoe=material('shoe',st.shoeColor??'#171a22',.7),accent=material('garment-accent',st.accent??'#d2b36c',.58)
          const h=s.height/100,bulk=.82+s.build/250,shoulder=.78+s.shoulders/160,waist=.72+s.waist/180,head=.88+s.head/250,limb=.85+s.arms/300,leg=.85+s.legs/300,chest=.78+s.chest/170,hips=.78+s.hips/170,neck=.78+s.neck/170,jaw=.82+s.jaw/180,nose=.75+s.nose/180,eyes=.8+s.eyes/160,hands=.8+s.hands/180,feet=.8+s.feet/180,cheeks=.8+s.cheeks/160,eyeSpacing=.8+s.eyeSpacing/180,eyeDepth=.8+s.eyeDepth/180,brow=.8+s.brow/180,lips=.7+s.lips/150,mouth=.8+s.mouth/160,ears=.8+s.ears/180,chin=.8+s.chin/180
          const y= h
          sphere(character,'pelvis',[0,1.02*y,0],[.30*hips*waist*bulk,.25*bulk,.19*hips*bulk],cloth)
          sphere(character,'torso',[0,1.42*y,0],[.39*shoulder*bulk,.52*y,.22*bulk],cloth)
          sphere(character,'chest',[0,1.58*y,.015],[.40*shoulder*chest*bulk,.30*y,.23*chest*bulk],cloth)
          capsule(character,'neck',[0,1.76*y,0],[0,1.91*y,0],.085*neck,skin)
          sphere(character,'head',[0,2.08*y,0],[.205*head,.265*head,.19*head],skin)
          sphere(character,'jaw',[0,1.99*y,.035],[.155*head*jaw,.105*head*chin,.165*head],skin)
          for(const side of [-1,1])sphere(character,'cheek',[side*.125*head,2.025*y,.125*head],[.075*head*cheeks,.065*head*cheeks,.055*head],skin)
          capsule(character,'nose-bridge',[0,2.105*y,.16*head],[0,2.015*y,.215*head],.025*nose,skin)
          sphere(character,'nose-tip',[0,2.015*y,.215*head],[.035*nose,.026*nose,.035*nose],skin)
          for(const side of [-1,1])sphere(character,'nostril',[side*.018*nose,2.005*y,.235*head],[.009,.006,.008],material('nostril','#593b35',.9))
          sphere(character,'mouth',[0,1.985*y,.184*head],[.055*head*mouth,.012*head*lips,.012],material('mouth','#633b36',.5))
          const detailMat=(name:string,color:string,roughness=.85)=>{const mat=new THREE.MeshStandardMaterial({color,roughness});mat.name=name;return mat}
          const freckleMat=detailMat('freckles','#8b5140'),wrinkleMat=detailMat('wrinkles','#795449'),scarMat=detailMat('scar','#b77d70')
          if((st.freckles??0)>0){for(let i=0;i<18;i++){const x=((i%6)-2.5)*.022*head,z=.194*head+Math.sin(i*2.4)*.002;const yy=(2.035+Math.floor(i/6)*.018)*y;sphere(character,'freckle-'+i,[x,yy,z],[.003+(st.freckles??0)*.000045,.003+(st.freckles??0)*.00004,.002],freckleMat)}}
          if((st.wrinkles??0)>0){for(const side of [-1,1]){capsule(character,'forehead-line',[side*.025*head,2.19*y,.17*head],[side*.105*head,2.19*y,.16*head],.0015+(st.wrinkles??0)*.000035,wrinkleMat);capsule(character,'eye-line',[side*.10*head,2.075*y,.175*head],[side*.145*head,2.065*y,.15*head],.001+(st.wrinkles??0)*.00003,wrinkleMat)}}
          if((st.scar??0)>0)capsule(character,'facial-scar',[.035*head,2.13*y,.185*head],[.12*head,2.045*y,.17*head],.0015+(st.scar??0)*.00004,scarMat)
          if(st.beard&&st.beard!=='none'){const beardMat=detailMat('beard',st.hair,.95);sphere(character,'beard-chin',[0,1.965*y,.14*head],[.12*head,.065*head,.065*head],beardMat);if(st.beard==='short'||st.beard==='full')for(const side of [-1,1])sphere(character,'beard-cheek',[side*.105*head,2.005*y,.105*head],[.055*head,.045*head,.045*head],beardMat);if(st.beard==='full')capsule(character,'beard-neck',[0,1.96*y,.08*head],[0,1.84*y,.05*head],.055*head,beardMat)}
          sphere(character,'upper-lip',[0,1.992*y,.191*head],[.052*head*mouth,.009*head*lips,.014],material('lip','#985d58',.65))
          sphere(character,'lower-lip',[0,1.976*y,.191*head],[.048*head*mouth,.010*head*lips,.014],material('lip','#a76a64',.65))
          const hairLength=.55+(st.hairLength??55)/100*1.25,hairDensity=.55+(st.hairDensity??55)/100
          const capY=st.hairStyle==='afro'? .20:st.hairStyle==='mohawk'?.10:.14
          sphere(character,'haircap',[0,2.25*y,-.005],[.215*head,capY*head,.20*head],hair)
          if(st.hairStyle!=='bald'){
            const longStyles=['long','braids','dreadlocks','ponytail','wavy']
            sphere(character,'fringe',[st.hairPart==='left'?.035:st.hairPart==='right'?-.035:0,2.20*y,.145*head],[.19*head,.075*head,.07*head],hair)
            if(longStyles.includes(st.hairStyle)){
              for(const side of [-1,1]){
                const strands=st.hairStyle==='braids'?4:st.hairStyle==='dreadlocks'?5:Math.max(2,Math.round(3*hairDensity))
                for(let n=0;n<strands;n++){
                  const offset=(n-(strands-1)/2)*.025*head
                  const endY=2.20*y-(.32*hairLength*y)
                  const endZ=st.hairStyle==='ponytail'?.02:-.035
                  capsule(character,st.hairStyle+'-strand-'+side+'-'+n,[side*(.16*head+Math.abs(offset)),2.20*y,-.015],[side*(st.hairStyle==='ponytail'?.10:.20)*head+offset,endY,endZ],(st.hairStyle==='braids'?.018:st.hairStyle==='dreadlocks'?.025:.045)*head*hairDensity,hair)
                }
              }
            }
            if(st.hairStyle==='ponytail'){capsule(character,'ponytail',[0,2.24*y,-.15],[0,2.24*y-.48*hairLength*y,-.28],.055*head,hair);sphere(character,'ponytail-tie',[0,2.19*y,-.18],[.07*head,.025*head,.04*head],dark)}
            if(st.hairStyle==='afro'||st.hairStyle==='curly'||st.hairStyle==='wavy'){
              const count=Math.round(13*hairDensity)
              for(let n=0;n<count;n++){const a=n*Math.PI*2/count;const radius=st.hairStyle==='afro'?.19:st.hairStyle==='wavy'?.17:.17; sphere(character,st.hairStyle+'-curl-'+n,[Math.cos(a)*radius*head,2.27*y+Math.sin(a*2)*.025,Math.sin(a)*.14*head],[.065*head,.065*head,.065*head],hair)}
            }
            if(st.hairStyle==='mohawk')capsule(character,'mohawk',[0,2.30*y,-.02],[0,2.49*y,-.02],.055*head,hair)
            if(st.hairStyle==='bun'||st.hairStyle==='ponytail')sphere(character,'hair-bun',[0,2.38*y,-.16],[.12*head,.12*head,.12*head],hair)
            if(st.hairPart&&st.hairPart!=='none'){const x=st.hairPart==='left'?.045:-.045;capsule(character,'hair-part',[x,2.28*y,.09],[x,2.28*y,-.08],.003*head,dark)}
          }
          for(const side of [-1,1]){
            sphere(character,'ear',[side*.205*head*ears,2.08*y,0],[.045*ears,.075*ears,.035*ears],skin)
            sphere(character,'ear-inner',[side*.226*head*ears,2.08*y,.022],[.018*ears,.039*ears,.012],material('ear-inner','#8c554a',.8));if(st.archetype==='elf')capsule(character,'elf-ear',[side*.20*head,2.10*y,0],[side*.36*head,2.14*y,0],.035,skin);if(st.archetype==='orc')capsule(character,'orc-tusk',[side*.09*head,1.99*y,.17],[side*.11*head,2.10*y,.18],.025,material('tusk','#e6dfc9',.4));if(st.archetype==='alien')sphere(character,'alien-eye',[side*.08*head,2.12*y,.17*head],[.055,.025,.02],material('alien-eye','#202d39',.3))
            sphere(character,'eye-white',[side*.082*head*eyeSpacing,2.105*y,.17*head*eyeDepth],[.034*eyes,.023*eyes,.014],material('eye-white','#eee9df',.25))
            sphere(character,'eye',[side*.082*head*eyeSpacing,2.105*y,.184*head*eyeDepth],[.015*eyes,.015*eyes,.009],dark)
            sphere(character,'brow-ridge',[side*.082*head*eyeSpacing,2.145*y,.17*head],[.052*head,.012*brow,.025],skin)
            capsule(character,'eyebrow',[side*.045*head*eyeSpacing,2.15*y,.175*head],[side*.12*head*eyeSpacing,2.15*y,.17*head],.012*brow*head,dark)
            sphere(character,'shoulder',[side*.43*shoulder*bulk,1.66*y,0],[.16*limb,.17*limb,.16*limb],cloth)
            capsule(character,'upper-arm',[side*.46*shoulder*bulk,1.62*y,0],[side*.78*shoulder*limb,1.35*y,0],.105*limb,cloth)
            sphere(character,'elbow',[side*.78*shoulder*limb,1.35*y,0],[.095,.095,.095],skin)
            capsule(character,'forearm',[side*.78*shoulder*limb,1.35*y,0],[side*1.00*shoulder*limb,1.10*y,.015],.085*limb,skin)
            sphere(character,'hand',[side*1.025*shoulder*limb,1.04*y,.015],[.075*hands,.11*hands,.055*hands],skin)
            sphere(character,'hip',[side*.17*waist*bulk,.93*y,0],[.16*bulk,.20*y,.17*bulk],cloth)
            capsule(character,'thigh',[side*.17*waist*bulk,.88*y,0],[side*.19*leg,.48*y,0],.13*leg,cloth)
            sphere(character,'knee',[side*.19*leg,.46*y,0],[.12,.12,.12],skin)
            capsule(character,'shin',[side*.19*leg,.43*y,0],[side*.20*leg,.10*y,.015],.09*leg,skin)
            sphere(character,'boot',[side*.20*leg,.07*y,.07],[.12*feet,.075*feet,.22*feet],shoe)
          }
          // KENNETH CLOTHING ENGINE: layered procedural garment options
          if(st.garment==='jacket'||st.garment==='coat'){
            sphere(character,'jacket-front',[0,1.43*y,.205],[.31*shoulder*bulk,.43*y,.045],cloth)
            capsule(character,'jacket-left-lapel',[-.13,1.77*y,.235],[0,1.49*y,.255],.025,accent)
            capsule(character,'jacket-right-lapel',[.13,1.77*y,.235],[0,1.49*y,.255],.025,accent)
            for(let n=0;n<3;n++)sphere(character,'jacket-button-'+n,[.025,1.58*y-n*.10,.258],[.012,.012,.008],accent)
          }
          if(st.garment==='coat'||st.garment==='robe'){
            for(const side of [-1,1])capsule(character,'coat-panel-'+side,[side*.22,1.42*y,-.01],[side*.24,.82*y,-.01],.075*bulk,cloth)
          }
          if(st.garment==='dress'){
            const dressMat=material('dress',st.outfit,.75)
            sphere(character,'dress-skirt',[0,.99*y,0],[.37*hips*bulk,.40*y,.24*bulk],dressMat)
            for(const side of [-1,1])capsule(character,'dress-strap-'+side,[side*.20,1.76*y,.01],[side*.16,1.52*y,.04],.025,dressMat)
          }
          if(st.cape){const capeMat=material('cape',st.accent??st.outfit,.72);sphere(character,'cape',[0,1.36*y,-.22],[.34*shoulder*bulk,.62*y,.055],capeMat);for(const side of [-1,1])sphere(character,'cape-clasp-'+side,[side*.16,1.75*y,.05],[.035,.035,.025],accent)}
          if(st.gloves){for(const side of [-1,1])sphere(character,'glove-'+side,[side*1.025*shoulder*limb,1.04*y,.015],[.078*hands,.11*hands,.058*hands],cloth)}
          if(st.beltPouch)sphere(character,'belt-pouch',[.25,1.10*y,.12],[.075,.09,.06],accent)
                    // subtle seams and belt
          sphere(character,'belt',[0,1.10*y,.005],[.29*waist*bulk,.045,.205],dark)
          if(st.outfitStyle==='formal'){capsule(character,'tie',[0,1.70*y,.22],[0,1.27*y,.22],.035,material('tie','#a52d35',.5))}if(st.outfitStyle==='armor'||st.outfitStyle==='fantasy'){for(const side of [-1,1])sphere(character,'armor-shoulder',[side*.43*shoulder*bulk,1.67*y,.015],[.19,.13,.20],material('armor','#9da9b9',.34));sphere(character,'chest-armor',[0,1.48*y,.22],[.27,.28,.07],material('armor-chest','#8d9bab',.3))}if(st.outfitStyle==='scifi'||st.archetype==='android'){sphere(character,'reactor',[0,1.48*y,.285],[.075,.075,.025],material('reactor','#40c8ff',.25))}if(st.archetype==='orc'||st.archetype==='hero'){for(const side of [-1,1])capsule(character,'horn',[side*.13,2.25*y,-.02],[side*.20,2.43*y,-.02],.045,material('horn','#ded6c3',.45))}
          character.position.y=-.03
        }
        build(DEFAULT_SHAPE,{skin:'#b98262',outfit:'#273b66',hair:'#20202a',hairStyle:'short',outfitStyle:'casual',archetype:'human'})
        let frame=0
        const clock=new THREE.Clock();const animate=()=>{if(cancelled)return;frame=requestAnimationFrame(animate);const delta=clock.getDelta();if(mixer)mixer.update(delta);orbit.update();renderer.render(scene,camera)}
        animate()
        const resize=()=>{if(!host.current)return;const w=host.current.clientWidth;camera.aspect=w/390;camera.updateProjectionMatrix();renderer.setSize(w,390)}
        window.addEventListener('resize',resize)
        runtime.current={update:(s,st)=>{if(imported.visible){imported.scale.setScalar(s.height/100);importedMaterials.forEach(({material,kind})=>{const color=kind==='skin'?st.skin:kind==='hair'?st.hair:st.outfit;if(material.color)material.color.set(color)});return}build(s,st)},loadModel,setMorph:(name,value)=>{morphMeshes.forEach((mesh:any)=>{const i=mesh.morphTargetDictionary?.[name];if(i!==undefined&&mesh.morphTargetInfluences)mesh.morphTargetInfluences[i]=value})},setBone:(name,axis,value,mirror)=>{const apply=(boneName:string)=>{const bone=boneMap.get(boneName);if(bone)bone.rotation[axis]=value*Math.PI/180};apply(name);if(mirror){const other=name.replace(/Left/g,'__SIDE__').replace(/Right/g,'Left').replace(/__SIDE__/g,'Right').replace(/left/g,'__side__').replace(/right/g,'left').replace(/__side__/g,'right');if(other!==name)apply(other)}if(mixer)mixer.stopAllAction()},play:(index)=>{if(!actions.length)return;actions.forEach((a:any)=>a.stop());if(index>=0&&actions[index])actions[index].reset().play()},dispose:()=>{cancelAnimationFrame(frame);window.removeEventListener('resize',resize);orbit.dispose();renderer.dispose();root.replaceChildren()}}
        setModelName('Man Base Mesh · haute définition (CC0)');setStatus('Chargement du personnage humain haute définition…');loadModel(DEFAULT_REALISTIC_MODEL,setMorphControls)
      }catch(e){setStatus('Le moteur 3D ne se charge pas. Vérifiez la connexion internet puis rechargez le studio.')}
    }
    start()
    return()=>{cancelled=true;runtime.current?.dispose();runtime.current=null}
  },[])
  useEffect(()=>{runtime.current?.update(shape,style)},[shape,style])
  useEffect(()=>{if(modelUrl){setMorphControls([]);runtime.current?.loadModel(modelUrl,setMorphControls)}},[modelUrl])
  useEffect(()=>{morphControls.forEach(m=>runtime.current?.setMorph(m.name,m.value))},[morphControls])
  useEffect(()=>{if(selectedBone){runtime.current?.setBone(selectedBone,'x',bonePose.x,mirrorPose);runtime.current?.setBone(selectedBone,'y',bonePose.y,mirrorPose);runtime.current?.setBone(selectedBone,'z',bonePose.z,mirrorPose)}},[selectedBone,bonePose,mirrorPose])
  useEffect(()=>()=>{if(modelUrl)URL.revokeObjectURL(modelUrl)},[modelUrl])
  useEffect(()=>{runtime.current?.play(selectedAnimation)},[selectedAnimation])
  const applyPreset=(preset:'cinema'|'guardian'|'elf'|'orc'|'alien'|'android')=>{const presets:Record<typeof preset,{shape:Partial<CharacterShape>;style:CharacterStyle}>={cinema:{shape:{height:100,build:48,shoulders:50,waist:45,head:48,arms:48,legs:50},style:{skin:'#9a654a',outfit:'#24364e',hair:'#211a17',hairStyle:'short',outfitStyle:'formal',archetype:'human'}},guardian:{shape:{height:108,build:78,shoulders:82,waist:60,head:48,arms:80,legs:76},style:{skin:'#70442f',outfit:'#3c4b58',hair:'#171717',hairStyle:'short',outfitStyle:'armor',archetype:'hero'}},elf:{shape:{height:105,build:42,shoulders:45,waist:42,head:48,arms:44,legs:52},style:{skin:'#d1a17d',outfit:'#315d48',hair:'#d2b17b',hairStyle:'long',outfitStyle:'fantasy',archetype:'elf'}},orc:{shape:{height:112,build:92,shoulders:95,waist:82,head:58,arms:92,legs:86},style:{skin:'#66804a',outfit:'#3d4038',hair:'#26231d',hairStyle:'mohawk',outfitStyle:'armor',archetype:'orc'}},alien:{shape:{height:108,build:40,shoulders:42,waist:40,head:80,arms:48,legs:56},style:{skin:'#7e9e9b',outfit:'#202e3e',hair:'#18242a',hairStyle:'bald',outfitStyle:'scifi',archetype:'alien'}},android:{shape:{height:100,build:58,shoulders:58,waist:48,head:50,arms:58,legs:58},style:{skin:'#a8b5c3',outfit:'#394b62',hair:'#28384b',hairStyle:'short',outfitStyle:'scifi',archetype:'android'}}};setShape({...DEFAULT_SHAPE,...presets[preset].shape});setStyle(presets[preset].style);setTab('clothes')}
  const slider=(key:keyof CharacterShape,label:string,min=0,max=100)=><label className="character-slider">{label}<b>{shape[key]}%</b><input type="range" min={min} max={max} value={shape[key]} onChange={e=>setShape(p=>({...p,[key]:+e.target.value}))}/></label>
  return <section className="character-studio">
    <header className="character-studio-head"><div><b>✧ KENNETH CHARACTER STUDIO</b><small>Atelier de création de personnages 3D</small></div><span>3D · interactif</span></header>
    <div ref={host} className="character-viewport" aria-label="Personnage humain 3D manipulable"/>
    <div className="character-import"><div><b>Base humanoïde procédurale et modèles importés</b><small>Le mannequin intégré est une base de prévisualisation ; le réalisme dépend du modèle 3D importé</small></div><input ref={fileInput} hidden type="file" accept=".glb,.gltf,model/gltf-binary,model/gltf+json" onChange={e=>{const f=e.currentTarget.files?.[0];if(f){if(modelUrl)URL.revokeObjectURL(modelUrl);setModelName(f.name);setModelBlob(f);setModelUrl(URL.createObjectURL(f));setStatus('Chargement du personnage détaillé…')}e.currentTarget.value=''}}/><button type="button" onClick={()=>fileInput.current?.click()}>Importer personnage 3D</button>{modelName&&<small>{modelName}</small>}<button type="button" className="character-secondary" onClick={()=>{if(modelUrl)URL.revokeObjectURL(modelUrl);setModelBlob(undefined);setModelUrl('');setModelName('Man Base Mesh · modèle distant');setMorphControls([]);setBones([]);setSelectedBone('');setBonePose({x:0,y:0,z:0});setAnimationNames([]);setSelectedAnimation(-1);setStatus('Rechargement du personnage haute définition…');runtime.current?.loadModel(DEFAULT_REALISTIC_MODEL,setMorphControls)}}>Recharger le modèle réaliste</button></div>
    {animationNames.length>0&&<label className="character-slider">Animation intégrée au modèle<select value={selectedAnimation} onChange={e=>setSelectedAnimation(+e.target.value)}>{animationNames.map((n,i)=><option key={i} value={i}>{n}</option>)}</select></label>}
    <section className="character-presets" style={{display:"grid",gap:10}}>
      <b>Identité et bibliothèque des acteurs</b>
      <label className="character-slider">Nom de l’acteur<input value={actorName} onChange={e=>setActorName(e.target.value)} placeholder="Ex. Malik" maxLength={60}/></label>
      <label className="character-slider">Rôle<select value={actorRole} onChange={e=>setActorRole(e.target.value)}><option>Personnage principal</option><option>Antagoniste</option><option>Personnage secondaire</option><option>Allié</option><option>Figurant</option><option>Créature</option></select></label>
      <label className="character-slider">Description et notes<textarea value={actorDescription} onChange={e=>setActorDescription(e.target.value)} rows={2} placeholder="Traits distinctifs et continuité visuelle…"/></label>
      <button type="button" disabled={!actorName.trim()||actorBusy} onClick={async()=>{setActorBusy(true);try{await putActor({id:crypto.randomUUID(),name:actorName.trim(),role:actorRole,description:actorDescription,shape:{...shape},style:{...style},modelName,modelBlob,updatedAt:Date.now()});setActors(await readActors());setStatus("Acteur enregistré sur cet appareil.")}catch{setStatus("Échec de sauvegarde dans le navigateur.")}finally{setActorBusy(false)}}}>{actorBusy?"Enregistrement…":"Enregistrer cet acteur"}</button>
      {actors.length===0?<small>Aucun acteur enregistré.</small>:<div style={{display:"grid",gap:7}}>{actors.map(actor=><div key={actor.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,padding:9,border:"1px solid #34445c",borderRadius:9}}><div><b>{actor.name}</b><small style={{display:"block"}}>{actor.role} · {actor.modelName}</small></div><div style={{display:"flex",gap:5}}><button type="button" onClick={()=>{setActorName(actor.name);setActorRole(actor.role);setActorDescription(actor.description);setShape({...DEFAULT_SHAPE,...actor.shape});setStyle(actor.style);setModelName(actor.modelName);setModelBlob(actor.modelBlob);if(modelUrl)URL.revokeObjectURL(modelUrl);if(actor.modelBlob){setModelUrl(URL.createObjectURL(actor.modelBlob));setStatus("Chargement du modèle de "+actor.name+"…")}else{setModelUrl('');runtime.current?.loadModel(DEFAULT_REALISTIC_MODEL,setMorphControls);setStatus("Profil "+actor.name+" chargé avec le modèle de base.")}}}>Charger</button><button type="button" onClick={async()=>{await deleteActor(actor.id);setActors(await readActors())}}>Supprimer</button></div></div>)}</div>}
      <small>Les profils sont conservés dans IndexedDB sur cet appareil. Ils ne sont pas synchronisés dans le cloud.</small>
    </section>
    <p className="character-status">{status}</p>
    <section className="character-presets"><b>Personnages de départ</b><small>Choisissez une base à personnaliser : proportions, teint, coiffure et tenue.</small><div className="character-preset-grid"><button type="button" onClick={()=>applyPreset('cinema')}>Humain cinéma</button><button type="button" onClick={()=>applyPreset('guardian')}>Garde / héros</button><button type="button" onClick={()=>applyPreset('elf')}>Elfe fantastique</button><button type="button" onClick={()=>applyPreset('orc')}>Orque</button><button type="button" onClick={()=>applyPreset('alien')}>Extraterrestre</button><button type="button" onClick={()=>applyPreset('android')}>Androïde</button></div></section>
    <section className="character-presets"><b>Bibliothèques de personnages supplémentaires</b><small>Ouvrez ces catalogues pour importer d’autres modèles GLB/GLTF. Vérifiez la licence de chaque personnage avant usage commercial.</small><div className="character-catalog-links"><a href="https://sketchfab.com/search?features=downloadable&type=models&q=realistic%20human%20character" target="_blank" rel="noreferrer">Humains réalistes · Sketchfab ↗</a><a href="https://sketchfab.com/search?features=downloadable&type=models&q=fantasy%20character" target="_blank" rel="noreferrer">Personnages fantastiques ↗</a><a href="https://www.mixamo.com/" target="_blank" rel="noreferrer">Personnages riggés & animations · Mixamo ↗</a><a href="https://quaternius.com/" target="_blank" rel="noreferrer">Packs de personnages · Quaternius ↗</a><a href="https://www.cgtrader.com/free-3d-models/character" target="_blank" rel="noreferrer">Modèles de personnages · CGTrader ↗</a></div></section>
    <div className="character-tabs"><button className={tab==='body'?'active':''} onClick={()=>setTab('body')}>Corps</button><button className={tab==='face'?'active':''} onClick={()=>setTab('face')}>Visage</button><button className={tab==='clothes'?'active':''} onClick={()=>setTab('clothes')}>Apparence</button><button className={tab==='pose'?'active':''} onClick={()=>setTab('pose')}>Poses</button></div>
    {tab==='body'&&<div className="character-controls">{modelUrl?(morphControls.length?morphControls.map((m,i)=><label className="character-slider" key={m.name}>{m.name}<b>{Math.round(m.value*100)}%</b><input type="range" min="0" max="1" step="0.01" value={m.value} onChange={e=>setMorphControls(p=>p.map((x,j)=>j===i?{...x,value:+e.target.value}:x))}/></label>):<p className="character-note">Ce modèle ne contient aucun blendshape exploitable. Importez un GLB avec des morph targets pour modifier sa morphologie.</p>):<>{slider('height','Taille',70,130)}{slider('build','Masse corporelle')}{slider('shoulders','Largeur des épaules')}{slider('chest','Volume du thorax')}{slider('waist','Tour de taille')}{slider('hips','Largeur des hanches')}{slider('arms','Volume des bras')}{slider('legs','Volume des jambes')}{slider('neck','Épaisseur du cou')}{slider('hands','Taille des mains')}{slider('feet','Taille des pieds')}</>}</div>}
    {tab==='face'&&<div className="character-controls">{modelUrl?(morphControls.filter(m=>/face|eye|jaw|mouth|brow|nose|lip|cheek|smile|blink|head/i.test(m.name)).length?morphControls.filter(m=>/face|eye|jaw|mouth|brow|nose|lip|cheek|smile|blink|head/i.test(m.name)).map(m=><label className="character-slider" key={m.name}>{m.name}<b>{Math.round(m.value*100)}%</b><input type="range" min="0" max="1" step="0.01" value={m.value} onChange={e=>setMorphControls(p=>p.map(x=>x.name===m.name?{...x,value:+e.target.value}:x))}/></label>):<p className="character-note">Aucun blendshape facial détecté dans ce modèle.</p>):<>{slider('head','Volume de la tête')}{slider('jaw','Largeur de la mâchoire')}{slider('chin','Forme du menton')}{slider('cheeks','Volume des joues')}{slider('nose','Volume du nez')}{slider('eyes','Taille des yeux')}{slider('eyeSpacing','Écartement des yeux')}{slider('eyeDepth','Profondeur des yeux')}{slider('brow','Relief des sourcils')}{slider('mouth','Largeur de la bouche')}{slider('lips','Volume des lèvres')}{slider('ears','Taille des oreilles')}</> }<label className="character-slider">Teint de peau<input type="color" value={style.skin} onChange={e=>setStyle(p=>({...p,skin:e.target.value}))}/></label>
          <label className="character-slider">Finition de peau <b>{Math.round((style.skinRoughness??.6)*100)}%</b><input type="range" min="0.2" max="1" step="0.01" value={style.skinRoughness??.6} onChange={e=>setStyle(p=>({...p,skinRoughness:+e.target.value}))}/></label>
          <label className="character-slider">Taches de rousseur <b>{style.freckles??0}%</b><input type="range" min="0" max="100" value={style.freckles??0} onChange={e=>setStyle(p=>({...p,freckles:+e.target.value}))}/></label>
          <label className="character-slider">Rides du visage <b>{style.wrinkles??0}%</b><input type="range" min="0" max="100" value={style.wrinkles??0} onChange={e=>setStyle(p=>({...p,wrinkles:+e.target.value}))}/></label>
          <label className="character-slider">Cicatrice <b>{style.scar??0}%</b><input type="range" min="0" max="100" value={style.scar??0} onChange={e=>setStyle(p=>({...p,scar:+e.target.value}))}/></label>
          <label className="character-slider">Barbe<select value={style.beard??"none"} onChange={e=>setStyle(p=>({...p,beard:e.target.value as NonNullable<CharacterStyle["beard"]>}))}><option value="none">Sans barbe</option><option value="stubble">Barbe naissante</option><option value="short">Barbe courte</option><option value="full">Barbe complète</option></select></label><label className="character-slider">Couleur des cheveux<input type="color" value={style.hair} onChange={e=>setStyle(p=>({...p,hair:e.target.value}))}/></label><label className="character-slider">Coiffure<select value={style.hairStyle} onChange={e=>setStyle(p=>({...p,hairStyle:e.target.value as CharacterStyle['hairStyle']}))}><option value="short">Courte</option><option value="long">Longue</option><option value="afro">Afro</option><option value="curly">Bouclée</option><option value="wavy">Ondulée</option><option value="braids">Tresses</option><option value="dreadlocks">Dreadlocks</option><option value="ponytail">Queue de cheval</option><option value="mohawk">Iroquoise</option><option value="bun">Chignon</option><option value="bald">Chauve</option></select></label>
          <label className="character-slider">Longueur des cheveux <b>{style.hairLength??55}%</b><input type="range" min="10" max="100" value={style.hairLength??55} onChange={e=>setStyle(p=>({...p,hairLength:+e.target.value}))}/></label>
          <label className="character-slider">Densité des cheveux <b>{style.hairDensity??55}%</b><input type="range" min="20" max="100" value={style.hairDensity??55} onChange={e=>setStyle(p=>({...p,hairDensity:+e.target.value}))}/></label>
          <label className="character-slider">Raie des cheveux<select value={style.hairPart??'center'} onChange={e=>setStyle(p=>({...p,hairPart:e.target.value as NonNullable<CharacterStyle['hairPart']>}))}><option value="center">Centrale</option><option value="left">À gauche</option><option value="right">À droite</option><option value="none">Sans raie</option></select></label><label className="character-slider">Coupe du vêtement<select value={style.garment??'shirt'} onChange={e=>setStyle(p=>({...p,garment:e.target.value as NonNullable<CharacterStyle['garment']>}))}><option value="shirt">Chemise / haut</option><option value="jacket">Veste</option><option value="coat">Manteau</option><option value="dress">Robe</option><option value="robe">Robe longue / tunique</option></select></label>
          <label className="character-slider">Couleur principale<input type="color" value={style.outfit} onChange={e=>setStyle(p=>({...p,outfit:e.target.value}))}/></label>
          <label className="character-slider">Couleur secondaire<input type="color" value={style.accent??'#d2b36c'} onChange={e=>setStyle(p=>({...p,accent:e.target.value}))}/></label>
          <label className="character-slider">Couleur des chaussures<input type="color" value={style.shoeColor??'#171a22'} onChange={e=>setStyle(p=>({...p,shoeColor:e.target.value}))}/></label>
          <label className="character-slider"><span>Ajouter une cape</span><input type="checkbox" checked={!!style.cape} onChange={e=>setStyle(p=>({...p,cape:e.target.checked}))}/></label>
          <label className="character-slider"><span>Ajouter des gants</span><input type="checkbox" checked={!!style.gloves} onChange={e=>setStyle(p=>({...p,gloves:e.target.checked}))}/></label>
          <label className="character-slider"><span>Ajouter une sacoche</span><input type="checkbox" checked={!!style.beltPouch} onChange={e=>setStyle(p=>({...p,beltPouch:e.target.checked}))}/></label><label className="character-slider">Type de tenue<select value={style.outfitStyle} onChange={e=>setStyle(p=>({...p,outfitStyle:e.target.value as CharacterStyle['outfitStyle']}))}><option value="casual">Décontractée</option><option value="formal">Costume / formelle</option><option value="uniform">Uniforme</option><option value="armor">Armure</option><option value="scifi">Science-fiction</option><option value="fantasy">Fantaisie</option></select></label><label className="character-slider">Type de personnage<select value={style.archetype} onChange={e=>setStyle(p=>({...p,archetype:e.target.value as CharacterStyle['archetype']}))}><option value="human">Humain réaliste</option><option value="elf">Elfe</option><option value="orc">Orque / créature fantastique</option><option value="alien">Extraterrestre</option><option value="android">Androïde</option><option value="hero">Héros fictif</option></select></label><p className="character-note">Pour obtenir un rendu réellement hyperréaliste, importez un personnage humain haute résolution avec textures de peau, yeux, cheveux et détails du visage.</p></div>}
    {tab==='pose'&&<div className="character-controls">{bones.length? <><label className="character-slider">Articulation<select value={selectedBone} onChange={e=>{setSelectedBone(e.target.value);setBonePose({x:0,y:0,z:0})}}>{bones.map(b=><option key={b.name} value={b.name}>{b.label}</option>)}</select></label><label className="character-slider"><span>Symétrie gauche / droite</span><input type="checkbox" checked={mirrorPose} onChange={e=>setMirrorPose(e.target.checked)}/></label>{(['x','y','z'] as const).map(axis=><label className="character-slider" key={axis}>Rotation {axis.toUpperCase()}<b>{bonePose[axis]}°</b><input type="range" min="-90" max="90" value={bonePose[axis]} onChange={e=>setBonePose(p=>({...p,[axis]:+e.target.value}))}/></label>)}<button type="button" onClick={()=>setBonePose({x:0,y:0,z:0})}>Réinitialiser cette articulation</button></>:<p className="character-note">Aucun squelette détecté. Importez un personnage GLB riggé pour contrôler ses articulations.</p>}</div>}
    {tab==='clothes'&&<div className="character-controls"><label className="character-slider">Couleur de la tenue<input type="color" value={style.outfit} onChange={e=>setStyle(p=>({...p,outfit:e.target.value}))}/></label><p className="character-note">Les couleurs sélectionnées sont appliquées aux matériaux dont le nom indique peau, cheveux ou vêtements. Pour changer réellement la coupe ou le vêtement d’un GLB externe, le modèle doit inclure ces variantes ou des meshes séparés.</p></div>}
    <div className="character-actions"><button type="button" onClick={()=>{setShape(DEFAULT_SHAPE);setStyle({skin:'#b98262',outfit:'#273b66',hair:'#20202a',hairStyle:'short',outfitStyle:'casual',archetype:'human'})}}>Réinitialiser le personnage</button><small>Tourner : glisser · Zoom : pincer ou molette</small></div>
    <p className="character-note">Le rendu hyperréaliste dépend du modèle 3D importé : maillage haute résolution, textures PBR/4K, cheveux et rigging. Le studio conserve les matériaux et animations présents dans le fichier GLB. Les curseurs morphologiques agissent pour l'instant sur le mannequin de base ; un modèle importé doit posséder des blendshapes pour être remodelé.</p>
  </section>
}
