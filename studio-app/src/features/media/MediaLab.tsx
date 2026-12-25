import { useState, type FormEvent } from 'react'
import { analyzeKennethImage, analyzeKennethVideo, generateKennethVideo, synthesizeKennethSpeech, transcribeKennethAudio } from '../../lib/mediaClient'
type Result = { title: string; body: string }
export default function MediaLab() {
 const [image,setImage]=useState<File|null>(null),[audio,setAudio]=useState<File|null>(null),[video,setVideo]=useState<File|null>(null)
 const [speech,setSpeech]=useState(''),[rate,setRate]=useState(170),[result,setResult]=useState<Result|null>(null),[audioUrl,setAudioUrl]=useState('')
 const [videoPrompt,setVideoPrompt]=useState('A cinematic sunrise over a peaceful city, hope and new beginnings'),[videoSeconds,setVideoSeconds]=useState(6),[generatedVideoUrl,setGeneratedVideoUrl]=useState('')
 const [busy,setBusy]=useState(false),[error,setError]=useState('')
 async function run(event:FormEvent,task:'image'|'audio'|'video'|'speech'|'generate-video'){
  event.preventDefault();setBusy(true);setError('');setResult(null)
  try{
   if(task==='image'&&image){
    const d=await analyzeKennethImage(image)
    setResult({title:'Analyse de l’image',body:'Description locale : '+(d.caption||'Non disponible')+'\n\nTexte détecté :\n'+(d.text||'Aucun texte détecté')+'\n\nOCR : '+d.ocr_status+'\nDescription : '+d.caption_status})
   } else if(task==='audio'&&audio){
    const d=await transcribeKennethAudio(audio)
    setResult({title:'Transcription audio · '+(d.language||'langue inconnue'),body:d.text||'Aucune parole détectée.'})
   } else if(task==='video'&&video){
    const d=await analyzeKennethVideo(video)
    const frames=d.frames.map(f=>'['+f.time+'s] '+f.caption+'\nTexte : '+(f.text||'—')).join('\n\n')
    setResult({title:'Analyse vidéo · '+d.duration_seconds+'s',body:'TRANSCRIPTION AUDIO\n'+(d.transcription.text||'Aucune parole détectée.')+'\n\nANALYSE DES IMAGES\n'+(frames||'Aucune image analysée.')})
   } else if(task==='generate-video'&&videoPrompt.trim()){
    const url=await generateKennethVideo(videoPrompt,videoSeconds);setGeneratedVideoUrl(url)
    setResult({title:'Vidéo créée par le moteur procédural',body:'Animation graphique générée entièrement par du code Python, sans modèle externe ni API. Ce prototype crée des scènes animées stylisées à partir du texte, pas encore une vidéo photoréaliste.'})
   } else if(task==='speech'&&speech.trim()){
    const url=await synthesizeKennethSpeech(speech,rate);setAudioUrl(url)
    setResult({title:'Voix générée hors ligne',body:'La synthèse vocale a été produite par le moteur vocal installé sur le serveur.'})
   }
  }catch(e){setError(e instanceof Error?e.message:'Le moteur local a rencontré une erreur.')}finally{setBusy(false)}
 }
 return <div className="media-lab">
  <div className="media-intro"><b>Outils multimodaux locaux</b><p>Les fichiers sont traités par les moteurs du serveur privé, sans API d’inférence payante.</p></div>
  <div className="media-grid">
   <form className="media-card" onSubmit={e=>run(e,'image')}><span>01 · VISION</span><h2>Lire une image</h2><p>Extraire le texte (OCR) et générer une description locale.</p><input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>setImage(e.target.files?.[0]??null)} required/><button className="button-primary" disabled={busy||!image}>Analyser l’image</button></form>
   <form className="media-card" onSubmit={e=>run(e,'audio')}><span>02 · SPEECH TO TEXT</span><h2>Transcrire un audio</h2><p>Reconnaissance vocale locale avec Whisper.</p><input type="file" accept="audio/*" onChange={e=>setAudio(e.target.files?.[0]??null)} required/><button className="button-primary" disabled={busy||!audio}>Transcrire l’audio</button></form>
   <form className="media-card" onSubmit={e=>run(e,'video')}><span>03 · VIDEO INTELLIGENCE</span><h2>Analyser une vidéo</h2><p>Transcrire le son et examiner des images clés.</p><input type="file" accept="video/mp4,video/webm,video/quicktime" onChange={e=>setVideo(e.target.files?.[0]??null)} required/><button className="button-primary" disabled={busy||!video}>Analyser la vidéo</button></form>
   <form className="media-card" onSubmit={e=>run(e,'generate-video')}><span>05 · CODE-BASED VIDEO</span><h2>Créer une vidéo depuis un texte</h2><p>Le moteur dessine et anime une scène originale par programmation, sans API d’inférence.</p><textarea value={videoPrompt} onChange={e=>setVideoPrompt(e.target.value)} rows={3} maxLength={1200}/><label className="rate-label">Durée : {videoSeconds} secondes<input type="range" min="3" max="12" value={videoSeconds} onChange={e=>setVideoSeconds(Number(e.target.value))}/></label><button className="button-primary" disabled={busy||!videoPrompt.trim()}>Générer la vidéo</button></form>
   <form className="media-card" onSubmit={e=>run(e,'speech')}><span>04 · TEXT TO SPEECH</span><h2>Créer une voix</h2><p>Convertir un texte en audio avec une voix installée sur le serveur.</p><textarea value={speech} onChange={e=>setSpeech(e.target.value)} maxLength={5000} rows={4} placeholder="Écris le texte à prononcer…"/><label className="rate-label">Vitesse : {rate}<input type="range" min="100" max="240" value={rate} onChange={e=>setRate(Number(e.target.value))}/></label><button className="button-primary" disabled={busy||!speech.trim()}>Générer la voix</button></form>
  </div>
  {busy&&<div className="media-result">Le moteur local travaille… Le premier chargement peut être long.</div>}
  {error&&<div className="assistant-error">{error}</div>}
  {result&&<section className="media-result"><h2>{result.title}</h2><pre>{result.body}</pre>{audioUrl&&<audio controls src={audioUrl}/ >}{generatedVideoUrl&&<video controls playsInline src={generatedVideoUrl} style={{width:'100%',maxWidth:420,borderRadius:12,marginTop:12}}/>}</section>}
 </div>
}