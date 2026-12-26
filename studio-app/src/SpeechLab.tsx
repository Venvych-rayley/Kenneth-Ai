import {useEffect,useRef,useState} from 'react';

export default function SpeechLab(){
 const [recording,setRecording]=useState(false);
 const [status,setStatus]=useState('Prêt à enregistrer');
 const [level,setLevel]=useState(0);
 const [speechActive,setSpeechActive]=useState(false);
 const [voiceSections,setVoiceSections]=useState(0);
 const [duration,setDuration]=useState(0);
 const [audioUrl,setAudioUrl]=useState('');
 const [mimeType,setMimeType]=useState('');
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
 async function startRecording(){
  if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){setStatus('Ce navigateur ne prend pas en charge l’enregistrement audio. Essaie avec Chrome récent.');return;}
  try{
   const stream=await navigator.mediaDevices.getUserMedia({audio:true});
   streamRef.current=stream;
   const context=new AudioContext();
   contextRef.current=context;
   const source=context.createMediaStreamSource(stream);
   const analyser=context.createAnalyser();
   analyser.fftSize=1024;
   source.connect(analyser);
   const recorder=new MediaRecorder(stream);
   recorderRef.current=recorder;
   chunksRef.current=[];
   recorder.ondataavailable=e=>{if(e.data.size>0)chunksRef.current.push(e.data);};
   recorder.onstop=()=>{
    const blob=new Blob(chunksRef.current,{type:recorder.mimeType||'audio/webm'});
    if(urlRef.current)URL.revokeObjectURL(urlRef.current);
    urlRef.current=URL.createObjectURL(blob);
    setAudioUrl(urlRef.current);
    setMimeType(blob.type||'audio/webm');
    setStatus('Enregistrement terminé. Tu peux écouter ou télécharger le fichier.');
    releaseInput();
   };
   sectionCountRef.current=0;
   setVoiceSections(0);
   setDuration(0);
   activeRef.current=false;
   setSpeechActive(false);
   startedAtRef.current=Date.now();
   recorder.start(250);
   setRecording(true);
   setStatus('Enregistrement en cours — parle près du microphone.');
   timerRef.current=window.setInterval(()=>setDuration((Date.now()-startedAtRef.current)/1000),200);
   const samples=new Uint8Array(analyser.fftSize);
   const draw=()=>{
    analyser.getByteTimeDomainData(samples);
    let sum=0;
    for(let i=0;i<samples.length;i++){const v=(samples[i]-128)/128;sum+=v*v;}
    const rms=Math.sqrt(sum/samples.length);
    const normalized=Math.min(100,Math.round(rms*300));
    setLevel(normalized);
    const detected=rms>0.035;
    if(detected&&!activeRef.current){activeRef.current=true;sectionCountRef.current+=1;setVoiceSections(sectionCountRef.current);}
    if(!detected&&activeRef.current){activeRef.current=false;}
    setSpeechActive(detected);
    const canvas=canvasRef.current;
    const ctx=canvas?.getContext('2d');
    if(canvas&&ctx){
     const w=canvas.width,h=canvas.height;
     ctx.clearRect(0,0,w,h);
     ctx.fillStyle='#0b1321';ctx.fillRect(0,0,w,h);
     ctx.strokeStyle='#263754';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,h/2);ctx.lineTo(w,h/2);ctx.stroke();
     ctx.strokeStyle=detected?'#55d6be':'#7184ad';ctx.lineWidth=2;ctx.beginPath();
     for(let i=0;i<samples.length;i++){const x=i/(samples.length-1)*w;const y=h/2+(samples[i]-128)*1.15;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}
     ctx.stroke();
    }
    if(recorder.state==='recording')frameRef.current=requestAnimationFrame(draw);
   };
   draw();
  }catch(error){
   releaseInput();
   setStatus(error instanceof Error?'Microphone indisponible : '+error.message:'Impossible d’accéder au microphone. Vérifie les autorisations.');
  }
 }
 function stopRecording(){
  const recorder=recorderRef.current;
  if(recorder&&recorder.state!=='inactive')recorder.stop();
  stopAnalysis();
  setRecording(false);
  setLevel(0);
 }
 useEffect(()=>()=>{stopAnalysis();if(recorderRef.current&&recorderRef.current.state!=='inactive')recorderRef.current.stop();releaseInput();if(urlRef.current)URL.revokeObjectURL(urlRef.current);},[]);
 return <div className="panel core-panel">
  <div className="eyebrow">07 / ANALYSE AUDIO LOCALE</div>
  <h2>Speech Lab</h2>
  <p className="muted">Enregistre depuis le microphone, observe la forme d’onde et détecte les segments sonores qui ressemblent à de la parole. Le traitement se fait dans le navigateur.</p>
  <div className="speech-status"><span className={recording?'status-dot live':'status-dot'}/>{status}<span className="speech-detection">{speechActive?'Voix détectée':'En attente de voix'}</span></div>
  <canvas ref={canvasRef} className="speech-wave" width="900" height="180" aria-label="Visualisation de la forme d’onde audio"/>
  <div className="speech-metrics">
   <div><small>NIVEAU AUDIO</small><strong>{level}%</strong></div>
   <div><small>SEGMENTS DÉTECTÉS</small><strong>{voiceSections}</strong></div>
   <div><small>DURÉE</small><strong>{duration.toFixed(1)} s</strong></div>
  </div>
  <div className="speech-meter"><span style={{width:level+'%'}}/></div>
  <div className="voice-actions">
   {!recording?<button className="button-primary" onClick={startRecording}>Démarrer l’enregistrement</button>:<button className="button-primary" onClick={stopRecording}>Arrêter et sauvegarder</button>}
  </div>
  {audioUrl&&<div className="speech-playback"><audio controls src={audioUrl}/><a className="button-quiet" href={audioUrl} download="kenneth-ai-recording.webm">Télécharger l’enregistrement</a><small>Format : {mimeType}</small></div>}
  <div className="core-footnote"><b>Limite technique :</b> ce module détecte l’activité sonore avec un seuil d’énergie RMS. Il ne transcrit pas encore les mots. Une véritable reconnaissance vocale indépendante nécessitera ensuite un modèle acoustique et linguistique entraîné, exécuté localement.</div>
 </div>;
}
