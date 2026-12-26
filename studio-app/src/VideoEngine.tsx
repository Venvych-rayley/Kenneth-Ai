import {useRef,useState} from 'react'

type VisualAsset={id:string;name:string;kind:'person'|'place'|'fantasy'|'object';svg:string}
type MusicStyle='cinema'|'afro'|'hiphop'|'electronic'|'ambient'|'piano'
type Scene = {id:number; title:string; duration:number; palette:string; assetId?:string}
const ASSET_STORAGE='kenneth-ai-visual-assets-v1'
function readVisualAssets():VisualAsset[]{try{return JSON.parse(localStorage.getItem(ASSET_STORAGE)||'[]') as VisualAsset[]}catch{return []}}
const musicProfiles:Record<MusicStyle,{label:string;ratios:number[];waves:OscillatorType[];levels:number[]}>={
  cinema:{label:'Cinématique orchestral synthétique',ratios:[1,1.5,2],waves:['sine','triangle','sine'],levels:[.65,.22,.12]},
  afro:{label:'Afro groove synthétique',ratios:[1,1.25,1.5],waves:['triangle','sawtooth','triangle'],levels:[.58,.12,.16]},
  hiphop:{label:'Hip-hop / lo-fi synthétique',ratios:[1,.75,1.5],waves:['triangle','sine','triangle'],levels:[.62,.18,.1]},
  electronic:{label:'Électronique / synthwave',ratios:[1,1.414,2],waves:['sawtooth','square','triangle'],levels:[.22,.07,.12]},
  ambient:{label:'Ambiance / relaxation',ratios:[1,1.5,2.01],waves:['sine','sine','triangle'],levels:[.55,.16,.08]},
  piano:{label:'Piano synthétique',ratios:[1,1.25,1.5],waves:['sine','sine','sine'],levels:[.62,.2,.12]}
}
const palettes:Record<string,[string,string,string]>={cinema:['#07111f','#174a70','#f5b85b'],sunset:['#30143e','#c64b58','#ffcf75'],ocean:['#031d35','#087e8b','#8de4d5'],dream:['#17113c','#6246a5','#e4b7ff']}

