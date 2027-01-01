import { useMemo, useRef, useState } from 'react'

type Effect = 'none' | 'cinema' | 'mono' | 'warm' | 'vivid'
type VideoClip = { id: string; file: File; url: string; duration: number }
const effects: Record<Effect, string> = {
  none: 'none',
  cinema: 'contrast(1.16) saturate(.88) brightness(.92)',
  mono: 'grayscale(1) contrast(1.12)',
  warm: 'sepia(.22) saturate(1.18) brightness(1.04)',
  vivid: 'saturate(1.45) contrast(1.08)',
}

export default function VideoStudio() {
  const [file, setFile] = useState<File | null>(null)
  const [clips, setClips] = useState<VideoClip[]>([])
  const [activeClipId, setActiveClipId] = useState('')
  const [url, setUrl] = useState('')
  const [effect, setEffect] = useState<Effect>('none')
  const [brightness, setBrightness] = useState(100)
  const [contrast, setContrast] = useState(100)
  const [saturation, setSaturation] = useState(100)
  const [prompt, setPrompt] = useState('')
  const [mode, setMode] = useState<'generate' | 'edit'>('edit')
  const [duration, setDuration] = useState(0)
  const [trimStart, setTrimStart] = useState(0)
  const [trimEnd, setTrimEnd] = useState(0)
  const [exporting, setExporting] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const [notice, setNotice] = useState('Importez une vidéo pour commencer à régler son aperçu.')
  const inputRef = useRef<HTMLInputElement>(null)
  const previewFilter = useMemo(() => `${effects[effect]} brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%)`, [effect, brightness, contrast, saturation])

  function activateClip(clip: VideoClip) {
    setActiveClipId(clip.id)
    setFile(clip.file)
    setUrl(clip.url)
    setDuration(clip.duration)
    setTrimStart(0)
    setTrimEnd(clip.duration)
    setNotice('Clip sélectionné. Vous pouvez le prévisualiser et le découper.')
  }

  function chooseVideos(files: FileList | File[]) {
    const accepted = Array.from(files).filter(next => {
      if (!next.type.startsWith('video/')) { setNotice('Un fichier non vidéo a été ignoré.'); return false }
      if (next.size > 150 * 1024 * 1024) { setNotice('Un fichier dépasse la limite de 150 Mo et a été ignoré.'); return false }
      return true
    })
    if (!accepted.length) return
    const added = accepted.map((next, index) => ({
      id: Date.now() + '-' + index + '-' + Math.random().toString(36).slice(2,7),
      file: next, url: URL.createObjectURL(next), duration: 0
    }))
    setClips(previous => {
      const combined = [...previous, ...added]
      if (!previous.length) {
        const first = combined[0]
        setActiveClipId(first.id); setFile(first.file); setUrl(first.url)
        setDuration(0); setTrimStart(0); setTrimEnd(0)
      }
      return combined
    })
    setNotice(added.length + ' clip(s) ajouté(s) à la timeline.')
  }

  function moveClip(index: number, direction: -1 | 1) {
    setClips(previous => {
      const target = index + direction
      if (target < 0 || target >= previous.length) return previous
      const reordered = [...previous]
      const temp = reordered[index]
      reordered[index] = reordered[target]
      reordered[target] = temp
      return reordered
    })
  }

  function removeClip(id: string) {
    setClips(previous => {
      const removed = previous.find(clip => clip.id === id)
      if (removed) URL.revokeObjectURL(removed.url)
      const remaining = previous.filter(clip => clip.id !== id)
      if (id === activeClipId) {
        const next = remaining[0]
        if (next) {
          setActiveClipId(next.id); setFile(next.file); setUrl(next.url)
          setDuration(next.duration); setTrimStart(0); setTrimEnd(next.duration)
        } else {
          setActiveClipId(''); setFile(null); setUrl(''); setDuration(0); setTrimStart(0); setTrimEnd(0)
        }
      }
      return remaining
    })
    setNotice('Clip retiré de la timeline.')
  }

  function formatTime(value:number){ if(!Number.isFinite(value)) return '00:00'; const m=Math.floor(value/60); const s=Math.floor(value%60); return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}` }

  async function exportTrimmedVideo(){
    const video=videoRef.current
    if(!video || !file) return
    const capture=(video as HTMLVideoElement & {captureStream?:()=>MediaStream}).captureStream
    if(!capture || typeof MediaRecorder==='undefined'){setNotice('Cet export n’est pas pris en charge par ce navigateur. Essayez Chrome récent.');return}
    const stream=capture.call(video)
    const mime=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))
    if(!mime){setNotice('Aucun format WebM compatible trouvé dans ce navigateur.');return}
    const chunks:BlobPart[]=[]
    const recorder=new MediaRecorder(stream,{mimeType:mime})
    recorderRef.current=recorder;setExporting(true);setNotice('Export en cours : laissez cette page ouverte.')
    recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
    recorder.onerror=()=>{setExporting(false);setNotice('Une erreur est survenue pendant l’export.')}
    recorder.onstop=()=>{const blob=new Blob(chunks,{type:mime});const link=document.createElement('a');const out=URL.createObjectURL(blob);link.href=out;link.download=`${file.name.replace(/\\.[^.]+$/,'')}-trim.webm`;link.click();setTimeout(()=>URL.revokeObjectURL(out),30000);stream.getTracks().forEach(t=>t.stop());setExporting(false);setNotice('Export terminé. Votre fichier WebM a été téléchargé.')}
    video.pause();video.currentTime=trimStart
    await new Promise<void>(resolve=>{const ready=()=>{video.removeEventListener('seeked',ready);resolve()};video.addEventListener('seeked',ready);if(Math.abs(video.currentTime-trimStart)<.03)resolve()})
    recorder.start(200)
    try{await video.play()}catch{recorder.stop();setExporting(false);setNotice('Autorisez la lecture vidéo pour lancer l’export.');return}
    const stopAt=()=>{if(video.currentTime>=trimEnd){video.pause();if(recorder.state!=='inactive')recorder.stop()}else if(recorder.state!=='inactive')requestAnimationFrame(stopAt)}
    requestAnimationFrame(stopAt)
  }

  return <section className="video-studio">
    <div className="page-heading"><div className="eyebrow">KENNETH AI · VIDEO WORKSPACE</div><h1>Video Studio</h1><p>Préparez une vidéo à partir d’une idée ou importez un clip pour travailler son apparence.</p></div>
    <div className="video-mode-switch"><button className={mode === 'generate' ? 'active' : ''} onClick={() => setMode('generate')}>✧ Générer une vidéo</button><button className={mode === 'edit' ? 'active' : ''} onClick={() => setMode('edit')}>✂ Modifier une vidéo</button></div>
    <div className="video-workspace-grid">
      <div className="panel video-preview-panel">
        <div className="video-panel-heading"><div><div className="eyebrow">APERÇU</div><h2>{file ? file.name : 'Votre espace vidéo'}</h2></div><button className="button-primary" onClick={() => inputRef.current?.click()}>＋ Ajouter des clips</button></div>
        <input ref={inputRef} hidden type="file" accept="video/*" multiple onChange={e => { if (e.target.files) chooseVideos(e.target.files); e.currentTarget.value = "" }}/>
        {url ? <video ref={videoRef} className="video-preview" src={url} controls playsInline onLoadedMetadata={e => { const d=e.currentTarget.duration; setDuration(d); setTrimEnd(d); setClips(previous => previous.map(clip => clip.id === activeClipId ? {...clip, duration:d} : clip)); }} style={{filter: previewFilter}}/> : <button className="video-empty" onClick={() => inputRef.current?.click()}><span>▶</span><b>Importer une ou plusieurs vidéos</b><small>MP4, WebM, MOV… · 150 Mo maximum par clip</small></button>}
        <div className="video-notice" role="status">{notice}</div>
        {file && <div className="video-file-meta"><span>{file.type || 'Vidéo'}</span><span>{(file.size / 1024 / 1024).toFixed(1)} Mo</span><button className="button-quiet" onClick={() => { clips.forEach(clip => URL.revokeObjectURL(clip.url)); setClips([]); setActiveClipId(''); setUrl(''); setFile(null); setDuration(0); setTrimStart(0); setTrimEnd(0); setNotice('Tous les clips ont été retirés.'); }}>Retirer</button></div>}
      </div>
      <div className="panel video-controls-panel">
        <div className="eyebrow">{mode === 'generate' ? 'CRÉATION ASSISTÉE' : 'OUTILS DE MONTAGE'}</div>
        <h2>{mode === 'generate' ? 'Décrivez votre vidéo' : 'Ajuster votre vidéo'}</h2>
        <label>Votre instruction<textarea rows={4} value={prompt} onChange={e => setPrompt(e.target.value)} placeholder={mode === 'generate' ? 'Ex. Une scène cinématographique au coucher du soleil, travelling lent…' : 'Ex. Donne un rendu cinématographique et améliore la luminosité…'}/></label>
        <p className="video-engine-note">La génération vidéo par IA n’est pas encore connectée. L’organisation de plusieurs clips et le découpage du clip sélectionné sont disponibles ; l’export WebM concerne encore le clip sélectionné, pas l’assemblage complet. Les filtres restent appliqués à l’aperçu uniquement.</p>
        {file && duration > 0 && <div className="video-timeline panel-subsection">
          <div className="video-timeline-head"><div><div className="eyebrow">TIMELINE · {clips.length} CLIP(S)</div><h3>Organiser le montage</h3></div><span>{formatTime(trimEnd-trimStart)} sélectionnés</span></div><div className="video-clip-list">{clips.map((clip, index) => <div className={clip.id === activeClipId ? "video-clip-row active" : "video-clip-row"} key={clip.id}><button className="video-clip-select" onClick={() => activateClip(clip)}><span className="video-clip-number">{String(index + 1).padStart(2,"0")}</span><span className="video-clip-name">{clip.file.name}</span><small>{clip.duration ? formatTime(clip.duration) : "Durée à lire"}</small></button><div className="video-clip-actions"><button aria-label="Monter le clip" disabled={index===0} onClick={() => moveClip(index,-1)}>↑</button><button aria-label="Descendre le clip" disabled={index===clips.length-1} onClick={() => moveClip(index,1)}>↓</button><button aria-label="Supprimer le clip" onClick={() => removeClip(clip.id)}>×</button></div></div>)}</div>
          <div className="video-track"><div className="video-track-fill" style={{left:`${trimStart/duration*100}%`,width:`${(trimEnd-trimStart)/duration*100}%`}}/><span>▶</span><b>{file.name}</b></div>
          <label className="video-range-label">Début <b>{formatTime(trimStart)}</b><input aria-label="Début de la séquence" type="range" min="0" max={Math.max(0,duration-.1)} step="0.1" value={trimStart} onChange={e=>{const v=Math.min(Number(e.target.value),trimEnd-.1);setTrimStart(Math.max(0,v));if(videoRef.current)videoRef.current.currentTime=Math.max(0,v)}}/></label>
          <label className="video-range-label">Fin <b>{formatTime(trimEnd)}</b><input aria-label="Fin de la séquence" type="range" min={Math.min(duration,trimStart+.1)} max={duration} step="0.1" value={trimEnd} onChange={e=>{const v=Math.max(Number(e.target.value),trimStart+.1);setTrimEnd(Math.min(duration,v));if(videoRef.current)videoRef.current.currentTime=Math.min(duration,v)}}/></label>
          <button className="button-primary" disabled={exporting || trimEnd-trimStart < .2} onClick={exportTrimmedVideo}>{exporting ? 'Exportation…' : '↓ Exporter la séquence découpée'}</button>
          <small className="video-engine-note">L’export concerne uniquement le clip actif. L’assemblage de toute la timeline en un seul fichier sera ajouté dans une prochaine étape.</small>
        </div>}
        <div className="video-control-divider"/>
        <h3>Filtres d’aperçu</h3>
        <label>Préréglage<select value={effect} onChange={e => setEffect(e.target.value as Effect)}><option value="none">Original</option><option value="cinema">Cinématique</option><option value="mono">Noir & blanc</option><option value="warm">Chaleureux</option><option value="vivid">Couleurs vives</option></select></label>
        <label className="video-range-label">Luminosité <b>{brightness}%</b><input type="range" min="50" max="160" value={brightness} onChange={e => setBrightness(Number(e.target.value))}/></label>
        <label className="video-range-label">Contraste <b>{contrast}%</b><input type="range" min="50" max="180" value={contrast} onChange={e => setContrast(Number(e.target.value))}/></label>
        <label className="video-range-label">Saturation <b>{saturation}%</b><input type="range" min="0" max="180" value={saturation} onChange={e => setSaturation(Number(e.target.value))}/></label>
        <button className="button-quiet" onClick={() => {setEffect('none');setBrightness(100);setContrast(100);setSaturation(100)}}>Réinitialiser les réglages</button>
      </div>
    </div>
    <div className="video-tool-strip"><div><b>✂ Découpage & timeline</b><small>Import, sélection, ordre et suppression des clips disponibles.</small></div><div><b>✦ Effets & transitions</b><small>Prévu : transitions, filtres et effets visuels.</small></div><div><b>♫ Audio & export</b><small>Prévu : musique, volume, formats et rendu final.</small></div></div>
  </section>
}
