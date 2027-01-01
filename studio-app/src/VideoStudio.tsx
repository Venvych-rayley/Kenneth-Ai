import { useMemo, useRef, useState } from 'react'

type Effect = 'none' | 'cinema' | 'mono' | 'warm' | 'vivid'
const effects: Record<Effect, string> = {
  none: 'none',
  cinema: 'contrast(1.16) saturate(.88) brightness(.92)',
  mono: 'grayscale(1) contrast(1.12)',
  warm: 'sepia(.22) saturate(1.18) brightness(1.04)',
  vivid: 'saturate(1.45) contrast(1.08)',
}

export default function VideoStudio() {
  const [file, setFile] = useState<File | null>(null)
  const [url, setUrl] = useState('')
  const [effect, setEffect] = useState<Effect>('none')
  const [brightness, setBrightness] = useState(100)
  const [contrast, setContrast] = useState(100)
  const [saturation, setSaturation] = useState(100)
  const [prompt, setPrompt] = useState('')
  const [mode, setMode] = useState<'generate' | 'edit'>('generate')
  const [notice, setNotice] = useState('Importez une vidéo pour commencer à régler son aperçu.')
  const inputRef = useRef<HTMLInputElement>(null)
  const previewFilter = useMemo(() => `${effects[effect]} brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%)`, [effect, brightness, contrast, saturation])

  function chooseVideo(next: File | undefined) {
    if (!next) return
    if (!next.type.startsWith('video/')) { setNotice('Veuillez choisir un fichier vidéo.'); return }
    if (next.size > 150 * 1024 * 1024) { setNotice('Fichier trop volumineux : limite de 150 Mo pour cet aperçu.'); return }
    if (url) URL.revokeObjectURL(url)
    setFile(next)
    setUrl(URL.createObjectURL(next))
    setNotice('Vidéo chargée. Les réglages ci-dessous modifient l’aperçu.')
  }

  return <section className="video-studio">
    <div className="page-heading"><div className="eyebrow">KENNETH AI · VIDEO WORKSPACE</div><h1>Video Studio</h1><p>Préparez une vidéo à partir d’une idée ou importez un clip pour travailler son apparence.</p></div>
    <div className="video-mode-switch"><button className={mode === 'generate' ? 'active' : ''} onClick={() => setMode('generate')}>✧ Générer une vidéo</button><button className={mode === 'edit' ? 'active' : ''} onClick={() => setMode('edit')}>✂ Modifier une vidéo</button></div>
    <div className="video-workspace-grid">
      <div className="panel video-preview-panel">
        <div className="video-panel-heading"><div><div className="eyebrow">APERÇU</div><h2>{file ? file.name : 'Votre espace vidéo'}</h2></div><button className="button-primary" onClick={() => inputRef.current?.click()}>＋ Importer une vidéo</button></div>
        <input ref={inputRef} hidden type="file" accept="video/*" onChange={e => chooseVideo(e.target.files?.[0])}/>
        {url ? <video className="video-preview" src={url} controls playsInline style={{filter: previewFilter}}/> : <button className="video-empty" onClick={() => inputRef.current?.click()}><span>▶</span><b>Importer un fichier vidéo</b><small>MP4, WebM, MOV… · 150 Mo maximum</small></button>}
        <div className="video-notice" role="status">{notice}</div>
        {file && <div className="video-file-meta"><span>{file.type || 'Vidéo'}</span><span>{(file.size / 1024 / 1024).toFixed(1)} Mo</span><button className="button-quiet" onClick={() => { if(url) URL.revokeObjectURL(url); setUrl(''); setFile(null); setNotice('Vidéo retirée.'); }}>Retirer</button></div>}
      </div>
      <div className="panel video-controls-panel">
        <div className="eyebrow">{mode === 'generate' ? 'CRÉATION ASSISTÉE' : 'OUTILS DE MONTAGE'}</div>
        <h2>{mode === 'generate' ? 'Décrivez votre vidéo' : 'Ajuster votre vidéo'}</h2>
        <label>Votre instruction<textarea rows={4} value={prompt} onChange={e => setPrompt(e.target.value)} placeholder={mode === 'generate' ? 'Ex. Une scène cinématographique au coucher du soleil, travelling lent…' : 'Ex. Donne un rendu cinématographique et améliore la luminosité…'}/></label>
        <p className="video-engine-note">L’espace prépare vos consignes. Le moteur de génération vidéo et les opérations d’export avancées seront connectés dans une prochaine étape : aucune vidéo n’est générée ou exportée pour le moment.</p>
        <div className="video-control-divider"/>
        <h3>Filtres d’aperçu</h3>
        <label>Préréglage<select value={effect} onChange={e => setEffect(e.target.value as Effect)}><option value="none">Original</option><option value="cinema">Cinématique</option><option value="mono">Noir & blanc</option><option value="warm">Chaleureux</option><option value="vivid">Couleurs vives</option></select></label>
        <label className="video-range-label">Luminosité <b>{brightness}%</b><input type="range" min="50" max="160" value={brightness} onChange={e => setBrightness(Number(e.target.value))}/></label>
        <label className="video-range-label">Contraste <b>{contrast}%</b><input type="range" min="50" max="180" value={contrast} onChange={e => setContrast(Number(e.target.value))}/></label>
        <label className="video-range-label">Saturation <b>{saturation}%</b><input type="range" min="0" max="180" value={saturation} onChange={e => setSaturation(Number(e.target.value))}/></label>
        <button className="button-quiet" onClick={() => {setEffect('none');setBrightness(100);setContrast(100);setSaturation(100)}}>Réinitialiser les réglages</button>
      </div>
    </div>
    <div className="video-tool-strip"><div><b>✂ Découpage & timeline</b><small>Prévu : couper, fractionner et réorganiser les séquences.</small></div><div><b>✦ Effets & transitions</b><small>Prévu : transitions, filtres et effets visuels.</small></div><div><b>♫ Audio & export</b><small>Prévu : musique, volume, formats et rendu final.</small></div></div>
  </section>
}