export default function VideoEngine(){
  const canvasRef=useRef<HTMLCanvasElement|null>(null)
  const [scenes,setScenes]=useState<Scene[]>([
    {id:1,title:'A new beginning',duration:4,palette:'cinema'},
    {id:2,title:'Explore the unknown',duration:4,palette:'ocean'},
    {id:3,title:'The future is yours',duration:4,palette:'sunset'}
  ])
  const [status,setStatus]=useState('')
  const [visualAssets]=useState<VisualAsset[]>(readVisualAssets)
  const [musicStyle,setMusicStyle]=useState<MusicStyle>('cinema')
  const [videoUrl,setVideoUrl]=useState('')
  const [busy,setBusy]=useState(false)
  const totalDuration=scenes.reduce((sum,scene)=>sum+scene.duration,0)

  function updateScene(id:number,patch:Partial<Scene>){
    setScenes(current=>current.map(scene=>scene.id===id?{...scene,...patch}:scene))
  }
  function addScene(){
    if(scenes.length>=6)return
    setScenes(current=>[...current,{id:Date.now(),title:'New scene',duration:4,palette:'dream'}])
  }
  function removeScene(id:number){
    if(scenes.length<=1)return
    setScenes(current=>current.filter(scene=>scene.id!==id))
  }

  function paint(ctx:CanvasRenderingContext2D,scene:Scene,localTime:number,globalTime:number,assetImage?:HTMLImageElement){
    const [a,b,c]=palettes[scene.palette]||palettes.cinema
    const g=ctx.createLinearGradient(0,0,1280,720)
    g.addColorStop(0,a);g.addColorStop(.58,b);g.addColorStop(1,'#050914')
    ctx.fillStyle=g;ctx.fillRect(0,0,1280,720)
    const x=640+Math.sin(localTime*.75)*210
    const y=350+Math.cos(localTime*.55)*65
    const glow=ctx.createRadialGradient(x,y,8,x,y,260)
    glow.addColorStop(0,c+'bb');glow.addColorStop(1,c+'00')
    ctx.fillStyle=glow;ctx.fillRect(0,0,1280,720)
    for(let i=0;i<65;i++){
      const px=(i*197+Math.sin(localTime+i)*35+1280)%1280
      const py=(i*83+Math.cos(localTime*.7+i)*22+720)%720
      ctx.globalAlpha=.2+.55*((Math.sin(localTime*1.4+i)+1)/2)
      ctx.fillStyle='#ffffff';ctx.beginPath();ctx.arc(px,py,(i%3)+1,0,Math.PI*2);ctx.fill()
    }
    ctx.globalAlpha=1
    if(assetImage&&assetImage.complete&&assetImage.naturalWidth>0){
      ctx.save()
      const asset=visualAssets.find(item=>item.id===scene.assetId)
      if(asset?.kind==='place'||asset?.kind==='fantasy'){
        ctx.globalAlpha=.82
        ctx.drawImage(assetImage,0,0,1280,720)
        ctx.fillStyle='rgba(3,8,18,.24)';ctx.fillRect(0,0,1280,720)
      }else{
        ctx.shadowColor='rgba(0,0,0,.55)';ctx.shadowBlur=28
        ctx.drawImage(assetImage,760,118,420,280)
        ctx.shadowBlur=0
        ctx.fillStyle='rgba(5,10,22,.72)';ctx.fillRect(760,398,420,42)
        ctx.fillStyle='#fff';ctx.font='600 18px Arial';ctx.fillText(asset?.name.slice(0,34)||'Élément visuel',778,426)
      }
      ctx.restore()
    }
    ctx.fillStyle='rgba(0,0,0,.28)';ctx.fillRect(0,500,1280,220)
    ctx.fillStyle=c;ctx.fillRect(96,535,5,92)
    ctx.fillStyle='#ffffff';ctx.font='600 54px Arial';ctx.fillText(scene.title.slice(0,42),125,578)
    ctx.fillStyle='rgba(255,255,255,.72)';ctx.font='22px Arial';ctx.fillText('KENNETH AI STUDIO  /  SCENE '+String(scenes.findIndex(s=>s.id===scene.id)+1).padStart(2,'0'),128,625)
    ctx.fillStyle='rgba(255,255,255,.22)';ctx.fillRect(96,680,1088,3)
    ctx.fillStyle=c;ctx.fillRect(96,680,1088*Math.min(1,globalTime/totalDuration),3)
    const vignette=ctx.createRadialGradient(640,350,180,640,350,760)
    vignette.addColorStop(0,'rgba(0,0,0,0)');vignette.addColorStop(1,'rgba(0,0,0,.48)')
    ctx.fillStyle=vignette;ctx.fillRect(0,0,1280,720)
    const fade=Math.min(1,localTime/.45,(scene.duration-localTime)/.45)
    if(fade<1){ctx.fillStyle='rgba(0,0,0,'+(1-Math.max(0,fade))+')';ctx.fillRect(0,0,1280,720)}
  }

  async function render(){
    const canvas=canvasRef.current
    if(!canvas||busy)return
    if(!('captureStream'in canvas)||!('MediaRecorder'in window)){setStatus('Ton navigateur ne prend pas en charge l’export vidéo.');return}
    const ctx=canvas.getContext('2d')
    if(!ctx)return
    // Render at Full HD while keeping the composition authored in a 1280 × 720 coordinate space.
    ctx.setTransform(1.5,0,0,1.5,0,0)
    setBusy(true);setStatus('Rendu cinématographique Full HD 1920 × 1080 à 24 images/seconde…')
    if(videoUrl)URL.revokeObjectURL(videoUrl)
    setVideoUrl('')
    const stream=canvas.captureStream(24)
    const imageMap=new Map<string,HTMLImageElement>()
    const assignedAssets=scenes.map(scene=>scene.assetId).filter((id):id is string=>Boolean(id))
    await Promise.all([...new Set(assignedAssets)].map(id=>new Promise<void>(resolve=>{
      const asset=visualAssets.find(item=>item.id===id)
      if(!asset){resolve();return}
      const img=new Image()
      img.onload=()=>{imageMap.set(id,img);resolve()}
      img.onerror=()=>resolve()
      img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(asset.svg)
    })))
    let audioContext:AudioContext|undefined
    let audioOscillators:OscillatorNode[]=[]
    try{
      audioContext=new AudioContext()
      const destination=audioContext.createMediaStreamDestination()
      const master=audioContext.createGain()
      master.gain.value=0.035
      master.connect(destination)
      const baseFrequency:Record<string,number>={cinema:110,sunset:146.83,ocean:130.81,dream:164.81}
      const profile=musicProfiles[musicStyle]
      profile.ratios.forEach((ratio,index)=>{
        const oscillator=audioContext!.createOscillator()
        const gain=audioContext!.createGain()
        oscillator.type=profile.waves[index]
        oscillator.frequency.value=baseFrequency[scenes[0].palette]*ratio
        gain.gain.value=profile.levels[index]
        oscillator.connect(gain);gain.connect(master);oscillator.start()
        audioOscillators.push(oscillator)
      })
      destination.stream.getAudioTracks().forEach(track=>stream.addTrack(track))
      void audioContext.resume()
    }catch{
      stream.getTracks().forEach(track=>track.stop())
      if(audioContext)void audioContext.close()
      setBusy(false);setStatus('Impossible de créer la piste audio sur ce navigateur.');return
    }
    const mime=MediaRecorder.isTypeSupported('video/webm;codecs=vp9')?'video/webm;codecs=vp9':'video/webm'
    let recorder:MediaRecorder
    try{recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:12000000})}
    catch{stream.getTracks().forEach(track=>track.stop());audioOscillators.forEach(oscillator=>oscillator.stop());if(audioContext)void audioContext.close();setBusy(false);setStatus('Le format vidéo WebM n’est pas pris en charge par ce navigateur.');return}
    const chunks:BlobPart[]=[]
    recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
    recorder.onerror=()=>{setBusy(false);setStatus('Une erreur est survenue pendant l’enregistrement.')}
    recorder.onstop=()=>{
      const blob=new Blob(chunks,{type:'video/webm'})
      setVideoUrl(URL.createObjectURL(blob));setBusy(false);setStatus('Montage terminé : toutes les scènes ont été assemblées.')
      stream.getTracks().forEach(track=>track.stop())
      audioOscillators.forEach(oscillator=>{try{oscillator.stop()}catch{}})
      if(audioContext)void audioContext.close()
    }
    const start=performance.now()
    let frame=0
    recorder.start()
    const draw=()=>{
      const elapsed=(performance.now()-start)/1000
      let remaining=elapsed
      let scene=scenes[scenes.length-1]
      let localTime=scene.duration
      for(const candidate of scenes){
        if(remaining<candidate.duration){scene=candidate;localTime=remaining;break}
        remaining-=candidate.duration
      }
      paint(ctx,scene,localTime,elapsed,scene.assetId?imageMap.get(scene.assetId):undefined)
      const base=({cinema:110,sunset:146.83,ocean:130.81,dream:164.81} as Record<string,number>)[scene.palette]
      audioOscillators.forEach((oscillator,index)=>oscillator.frequency.setTargetAtTime(base*musicProfiles[musicStyle].ratios[index],audioContext!.currentTime,0.18))
      if(elapsed<totalDuration&&recorder.state==='recording')frame=requestAnimationFrame(draw)
    }
    draw()
    window.setTimeout(()=>{cancelAnimationFrame(frame);const last=scenes[scenes.length-1];paint(ctx,last,last.duration,totalDuration,last.assetId?imageMap.get(last.assetId):undefined);if(recorder.state==='recording')recorder.stop()},totalDuration*1000+150)
  }

  return <div className="panel core-panel">
    <div className="eyebrow">06 / MONTAGE VIDÉO MULTI-SCÈNES</div><h2>Scene Engine · Full HD</h2>
    <p className="muted">Compose une courte vidéo en plusieurs scènes. Chaque scène possède son titre, sa durée, son ambiance et peut réutiliser un personnage, un lieu ou un objet sauvegardé dans Image Studio. Une bande-son originale est synthétisée en temps réel selon le style musical choisi. Tout est calculé localement, sans API externe.</p>
    <section className="scene-card music-style-panel">
      <div className="scene-card-heading"><b>MUSIC STUDIO · BANDE-SON ORIGINALE</b><span className="muted">Synthèse locale</span></div>
      <label className="core-label">Style musical<select value={musicStyle} onChange={e=>setMusicStyle(e.target.value as MusicStyle)}>{Object.entries(musicProfiles).map(([id,profile])=><option key={id} value={id}>{profile.label}</option>)}</select></label>
      <p className="core-footnote">Cette première palette produit une ambiance musicale originale à partir de synthétiseurs Web Audio. Elle ne génère pas encore une chanson complète avec instruments réalistes, paroles ou musique commerciale.</p>
    </section>
    <div className="scene-list">
      {scenes.map((scene,index)=><section className="scene-card" key={scene.id}>
        <div className="scene-card-heading"><b>SCÈNE {String(index+1).padStart(2,'0')}</b><button type="button" className="scene-remove" onClick={()=>removeScene(scene.id)} disabled={scenes.length<=1}>Supprimer</button></div>
        <label className="core-label">Titre<input value={scene.title} maxLength={42} onChange={e=>updateScene(scene.id,{title:e.target.value})}/></label>
        <div className="scene-fields">
          <label className="core-label">Durée : {scene.duration}s<input type="range" min="2" max="8" value={scene.duration} onChange={e=>updateScene(scene.id,{duration:Number(e.target.value)})}/></label>
          <label className="core-label">Ambiance<select value={scene.palette} onChange={e=>updateScene(scene.id,{palette:e.target.value})}><option value="cinema">Cinématique</option><option value="sunset">Coucher de soleil</option><option value="ocean">Océan</option><option value="dream">Rêve</option></select></label>
          <label className="core-label">Élément visuel de la bibliothèque<select value={scene.assetId||''} onChange={e=>updateScene(scene.id,{assetId:e.target.value||undefined})}><option value="">Aucun élément</option>{visualAssets.map(asset=><option key={asset.id} value={asset.id}>{asset.name} — {asset.kind==='person'?'Personnage':asset.kind==='place'?'Lieu':asset.kind==='fantasy'?'Univers':'Objet'}</option>)}</select></label>
        </div>
      </section>)}
    </div>
    <div className="scene-toolbar"><span>{scenes.length}/6 scènes · {totalDuration} secondes au total</span><button type="button" className="button-quiet" onClick={addScene} disabled={scenes.length>=6}>+ Ajouter une scène</button></div>
    <div className="video-quality-label">FULL HD · 1920 × 1080 · 24 FPS · WEBM</div><canvas ref={canvasRef} width={1920} height={1080} className="video-canvas"/>
    <button className="button-primary" onClick={render} disabled={busy}>{busy?'Assemblage en cours…':'Générer le montage complet'}</button>
    {status&&<p className="muted" role="status">{status}</p>}
    {videoUrl&&<div className="video-result"><video controls src={videoUrl}/><a className="button-quiet" href={videoUrl} download="kenneth-ai-multiscene.webm">Télécharger le montage WebM</a></div>}
    <p className="core-footnote">Prototype procédural 2D avec bande-son synthétique originale synchronisée. Les éléments sélectionnés depuis Image Studio sont intégrés dans les scènes comme illustrations réutilisables. L'animation avancée et les personnages photoréalistes restent à développer. La piste audio est créée par le moteur Web Audio du navigateur.</p>
  </div>
}
