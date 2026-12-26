import {useEffect,useRef,useState} from 'react';

type ASROutput={text:string};
type Transcriber=(audio:Float32Array,options?:Record<string,unknown>)=>Promise<ASROutput>;
const MODEL_ID='onnx-community/whisper-tiny';

export default function SpeechLab(){
 const [recording,setRecording]=useState(false);
 const [status,setStatus]=useState('Prêt : importe un audio ou enregistre ta voix.');
 const [level,setLevel]=useState(0);
 const [speechActive,setSpeechActive]=useState(false);
 const [voiceSections,setVoiceSections]=useState(0);
 const [duration,setDuration]=useState(0);
 const [audioUrl,setAudioUrl]=useState('');
 const [mimeType,setMimeType]=useState('');
 const [audioBlob,setAudioBlob]=useState<Blob|null>(null);
 const [fileName,setFileName]=useState('');
 const [loadingModel,setLoadingModel]=useState(false);
 const [transcribing,setTranscribing]=useState(false);
 const [modelProgress,setModelProgress]=useState('');
 const [transcript,setTranscript]=useState('');
 const [error,setError]=useState('');
 const recorderRef=useRef<MediaRecorder|null>(null);
 const streamRef=useRef<MediaStream|null>(null);
 const contextRef=useRef<AudioContext|null>(null);
 const frameRef=useRef<number>(0);
 const canvasRef=useRef<HTMLCanvasElement|null>(null);
 const activeRef=useRef(false);
 const sectionCountRef=useRef(0);
 const startedAtRef=useRef(0);
 const timerRef=useRef<number|undefined>(undefined);
 const chunksRef=useRef<BlobPart[]>([]);
 const urlRef=useRef('');
 const fileInputRef=useRef<HTMLInputElement|null>(null);
 const transcriberRef=useRef<Transcriber|null>(null);
 function stopAnalysis(){
  cancelAnimationFrame(frameRef.current);
  if(timerRef.current!==undefined)window.clearInterval(timerRef.current);
  timerRef.current=undefined;
  if(activeRef.current){activeRef.current=false;setSpeechActive(false);}
 }
 function releaseInput(){
  streamRef.current?.getTracks().forEach(track=>track.stop());
  streamRef.current=null;
  if(contextRef.current){void contextRef.current.close();contextRef.current=null;}
 }
 function setCurrentAudio(blob:Blob,name:string){
  if(urlRef.current)URL.revokeObjectURL(urlRef.current);
  urlRef.current=URL.createObjectURL(blob);
  setAudioUrl(urlRef.current);setAudioBlob(blob);setFileName(name);setMimeType(blob.type||'audio');
  setTranscript('');setError('');
 }
 async function startRecording(){
  if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){setStatus('Ce navigateur ne prend pas en charge l’enregistrement audio. Essaie avec Chrome récent.');return;}
  try{
   const stream=await navigator.mediaDevices.getUserMedia({audio:true});
   streamRef.current=stream;
   const context=new AudioContext();contextRef.current=context;
   const source=context.createMediaStreamSource(stream);const analyser=context.createAnalyser();analyser.fftSize=1024;source.connect(analyser);
   const recorder=new MediaRecorder(stream);recorderRef.current=recorder;chunksRef.current=[];
   recorder.ondataavailable=e=>{if(e.data.size>0)chunksRef.current.push(e.data);};
   recorder.onstop=()=>{
    const blob=new Blob(chunksRef.current,{type:recorder.mimeType||'audio/webm'});
    setCurrentAudio(blob,'Enregistrement microphone.webm');
    setStatus('Enregistrement terminé. Appuie sur « Transcrire » pour reconnaître les paroles.');
    releaseInput();
   };
   sectionCountRef.current=0;setVoiceSections(0);setDuration(0);activeRef.current=false;setSpeechActive(false);startedAtRef.current=Date.now();
   recorder.start(250);setRecording(true);setStatus('Enregistrement en cours — parle près du microphone.');
   timerRef.current=window.setInterval(()=>setDuration((Date.now()-startedAtRef.current)/1000),200);
   const samples=new Uint8Array(analyser.fftSize);
   const draw=()=>{
    analyser.getByteTimeDomainData(samples);let sum=0;
    for(let i=0;i<samples.length;i++){const v=(samples[i]-128)/128;sum+=v*v;}
    const rms=Math.sqrt(sum/samples.length);const normalized=Math.min(100,Math.round(rms*300));setLevel(normalized);
    const detected=rms>0.035;
    if(detected&&!activeRef.current){activeRef.current=true;sectionCountRef.current+=1;setVoiceSections(sectionCountRef.current);}
    if(!detected&&activeRef.current)activeRef.current=false;setSpeechActive(detected);
    const canvas=canvasRef.current;const ctx=canvas?.getContext('2d');
    if(canvas&&ctx){const w=canvas.width,h=canvas.height;ctx.clearRect(0,0,w,h);ctx.fillStyle='#0b1321';ctx.fillRect(0,0,w,h);ctx.strokeStyle='#263754';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,h/2);ctx.lineTo(w,h/2);ctx.stroke();ctx.strokeStyle=detected?'#55d6be':'#7184ad';ctx.lineWidth=2;ctx.beginPath();for(let i=0;i<samples.length;i++){const x=i/(samples.length-1)*w;const y=h/2+(samples[i]-128)*1.15;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.stroke();}
    if(recorder.state==='recording')frameRef.current=requestAnimationFrame(draw);
   };draw();
  }catch(e){releaseInput();setStatus(e instanceof Error?'Microphone indisponible : '+e.message:'Impossible d’accéder au microphone. Vérifie les autorisations.');}
 }
 function stopRecording(){
  const recorder=recorderRef.current;if(recorder&&recorder.state!=='inactive')recorder.stop();
  stopAnalysis();setRecording(false);setLevel(0);
 }
 async function loadTranscriber(){
  if(transcriberRef.current)return transcriberRef.current;
  setLoadingModel(true);setModelProgress('Chargement du moteur multilingue Whisper…');
  try{
   const {pipeline}=await import('@huggingface/transformers');
   const progress=(event:{status?:string; progress?:number; file?:string})=>{
    if(event.status==='progress'&&typeof event.progress==='number')setModelProgress('Téléchargement du modèle : '+Math.round(event.progress)+'%');
    else if(event.status==='done')setModelProgress('Modèle chargé en mémoire.');
    else if(event.status==='initiate')setModelProgress('Préparation des fichiers du modèle…');
   };
   const opts={dtype:'q8' as const,progress_callback:progress};
   let transcriber:Transcriber;
   if('gpu' in navigator){
    try{transcriber=await pipeline('automatic-speech-recognition',MODEL_ID,{...opts,device:'webgpu'}) as unknown as Transcriber;}
    catch{setModelProgress('WebGPU indisponible : passage au moteur de calcul compatible.');transcriber=await pipeline('automatic-speech-recognition',MODEL_ID,opts) as unknown as Transcriber;}
   }else transcriber=await pipeline('automatic-speech-recognition',MODEL_ID,opts) as unknown as Transcriber;
   transcriberRef.current=transcriber;setModelProgress('Whisper multilingue est prêt.');return transcriber;
  }finally{setLoadingModel(false);}
 }
 async function transcribe(){
  if(!audioBlob){setError('Enregistre ou importe un fichier audio avant de lancer la transcription.');return;}
  setTranscribing(true);setError('');setTranscript('');
  try{
   setStatus('Préparation de l’audio : conversion en mono 16 kHz…');
   const bytes=await audioBlob.arrayBuffer();
   const decodeContext=new AudioContext();
   try{
    const decoded=await decodeContext.decodeAudioData(bytes);
    const sampleRate=16000;
    const offline=new OfflineAudioContext(1,Math.max(1,Math.ceil(decoded.duration*sampleRate)),sampleRate);
    const source=offline.createBufferSource();source.buffer=decoded;source.connect(offline.destination);
    const resampled=await offline.startRendering();
    const samples=resampled.getChannelData(0);
    setStatus('Chargement du modèle de reconnaissance vocale multilingue…');
    const transcriber=await loadTranscriber();
    setStatus('Analyse et transcription en cours. La langue est détectée automatiquement…');
    const result=await transcriber(samples,{chunk_length_s:30,stride_length_s:5});
    const text=result.text?.trim()||'Aucune parole claire détectée.';
    setTranscript(text);setStatus('Transcription terminée. Vérifie les noms propres et les passages peu audibles.');
   }finally{await decodeContext.close();}
  }catch(e){const message=e instanceof Error?e.message:'Erreur inconnue';setError('La transcription a échoué : '+message);setStatus('Impossible de terminer la transcription.');}
  finally{setTranscribing(false);}
 }
 function onFileChange(event:React.ChangeEvent<HTMLInputElement>){
  const file=event.target.files?.[0];if(!file)return;
  if(!file.type.startsWith('audio/')){setError('Choisis un fichier audio (MP3, WAV, M4A, OGG ou WebM).');return;}
  setCurrentAudio(file,file.name);setStatus('Fichier chargé. Prêt pour la transcription multilingue.');setDuration(0);
 }
 async function copyTranscript(){try{await navigator.clipboard.writeText(transcript);setStatus('Transcription copiée dans le presse-papiers.');}catch{setError('Copie indisponible : sélectionne le texte manuellement.');}}
 useEffect(()=>()=>{stopAnalysis();if(recorderRef.current&&recorderRef.current.state!=='inactive')recorderRef.current.stop();releaseInput();if(urlRef.current)URL.revokeObjectURL(urlRef.current);},[]);
 return <div className="panel core-panel">
  <div className="eyebrow">07 / RECONNAISSANCE VOCALE MULTILINGUE</div>
  <h2>Voice Lab · Transcription IA</h2>
  <p className="muted">Transcris des enregistrements ou des fichiers audio dans leur langue d’origine. Le modèle Whisper multilingue détecte automatiquement la langue et traite l’audio directement dans ton navigateur, sans API de transcription payante.</p>
  <div className="speech-status"><span className={recording?'status-dot live':'status-dot'}/>{status}<span className="speech-detection">{speechActive?'Voix détectée':'Analyse vocale'}</span></div>
  <canvas ref={canvasRef} className="speech-wave" width="900" height="180" aria-label="Visualisation de la forme d’onde audio"/>
  <div className="speech-metrics"><div><small>NIVEAU AUDIO</small><strong>{level}%</strong></div><div><small>SEGMENTS DÉTECTÉS</small><strong>{voiceSections}</strong></div><div><small>DURÉE ENREGISTRÉE</small><strong>{duration.toFixed(1)} s</strong></div></div>
  <div className="speech-meter"><span style={{width:level+'%'}}/></div>
  <div className="voice-actions">
   {!recording?<button className="button-primary" onClick={startRecording}>Démarrer l’enregistrement</button>:<button className="button-primary" onClick={stopRecording}>Arrêter et sauvegarder</button>}
   <button className="button-quiet" onClick={()=>fileInputRef.current?.click()} disabled={recording}>Importer un audio</button>
   <input ref={fileInputRef} type="file" accept="audio/*,.mp3,.wav,.m4a,.ogg,.webm,.flac" hidden onChange={onFileChange}/>
  </div>
  {audioUrl&&<div className="speech-playback"><audio controls src={audioUrl}/><a className="button-quiet" href={audioUrl} download={fileName||'kenneth-ai-audio'}>Télécharger l’audio</a><small>Fichier : {fileName} · {mimeType}</small></div>}
  <div className="transcription-panel">
   <div className="transcription-heading"><div><div className="eyebrow">WHISPER · MULTILINGUAL ASR</div><b>Texte reconnu</b></div><span className="visual-kind">Détection automatique</span></div>
   <button className="button-primary" onClick={()=>void transcribe()} disabled={!audioBlob||recording||transcribing||loadingModel}>{transcribing?'Transcription en cours…':'Transcrire l’audio'}</button>
   {(loadingModel||modelProgress)&&<p className="core-footnote">{modelProgress||'Chargement du modèle…'} La première utilisation nécessite le téléchargement des poids du modèle ; la taille peut être importante selon la variante distribuée et la mémoire de ton téléphone.</p>}
   {transcript&&<><textarea className="transcript-output" value={transcript} readOnly rows={8} aria-label="Texte transcrit"/><button className="button-quiet" onClick={()=>void copyTranscript()}>Copier la transcription</button></>}
   {error&&<p className="transcription-error" role="alert">{error}</p>}
  </div>
  <div className="core-footnote"><b>À savoir :</b> le moteur utilise Whisper Tiny multilingue en calcul local (WebGPU si disponible, sinon moteur compatible). Il prend en charge de nombreuses langues, mais pas absolument toutes, et la précision varie selon l’accent, le bruit et la qualité de l’enregistrement. Les fichiers audio sont traités sur ton appareil après téléchargement initial du modèle ; aucune API payante n’est appelée.</div>
 </div>;
}
