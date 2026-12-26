import {useRef,useState} from 'react'

export default function VideoEngine(){
  const canvasRef=useRef<HTMLCanvasElement|null>(null)
  const [title,setTitle]=useState('A new beginning')
  const [duration,setDuration]=useState(6)
  const [palette,setPalette]=useState('cinema')
  const [status,setStatus]=useState('')
  const [videoUrl,setVideoUrl]=useState('')
  const [busy,setBusy]=useState(false)

  function paint(ctx:CanvasRenderingContext2D,t:number){
    const palettes:Record<string,[string,string,string]>={cinema:['#07111f','#174a70','#f5b85b'],sunset:['#30143e','#c64b58','#ffcf75'],ocean:['#031d35','#087e8b','#8de4d5'],dream:['#17113c','#6246a5','#e4b7ff']}
    const [a,b,c]=palettes[palette]||palettes.cinema
    const g=ctx.createLinearGradient(0,0,1280,720)
    g.addColorStop(0,a);g.addColorStop(.58,b);g.addColorStop(1,'#050914')
    ctx.fillStyle=g;ctx.fillRect(0,0,1280,720)
    const x=640+Math.sin(t*.75)*210
    const y=350+Math.cos(t*.55)*65
    const glow=ctx.createRadialGradient(x,y,8,x,y,260)
    glow.addColorStop(0,c+'bb');glow.addColorStop(1,c+'00')
    ctx.fillStyle=glow;ctx.fillRect(0,0,1280,720)
    for(let i=0;i<55;i++){
      const px=(i*197+Math.sin(t+i)*35)%1280
      const py=(i*83+Math.cos(t*.7+i)*22)%720
      ctx.globalAlpha=.25+.5*((Math.sin(t*1.4+i)+1)/2)
      ctx.fillStyle='#ffffff';ctx.beginPath();ctx.arc(px,py,(i%3)+1,0,Math.PI*2);ctx.fill()
    }
    ctx.globalAlpha=1
    ctx.fillStyle='rgba(0,0,0,.24)';ctx.fillRect(0,520,1280,200)
    ctx.fillStyle=c;ctx.fillRect(96,552,5,78)
    ctx.fillStyle='#ffffff';ctx.font='600 54px Arial';ctx.fillText(title.slice(0,42),125,590)
    ctx.fillStyle='rgba(255,255,255,.72)';ctx.font='22px Arial';ctx.fillText('KENNETH AI STUDIO  /  PROCEDURAL VIDEO',128,635)
    ctx.fillStyle=c;ctx.fillRect(96,680,Math.max(0,1088*Math.min(1,t/duration)),3)
  }

  function render(){
    const canvas=canvasRef.current
    if(!canvas||busy)return
    if(!('captureStream'in canvas)||!('MediaRecorder'in window)){setStatus('Ton navigateur ne prend pas en charge l’export vidéo.');return}
    const ctx=canvas.getContext('2d')
    if(!ctx)return
    setBusy(true);setStatus('Création de la vidéo en cours…')
    if(videoUrl)URL.revokeObjectURL(videoUrl)
    setVideoUrl('')
    const stream=canvas.captureStream(30)
    const mime=MediaRecorder.isTypeSupported('video/webm;codecs=vp9')?'video/webm;codecs=vp9':'video/webm'
    const recorder=new MediaRecorder(stream,{mimeType:mime})
    const chunks:BlobPart[]=[]
    recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
    recorder.onstop=()=>{
      const blob=new Blob(chunks,{type:'video/webm'})
      setVideoUrl(URL.createObjectURL(blob));setBusy(false);setStatus('Vidéo terminée. Tu peux la lire ou la télécharger.')
      stream.getTracks().forEach(track=>track.stop())
    }
    const start=performance.now()
    let frame=0
    recorder.start()
    const draw=()=>{
      const elapsed=(performance.now()-start)/1000
      paint(ctx,elapsed)
      if(elapsed<duration&&recorder.state==='recording')frame=requestAnimationFrame(draw)
    }
    draw()
    window.setTimeout(()=>{cancelAnimationFrame(frame);paint(ctx,duration);if(recorder.state==='recording')recorder.stop()},duration*1000+100)
  }

  return <div className="panel core-panel">
    <div className="eyebrow">06 / STUDIO VIDÉO PROCÉDURAL</div><h2>Video Engine</h2>
    <p className="muted">Crée une courte animation cinématique à partir de formes, lumières, particules et textes calculés en local. L’export utilise l’enregistreur vidéo de ton navigateur, sans API externe.</p>
    <label className="core-label">Titre de la scène<input value={title} maxLength={42} onChange={e=>setTitle(e.target.value)}/></label>
    <label className="core-label">Durée : {duration} secondes<input type="range" min="3" max="10" value={duration} onChange={e=>setDuration(Number(e.target.value))}/></label>
    <label className="core-label">Ambiance<select value={palette} onChange={e=>setPalette(e.target.value)}><option value="cinema">Cinématique</option><option value="sunset">Coucher de soleil</option><option value="ocean">Océan</option><option value="dream">Rêve</option></select></label>
    <canvas ref={canvasRef} width={1280} height={720} className="video-canvas" />
    <button className="button-primary" onClick={render} disabled={busy}>{busy?'Création en cours…':'Générer la vidéo'}</button>
    {status&&<p className="muted" role="status">{status}</p>}
    {videoUrl&&<div className="video-result"><video controls src={videoUrl}/><a className="button-quiet" href={videoUrl} download="kenneth-ai-scene.webm">Télécharger la vidéo WebM</a></div>}
    <p className="core-footnote">Prototype : animation graphique 2D, pas encore génération de films réalistes ni montage multi-scènes.</p>
  </div>
}
