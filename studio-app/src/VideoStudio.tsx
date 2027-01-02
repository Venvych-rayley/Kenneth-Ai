import { useEffect, useMemo, useRef, useState } from 'react'
import CharacterStudio from './CharacterStudio'
import ModelLibrary from './ModelLibrary'

type Effect = 'none' | 'cinema' | 'mono' | 'warm' | 'vivid' | 'dream' | 'vintage' | 'noir' | 'cyber' | 'sunset' | 'cold' | 'matte' | 'bleach' | 'soft' | 'crisp'
type OverlayEffect = 'none' | 'vhs' | 'glitch' | 'vignette' | 'grain' | 'scanlines' | 'lightleak'
type Panel = 'compositing' | 'framing' | 'edit' | 'color' | 'effects' | 'audio' | 'captions' | 'ai' | 'motion' | 'transitions' | 'vfx' | 'export'
type Transition = 'cut' | 'fade' | 'fade-black' | 'slide' | 'zoom'
type VideoClip = { id: string; file: File; url: string; duration: number; sourceStart?: number; sourceEnd?: number; transitionIn: Transition; transitionDuration: number }
type SegmentGrade = {id:string;clipId:string;start:number;brightness:number;contrast:number;saturation:number;temperature:number;exposure:number;vibrance:number}
type AudioTrack = { id: string; file: File; url: string; offset: number; volume: number; duration?: number }
type ImageKeyframe = {time:number;x:number;y:number;scale:number;opacity:number;rotation:number}
type ImageLayer = { id:string; file:File; url:string; image:HTMLImageElement; x:number; y:number; scale:number; opacity:number; rotation:number; flipX:boolean; keyframes:ImageKeyframe[]; category?:'image'|'character-skin'|'character-hair'|'character-clothing'|'watermark'|'sticker'|'prop'; hue?:number; saturation?:number; brightness?:number }
type CubeLut = { name:string; size:number; domainMin:[number,number,number]; domainMax:[number,number,number]; values:Float32Array }
type SpeechResultEvent={resultIndex:number;results:ArrayLike<{isFinal:boolean;0:{transcript:string}}>}
type SpeechRecognitionLike={lang:string;continuous:boolean;interimResults:boolean;onresult:((event:SpeechResultEvent)=>void)|null;onerror:((event:{error?:string})=>void)|null;onend:(()=>void)|null;start:()=>void;stop:()=>void}
const effects: Record<Effect, string> = {
  none: 'none',
  cinema: 'contrast(1.16) saturate(.88) brightness(.92)',
  mono: 'grayscale(1) contrast(1.12)',
  warm: 'sepia(.22) saturate(1.18) brightness(1.04)',
  vivid: 'saturate(1.45) contrast(1.08)',
  dream: 'brightness(1.08) saturate(.82) blur(.25px)',
  vintage: 'sepia(.32) contrast(1.08) saturate(.78)',
  noir: 'grayscale(1) contrast(1.42) brightness(.88)',
  cyber: 'hue-rotate(155deg) saturate(1.65) contrast(1.2)',
  sunset: 'sepia(.34) saturate(1.55) hue-rotate(-12deg) contrast(1.08)',
  cold: 'saturate(.82) hue-rotate(175deg) contrast(1.08)',
  matte: 'contrast(.88) brightness(1.08) saturate(.78)',
  bleach: 'contrast(1.35) saturate(.52) brightness(1.08)',
  soft: 'brightness(1.06) saturate(.88) blur(.45px)',
  crisp: 'contrast(1.24) saturate(1.12)',
}
const panels: {id:Panel; label:string; icon:string}[] = [
  {id:'compositing',label:'Calques',icon:'▧'}, {id:'framing',label:'Cadrage',icon:'▣'}, {id:'edit',label:'Éditer',icon:'✂'}, {id:'color',label:'Couleurs',icon:'◐'}, {id:'effects',label:'Effets',icon:'✦'},
  {id:'audio',label:'Audio',icon:'♫'}, {id:'captions',label:'Textes',icon:'T'},
  {id:'ai',label:'IA',icon:'✧'}, {id:'motion',label:'Keyframes',icon:'◇'}, {id:'transitions',label:'Transitions',icon:'⇢'},
  {id:'vfx',label:'VFX',icon:'✧'}, {id:'export',label:'Exporter',icon:'↓'},
]

export default function VideoStudio() {
  const [file, setFile] = useState<File | null>(null)
  const [clips, setClips] = useState<VideoClip[]>([])
  const [activeClipId, setActiveClipId] = useState('')
  const [activeTransition,setActiveTransition]=useState<Transition>('cut')
  const [transitionPreviewKey,setTransitionPreviewKey]=useState(0)
  const [url, setUrl] = useState('')
  const [effect, setEffect] = useState<Effect>('none')
  const [overlayEffect, setOverlayEffect] = useState<OverlayEffect>('none')
  const [playbackSpeed, setPlaybackSpeed] = useState(1)
  const [cameraEffect,setCameraEffect]=useState<'none'|'shake'|'impact'|'flash'|'zoom'|'pan-left'|'pan-right'|'tilt-up'|'tilt-down'|'roll'>('none')
  const [cameraIntensity,setCameraIntensity]=useState(55)
  const [rotation, setRotation] = useState(0)
  const [mirror, setMirror] = useState(false)
  const [frameZoom,setFrameZoom]=useState(100)
  const [frameX,setFrameX]=useState(0)
  const [frameY,setFrameY]=useState(0)
  const [safeGuides,setSafeGuides]=useState(true)
  const [aspect, setAspect] = useState<'16:9'|'9:16'|'1:1'|'4:5'>('16:9')
  const [brightness, setBrightness] = useState(100)
  const [contrast, setContrast] = useState(100)
  const [saturation, setSaturation] = useState(100)
  const [temperature, setTemperature] = useState(0)
  const [hue, setHue] = useState(0)
  const [exposure, setExposure] = useState(0)
  const [vibrance, setVibrance] = useState(100)
  const [shadowTint,setShadowTint]=useState('#263b70')
  const [midTint,setMidTint]=useState('#9b7650')
  const [highlightTint,setHighlightTint]=useState('#ffd49a')
  const [shadowMix,setShadowMix]=useState(0)
  const [midMix,setMidMix]=useState(0)
  const [highlightMix,setHighlightMix]=useState(0)
  type CurvePoint={x:number;y:number}
  type CurveChannel='Master'|'Rouge'|'Vert'|'Bleu'
  const defaultCurve:CurvePoint[]=[{x:0,y:0},{x:64,y:64},{x:128,y:128},{x:192,y:192},{x:255,y:255}]
  const [curvePoints,setCurvePoints]=useState<Record<CurveChannel,CurvePoint[]>>({Master:defaultCurve.map(p=>({...p})),Rouge:defaultCurve.map(p=>({...p})),Vert:defaultCurve.map(p=>({...p})),Bleu:defaultCurve.map(p=>({...p}))})
  const [curveDrag,setCurveDrag]=useState<{channel:CurveChannel;index:number}|null>(null)
  const [curveSelected,setCurveSelected]=useState<{channel:CurveChannel;index:number}|null>(null)
  type CurveProfile={id:string;name:string;createdAt:string;points:Record<CurveChannel,CurvePoint[]>}
  const [curveProfileName,setCurveProfileName]=useState('')
  const [curveProfiles,setCurveProfiles]=useState<CurveProfile[]>(()=>{try{return typeof window!=='undefined'?JSON.parse(localStorage.getItem('kenneth-video-curve-profiles')||'[]'):[]}catch{return []}})
  const curveProfileInputRef=useRef<HTMLInputElement>(null)
  useEffect(()=>{try{localStorage.setItem('kenneth-video-curve-profiles',JSON.stringify(curveProfiles))}catch{setNotice('Stockage local saturé : exportez vos profils pour les conserver.')}},[curveProfiles])
  const [cubeLut,setCubeLut]=useState<CubeLut|null>(null)
  const lutInputRef=useRef<HTMLInputElement>(null)
  const [panel, setPanel] = useState<Panel>('color')
  const [toolPageOpen,setToolPageOpen]=useState(false)
  const activePanelLabel=panels.find(item=>item.id===panel)?.label??'Outil'
  const [colorSection,setColorSection]=useState<'looks'|'auto'|'basic'|'curves'|'wheels'|'lut'>('looks')
  const [curveGraphTab,setCurveGraphTab]=useState<CurveChannel>('Master')
  type EditorHistorySnapshot={effect:Effect;overlayEffect:OverlayEffect;brightness:number;contrast:number;saturation:number;temperature:number;hue:number;exposure:number;vibrance:number;frameZoom:number;frameX:number;frameY:number;rotation:number;mirror:boolean;playbackSpeed:number;curvePoints:Record<CurveChannel,CurvePoint[]>}
  const [undoStack,setUndoStack]=useState<EditorHistorySnapshot[]>([])
  const [redoStack,setRedoStack]=useState<EditorHistorySnapshot[]>([])
  const historyApplyingRef=useRef(false)
  const historySnapshot:EditorHistorySnapshot={effect,overlayEffect,brightness,contrast,saturation,temperature,hue,exposure,vibrance,frameZoom,frameX,frameY,rotation,mirror,playbackSpeed,curvePoints}
  const historySnapshotRef=useRef<EditorHistorySnapshot|null>(null)
  useEffect(()=>{const previous=historySnapshotRef.current;if(previous&&!historyApplyingRef.current&&JSON.stringify(previous)!==JSON.stringify(historySnapshot)){setUndoStack(stack=>[...stack.slice(-39),previous]);setRedoStack([])}historySnapshotRef.current=historySnapshot;historyApplyingRef.current=false},[effect,overlayEffect,brightness,contrast,saturation,temperature,hue,exposure,vibrance,frameZoom,frameX,frameY,rotation,mirror,playbackSpeed,curvePoints])
  function restoreEditorSnapshot(snapshot:EditorHistorySnapshot){historyApplyingRef.current=true;setEffect(snapshot.effect);setOverlayEffect(snapshot.overlayEffect);setBrightness(snapshot.brightness);setContrast(snapshot.contrast);setSaturation(snapshot.saturation);setTemperature(snapshot.temperature);setHue(snapshot.hue);setExposure(snapshot.exposure);setVibrance(snapshot.vibrance);setFrameZoom(snapshot.frameZoom);setFrameX(snapshot.frameX);setFrameY(snapshot.frameY);setRotation(snapshot.rotation);setMirror(snapshot.mirror);setPlaybackSpeed(snapshot.playbackSpeed);setCurvePoints(snapshot.curvePoints);historySnapshotRef.current=snapshot}
  function undoEditorChange(){if(!undoStack.length){setNotice('Aucune modification à annuler.');return}const previous=undoStack[undoStack.length-1];setUndoStack(stack=>stack.slice(0,-1));setRedoStack(stack=>[...stack,historySnapshot]);restoreEditorSnapshot(previous);setNotice('Dernière modification annulée.')}
  function redoEditorChange(){if(!redoStack.length){setNotice('Aucune modification à rétablir.');return}const next=redoStack[redoStack.length-1];setRedoStack(stack=>stack.slice(0,-1));setUndoStack(stack=>[...stack,historySnapshot]);restoreEditorSnapshot(next);setNotice('Modification rétablie.')}
  const [prompt, setPrompt] = useState('')
  const [mode, setMode] = useState<'generate' | 'edit'>('edit')
  const [duration, setDuration] = useState(0)
  const [playheadTime,setPlayheadTime]=useState(0)
  const [timelineMarkers,setTimelineMarkers]=useState<Array<{id:string;clipId:string;time:number;label:string}>>([])
  const [segmentGrades,setSegmentGrades]=useState<SegmentGrade[]>([])
  const [trimStart, setTrimStart] = useState(0)
  const [trimEnd, setTrimEnd] = useState(0)
  const [exporting, setExporting] = useState(false)
  const [caption, setCaption] = useState('')
  const [captionPosition, setCaptionPosition] = useState<'top'|'center'|'bottom'>('bottom')
  const [captionDraft,setCaptionDraft]=useState('')
  const [captionStart,setCaptionStart]=useState(0)
  const [captionEnd,setCaptionEnd]=useState(3)
  const [timedCaptions,setTimedCaptions]=useState<Array<{id:string;clipId:string;text:string;start:number;end:number;position:'top'|'center'|'bottom'}>>([])
  const [speechLanguage,setSpeechLanguage]=useState('fr-FR')
  const [speechListening,setSpeechListening]=useState(false)
  const speechRecognitionRef=useRef<SpeechRecognitionLike|null>(null)
  const [audioTracks, setAudioTracks] = useState<AudioTrack[]>([])
  const [audioWaveforms,setAudioWaveforms]=useState<Record<string,number[]>>({})
  const [timelineZoom,setTimelineZoom]=useState(1)
  const [snapEnabled,setSnapEnabled]=useState(true)
  const [imageLayers,setImageLayers]=useState<ImageLayer[]>([])
  const [newLayerCategory,setNewLayerCategory]=useState<NonNullable<ImageLayer['category']>>('image')
  const [exportQuality,setExportQuality]=useState<'720p'|'1080p'|'1440p'|'2160p'>('1080p')
  const [model3dFile,setModel3dFile]=useState<File|null>(null)
  const [model3dName,setModel3dName]=useState('')
  const [model3dUrl,setModel3dUrl]=useState('')
  const [model3dError,setModel3dError]=useState('')
  const model3dInputRef=useRef<HTMLInputElement>(null)
  const [model3dPosition,setModel3dPosition]=useState({x:50,y:50,size:34,opacity:100})
  const [selectedImageLayerId,setSelectedImageLayerId]=useState('')
  const imageLayerDragRef=useRef(false)
  const imageLayerResizeRef=useRef<{id:string;startX:number;startY:number;startScale:number;stageWidth:number}|null>(null)
   const [chromaEnabled,setChromaEnabled]=useState(false)
   const [chromaColor,setChromaColor]=useState<'green'|'blue'>('green')
   const [chromaTolerance,setChromaTolerance]=useState(85)
   const [chromaSoftness,setChromaSoftness]=useState(35)
   const [chromaSpill,setChromaSpill]=useState(35)
   const [manualMaskPoints,setManualMaskPoints]=useState<Array<{x:number;y:number}>>([])
   const [manualMaskMode,setManualMaskMode]=useState<'protect'|'remove'>('protect')
   const [manualMaskEnabled,setManualMaskEnabled]=useState(false)
   const [manualBrushEnabled,setManualBrushEnabled]=useState(false)
   const [manualBrushSize,setManualBrushSize]=useState(4)
   const [manualBrushStrokes,setManualBrushStrokes]=useState<Array<{points:Array<{x:number;y:number}>;mode:'protect'|'remove';size:number}>>([])
   const [maskKeyframes,setMaskKeyframes]=useState<Array<{time:number;points:Array<{x:number;y:number}>;strokes:Array<{points:Array<{x:number;y:number}>;mode:'protect'|'remove';size:number}>}>>([])
   const [vfxBackground,setVfxBackground]=useState<{url:string;image:HTMLImageElement;file:File}|null>(null)
   const [vfxVideoBackground,setVfxVideoBackground]=useState<{url:string;file:File}|null>(null)
   const vfxPreviewCanvasRef=useRef<HTMLCanvasElement|null>(null)
   const vfxVideoBackgroundInputRef=useRef<HTMLInputElement>(null)
   const vfxBackgroundInputRef=useRef<HTMLInputElement>(null)
  const imageInputRef=useRef<HTMLInputElement>(null)
  const [zoomStart, setZoomStart] = useState(100)
  const [zoomEnd, setZoomEnd] = useState(110)
  const [notice, setNotice] = useState('Importez une vidéo pour commencer.')
  const ModelViewer3D='model-viewer' as any
  useEffect(()=>{if(document.querySelector('script[data-kenneth-model-viewer]'))return;const script=document.createElement('script');script.type='module';script.src='https://ajax.googleapis.com/ajax/libs/model-viewer/4.4.0/model-viewer.min.js';script.dataset.kennethModelViewer='true';script.onerror=()=>setModel3dError('Le visualiseur 3D n’a pas pu être chargé. Vérifiez la connexion internet.');document.head.appendChild(script)},[])
  useEffect(()=>()=>{if(model3dUrl)URL.revokeObjectURL(model3dUrl)},[model3dUrl])
  const videoRef = useRef<HTMLVideoElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const audioInputRef = useRef<HTMLInputElement>(null)
   const activeSegmentGrade=segmentGrades.filter(s=>s.clipId===activeClipId&&s.start<=playheadTime).sort((a,b)=>b.start-a.start)[0]
   const previewFilter = useMemo(() => `${effects[effect]} brightness(${(activeSegmentGrade?.brightness??brightness)*Math.pow(2,(activeSegmentGrade?.exposure??exposure)/100)}%) contrast(${activeSegmentGrade?.contrast??contrast}%) saturate(${(activeSegmentGrade?.saturation??saturation)*(activeSegmentGrade?.vibrance??vibrance)/100}%) sepia(${(activeSegmentGrade?.temperature??temperature)/250}) hue-rotate(${hue}deg)`, [effect,brightness,contrast,saturation,temperature,hue,exposure,vibrance,activeSegmentGrade])
   const curveFilterValues = useMemo(() => {
    const make=(points:CurvePoint[])=>Array.from({length:256},(_,x)=>{
      const sorted=[...points].sort((a,b)=>a.x-b.x)
      const right=sorted.findIndex(p=>p.x>=x)
      if(right<=0)return Math.max(0,Math.min(1,sorted[0].y/255))
      if(right<0)return Math.max(0,Math.min(1,sorted[sorted.length-1].y/255))
      const a=sorted[right-1],b=sorted[right],t=(x-a.x)/Math.max(.001,b.x-a.x)
      return Math.max(0,Math.min(1,(a.y+(b.y-a.y)*t)/255))
    }).map(v=>v.toFixed(4)).join(' ')
    return {master:make(curvePoints.Master),red:make(curvePoints.Rouge),green:make(curvePoints.Vert),blue:make(curvePoints.Bleu)}
  },[curvePoints])

  const srtTimestamp=(seconds:number)=>{const ms=Math.max(0,Math.round(seconds*1000));const h=Math.floor(ms/3600000),m=Math.floor(ms%3600000/60000),s=Math.floor(ms%60000/1000),r=ms%1000;return [h,m,s].map(v=>String(v).padStart(2,'0')).join(':')+','+String(r).padStart(3,'0')}
  async function importSrt(file:File){
    try{const raw=await file.text();const blocks=raw.replace(/\r/g,'').trim().split(/\n\s*\n/);const parsed=blocks.map((block,index)=>{const lines=block.split('\n');const timeLine=lines.findIndex(line=>line.includes('-->'));if(timeLine<0)return null;const match=lines[timeLine].match(/(\d{2}):(\d{2}):(\d{2})[,\.](\d{3})\s*-->\s*(\d{2}):(\d{2}):(\d{2})[,\.](\d{3})/);if(!match)return null;const toSec=(h:string,m:string,s:string,ms:string)=>+h*3600+ +m*60+ +s+ +ms/1000;const start=toSec(match[1],match[2],match[3],match[4]),end=toSec(match[5],match[6],match[7],match[8]);const text=lines.slice(timeLine+1).join(' ').trim();return text&&end>start?{id:'srt-'+Date.now()+'-'+index,clipId:activeClipId,text,start,end,position:captionPosition as 'top'|'center'|'bottom'}:null}).filter((item):item is NonNullable<typeof item>=>!!item);if(!parsed.length){setNotice('Aucun sous-titre SRT valide trouvé.');return}setTimedCaptions(prev=>[...prev.filter(x=>x.clipId!==activeClipId),...parsed].sort((a,b)=>a.start-b.start));setNotice(parsed.length+' sous-titre(s) SRT importé(s) dans le clip actif.')}catch{setNotice('Impossible de lire ce fichier SRT.')}}
  function exportSrt(){const items=timedCaptions.filter(item=>item.clipId===activeClipId).sort((a,b)=>a.start-b.start);if(!items.length){setNotice('Aucun sous-titre à exporter pour ce clip.');return}const content=items.map((item,index)=>(index+1)+'\n'+srtTimestamp(item.start)+' --> '+srtTimestamp(item.end)+'\n'+item.text).join('\n\n');const blob=new Blob(['\uFEFF'+content],{type:'text/plain;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='kenneth-video-subtitles.srt';a.click();URL.revokeObjectURL(url);setNotice(items.length+' sous-titre(s) exporté(s) au format SRT.')}
  function startLiveTranscription(){
    const browser=window as Window & {SpeechRecognition?:new()=>SpeechRecognitionLike;webkitSpeechRecognition?:new()=>SpeechRecognitionLike}
    const Recognition=browser.SpeechRecognition||browser.webkitSpeechRecognition
    if(!Recognition){setNotice('La reconnaissance vocale n’est pas disponible dans ce navigateur. Essayez Chrome à jour.');return}
    if(speechRecognitionRef.current){speechRecognitionRef.current.stop();speechRecognitionRef.current=null}
    try{
      const recognition=new Recognition();recognition.lang=speechLanguage;recognition.continuous=true;recognition.interimResults=true
      recognition.onresult=(event)=>{for(let i=event.resultIndex;i<event.results.length;i++){const result=event.results[i];if(!result.isFinal)continue;const text=result[0]?.transcript?.trim();if(!text)continue;const start=Math.max(0,videoRef.current?.currentTime??playheadTime);const end=start+Math.max(1.2,Math.min(5,text.split(/\\s+/).length*.32));setTimedCaptions(prev=>[...prev,{id:'voice-'+Date.now()+'-'+i,clipId:activeClipId,text,start,end,position:captionPosition}].sort((a,b)=>a.start-b.start));setCaptionStart(end);setCaptionEnd(end+3);setNotice('Phrase reconnue et ajoutée à '+formatTime(start)+'.')}}
      recognition.onerror=(event)=>{setSpeechListening(false);setNotice('Reconnaissance vocale : '+(event.error||'erreur')+'. Vérifiez l’autorisation du microphone et la connexion.')}
      recognition.onend=()=>{setSpeechListening(false);speechRecognitionRef.current=null}
      speechRecognitionRef.current=recognition;recognition.start();setSpeechListening(true);setNotice('Microphone actif. Lancez la lecture de la vidéo près du téléphone pour capter la voix.')
    }catch{setSpeechListening(false);setNotice('Impossible de démarrer le microphone. Vérifiez les autorisations du navigateur.')}
  }
  function stopLiveTranscription(){speechRecognitionRef.current?.stop();speechRecognitionRef.current=null;setSpeechListening(false);setNotice('Écoute vocale arrêtée. Les phrases reconnues restent dans la timeline.')}
  function addTimedCaption(){
    const text=captionDraft.trim()
    if(!text){setNotice('Saisissez le texte du sous-titre.');return}
    const start=Math.max(0,captionStart),end=Math.max(start+.2,captionEnd)
    setTimedCaptions(prev=>[...prev,{id:Date.now().toString(),clipId:activeClipId,text,start,end,position:captionPosition}].sort((a,b)=>a.start-b.start))
    setCaptionDraft('');setNotice('Sous-titre ajouté de '+formatTime(start)+' à '+formatTime(end)+'.')
  }
  function addTimelineMarker(){
    const time=videoRef.current?.currentTime??playheadTime
    const existing=timelineMarkers.find(m=>m.clipId===activeClipId&&Math.abs(m.time-time)<.2)
    if(existing){setNotice('Un repère existe déjà à proximité.');return}
    const marker={id:Date.now().toString(),clipId:activeClipId,time,label:'Repère '+(timelineMarkers.filter(m=>m.clipId===activeClipId).length+1)}
    setTimelineMarkers(prev=>[...prev,marker].sort((a,b)=>a.time-b.time))
    setNotice('Repère ajouté à '+formatTime(time)+'.')
  }
  function jumpToMarker(marker:{time:number;clipId:string}){
    const clip=clips.find(c=>c.id===marker.clipId)
    if(clip)activateClip(clip)
    setPlayheadTime(marker.time)
    if(videoRef.current){videoRef.current.currentTime=marker.time;videoRef.current.pause()}
  }
  function addColorCut(){
    const time=videoRef.current?.currentTime??playheadTime
    if(time<.1||time>=duration-.1){setNotice('Placez la lecture à au moins 0,1 s du début et de la fin.');return}
    if(segmentGrades.some(s=>s.clipId===activeClipId&&Math.abs(s.start-time)<.15)){setNotice('Une coupe existe déjà à cet endroit.');return}
    setSegmentGrades(prev=>[...prev,{id:Date.now().toString(),clipId:activeClipId,start:time,brightness,saturation,contrast,temperature,exposure,vibrance}].sort((a,b)=>a.start-b.start))
    setNotice('Point de coupe ajouté. Modifiez les couleurs puis enregistrez-les sur ce segment.')
  }
  function saveGradeToSegment(){
    const time=videoRef.current?.currentTime??playheadTime
    const segment=[...segmentGrades].filter(s=>s.clipId===activeClipId&&s.start<=time).sort((a,b)=>b.start-a.start)[0]
    if(!segment){setNotice('Créez d’abord une coupe pour définir un segment indépendant.');return}
    setSegmentGrades(prev=>prev.map(s=>s.id===segment.id?{...s,brightness,contrast,saturation,temperature,exposure,vibrance}:s))
    setNotice('Étalonnage enregistré pour le segment à partir de '+formatTime(segment.start)+'.')
  }
  function removeColorCut(id:string){setSegmentGrades(prev=>prev.filter(s=>s.id!==id));setNotice('Point de coupe et profil associé supprimés.')}
  function formatTime(value:number){if(!Number.isFinite(value))return '00:00';const m=Math.floor(value/60);const s=Math.floor(value%60);return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`}
  function activateClip(clip:VideoClip){
    setActiveClipId(clip.id);setFile(clip.file);setUrl(clip.url);setDuration(clip.duration);setActiveTransition(clip.transitionIn);setTransitionPreviewKey(v=>v+1)
    setTrimStart(clip.sourceStart??0);setTrimEnd(clip.sourceEnd??clip.duration);setPlayheadTime(clip.sourceStart??0);setNotice('Clip sélectionné dans la timeline.');if(videoRef.current)videoRef.current.currentTime=clip.sourceStart??0
  }
  function chooseVideos(files:FileList|File[]){
    const accepted=Array.from(files).filter(f=>{if(!f.type.startsWith('video/')){setNotice('Un fichier non vidéo a été ignoré.');return false}if(f.size>150*1024*1024){setNotice('Un fichier dépasse 150 Mo et a été ignoré.');return false}return true})
    if(!accepted.length)return
    const added=accepted.map((f,i)=>({id:Date.now()+'-'+i+'-'+Math.random().toString(36).slice(2,7),file:f,url:URL.createObjectURL(f),duration:0,transitionIn:'cut' as Transition,transitionDuration:0.5}))
    setClips(prev=>{const all=[...prev,...added];if(!prev.length){setActiveClipId(all[0].id);setFile(all[0].file);setUrl(all[0].url)}return all})
    setNotice(added.length+' clip(s) ajouté(s).')
  }
  function updateClipTransition(id:string,patch:Partial<Pick<VideoClip,'transitionIn'|'transitionDuration'>>){setClips(prev=>prev.map(c=>c.id===id?{...c,...patch}:c));if(id===activeClipId&&patch.transitionIn)setActiveTransition(patch.transitionIn)}
  function moveClip(index:number,delta:-1|1){setClips(prev=>{const next=[...prev],to=index+delta;if(to<0||to>=next.length)return prev;[next[index],next[to]]=[next[to],next[index]];return next})}
  function reorderClips(fromId:string,toId:string){if(!fromId||!toId||fromId===toId)return;setClips(prev=>{const from=prev.findIndex(c=>c.id===fromId),to=prev.findIndex(c=>c.id===toId);if(from<0||to<0)return prev;const next=[...prev];const [item]=next.splice(from,1);next.splice(to,0,item);return next});setNotice('Ordre des clips modifié dans la timeline.')}
  function splitActiveClip(){
    const clip=clips.find(c=>c.id===activeClipId);const video=videoRef.current
    if(!clip||!video){setNotice('Sélectionnez un clip avant de le diviser.');return}
    const start=clip.sourceStart??0;const end=clip.sourceEnd??clip.duration;const cut=video.currentTime
    if(cut<=start+.15||cut>=end-.15){setNotice('Placez la tête de lecture au milieu du clip, à au moins 0,15 s de ses bords.');return}
    const second:VideoClip={...clip,id:Date.now().toString()+'-split',sourceStart:cut,sourceEnd:end,transitionIn:'cut',transitionDuration:.5}
    const first:VideoClip={...clip,sourceStart:start,sourceEnd:cut}
    setClips(prev=>{const index=prev.findIndex(c=>c.id===clip.id);if(index<0)return prev;const next=[...prev];next.splice(index,1,first,second);return next})
    setSegmentGrades(prev=>prev.map(s=>s.clipId===clip.id&&s.start>=cut?{...s,clipId:second.id}:s));setActiveClipId(second.id);setFile(second.file);setUrl(second.url);setDuration(second.duration);setTrimStart(cut);setTrimEnd(end);setPlayheadTime(cut);setActiveTransition('cut');setTransitionPreviewKey(v=>v+1)
    setNotice('Clip divisé en deux éléments indépendants dans la timeline. Les deux conservent le même fichier source.')
  }
  function applyClipTrim(){
    const clip=clips.find(c=>c.id===activeClipId);if(!clip)return
    const start=Math.max(0,Math.min(trimStart,duration-.1));const end=Math.max(start+.1,Math.min(trimEnd,duration))
    setClips(prev=>prev.map(c=>c.id===activeClipId?{...c,sourceStart:start,sourceEnd:end}:c))
    if(videoRef.current){videoRef.current.currentTime=start;videoRef.current.pause()}
    setTrimStart(start);setTrimEnd(end);setPlayheadTime(start);setNotice('Poignées de découpage appliquées à ce clip dans la timeline.')
  }
  function removeClip(id:string){
    const target=clips.find(c=>c.id===id)
    const rest=clips.filter(c=>c.id!==id);setClips(rest);if(target&&!rest.some(c=>c.url===target.url))URL.revokeObjectURL(target.url)
    if(id===activeClipId){if(rest[0])activateClip(rest[0]);else{setActiveClipId('');setFile(null);setUrl('');setDuration(0);setTrimStart(0);setTrimEnd(0)}}
    setNotice('Clip retiré.')
  }
  async function chooseAudio(files:FileList|File[]){const accepted=Array.from(files).filter(f=>f.type.startsWith('audio/'));if(!accepted.length){setNotice('Sélectionnez un fichier audio valide.');return}const added=accepted.map((f,i)=>({id:Date.now()+'-'+i+'-'+Math.random().toString(36).slice(2,7),file:f,url:URL.createObjectURL(f),offset:0,volume:100,duration:0}));setAudioTracks(prev=>[...prev,...added]);setNotice(added.length+' piste(s) audio ajoutée(s). Analyse des formes d’onde…');for(const track of added){try{const AudioContextClass=window.AudioContext||(window as typeof window & {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;if(!AudioContextClass)continue;const context=new AudioContextClass();const buffer=await context.decodeAudioData(await track.file.arrayBuffer());const channel=buffer.getChannelData(0);const count=140;const peaks=Array.from({length:count},(_,i)=>{const start=Math.floor(i*channel.length/count),end=Math.max(start+1,Math.floor((i+1)*channel.length/count));let peak=0;for(let j=start;j<end;j++)peak=Math.max(peak,Math.abs(channel[j]));return Math.max(.06,peak)});setAudioWaveforms(prev=>({...prev,[track.id]:peaks}));await context.close()}catch{setNotice('Piste ajoutée ; aperçu de forme d’onde indisponible pour ce format.')}}setNotice(added.length+' piste(s) audio prête(s) avec formes d’onde si le format est pris en charge.')}
  function snapTimelineTime(value:number,trackId:string){
    if(!snapEnabled)return Math.max(0,value)
    const points=[0]
    let cursor=0
    clips.forEach(clip=>{cursor+=Math.max(.1,(clip.sourceEnd??clip.duration)-(clip.sourceStart??0));points.push(cursor)})
    audioTracks.forEach(track=>{if(track.id!==trackId){points.push(track.offset);if(track.duration)points.push(track.offset+track.duration)}})
    const nearest=points.reduce((best,point)=>Math.abs(point-value)<Math.abs(best-value)?point:best,points[0])
    return Math.max(0,Math.abs(nearest-value)<=.25?nearest:value)
  }
  function updateAudioTrack(id:string,patch:Partial<Pick<AudioTrack,'offset'|'volume'|'duration'>>){setAudioTracks(prev=>prev.map(t=>t.id===id?{...t,...patch}:t));if(patch.volume!==undefined){const el=document.getElementById('audio-'+id) as HTMLAudioElement|null;if(el)el.volume=patch.volume/100}}
  function removeAudioTrack(id:string){const track=audioTracks.find(t=>t.id===id);if(track)URL.revokeObjectURL(track.url);setAudioTracks(prev=>prev.filter(t=>t.id!==id));setAudioWaveforms(prev=>{const next={...prev};delete next[id];return next})}
  async function chooseImages(files:FileList|File[]){const accepted=Array.from(files).filter(f=>f.type.startsWith('image/'));if(!accepted.length){setNotice('Sélectionnez une image valide (PNG, JPG ou WebP).');return}const added:ImageLayer[]=[];for(const file of accepted){const url=URL.createObjectURL(file);const image=new Image();image.src=url;try{await image.decode();added.push({id:Date.now()+'-'+Math.random().toString(36).slice(2,8),file,url,image,x:50,y:50,scale:100,opacity:100,rotation:0,flipX:false,keyframes:[],category:newLayerCategory,hue:0,saturation:100,brightness:100})}catch{URL.revokeObjectURL(url)}}setImageLayers(prev=>[...prev,...added]);setNotice(added.length+' image(s) ajoutée(s) comme calque(s).')}
  function addGeneratedSound(kind:'explosion'|'impact'|'whoosh'|'laser'|'thunder'|'magic'|'fire'){
    const rate=22050,duration=kind==='fire'?2.2:1.45,n=Math.floor(rate*duration),buffer=new ArrayBuffer(44+n*2),v=new DataView(buffer),write=(o:number,s:string)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i))}
    write(0,'RIFF');v.setUint32(4,36+n*2,true);write(8,'WAVE');write(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);write(36,'data');v.setUint32(40,n*2,true)
    let phase=0;for(let i=0;i<n;i++){const t=i/rate,p=t/duration,noise=Math.random()*2-1;let sample=0
      if(kind==='explosion'||kind==='thunder'||kind==='impact'){const decay=Math.exp(-t*(kind==='impact'?9:kind==='thunder'?2:2.8));phase+=2*Math.PI*(kind==='impact'?120-75*p:kind==='thunder'?48+noise*8:85-55*p)/rate;sample=(Math.sin(phase)*.7+noise*(kind==='impact'?.3:.8))*decay}
      else if(kind==='whoosh')sample=noise*(Math.sin(Math.PI*p)**1.5)*.75
      else if(kind==='laser'){phase+=2*Math.PI*(900-650*p)/rate;sample=Math.sin(phase)*Math.exp(-t*3)}
      else if(kind==='magic'){phase+=2*Math.PI*(420+Math.sin(t*12)*220)/rate;sample=(Math.sin(phase)+Math.sin(phase*1.5)*.35)*Math.exp(-t*2.2)}
      else {phase+=2*Math.PI*(55+noise*20)/rate;sample=(noise*.6+Math.sin(phase)*.4)*(.35+Math.random()*.35)}
      const fade=Math.min(1,t/.015,(duration-t)/.12);v.setInt16(44+i*2,Math.max(-1,Math.min(1,sample*fade*.72))*32767,true)}
    const names={explosion:'Explosion',impact:'Impact',whoosh:'Whoosh',laser:'Laser',thunder:'Tonnerre',magic:'Magie',fire:'Feu'},file=new File([buffer],'KEN-'+names[kind]+'.wav',{type:'audio/wav'}),url=URL.createObjectURL(file),id=Date.now()+'-'+Math.random().toString(36).slice(2,7)
    setAudioTracks(prev=>[...prev,{id,file,url,offset:playheadTime,volume:100,duration}]);setAudioWaveforms(prev=>({...prev,[id]:Array.from({length:140},()=>.2+Math.random()*.7)}));setNotice('Effet sonore '+names[kind]+' ajouté à '+playheadTime.toFixed(3)+' s.')
  }
  async function addStickerAsset(kind:string,animated=false){
    const artwork:Record<string,{name:string;svg:string}>={
      plane:{name:'Avion',svg:'<path d="M12 2 15 10 30 15 30 19 15 17 15 24 20 27 20 30 12 28 4 30 4 27 9 24 9 17 -6 19 -6 15 9 10Z" fill="#e7f4ff" stroke="#18334f" stroke-width="1.5" transform="translate(6 0)"/>'},
      house:{name:'Maison',svg:'<path d="M5 19 20 5 35 19V34H5Z" fill="#f5bd78" stroke="#573c32" stroke-width="2"/><path d="M2 20 20 3 38 20" fill="none" stroke="#a43e35" stroke-width="5"/><rect x="17" y="23" width="7" height="11" fill="#754c38"/><rect x="8" y="22" width="6" height="6" fill="#bce8ff"/>'},
      car:{name:'Voiture',svg:'<path d="M7 24 11 13H28L34 24V31H6Z" fill="#e94f55" stroke="#4c2631" stroke-width="2"/><path d="M13 15H26L30 23H10Z" fill="#bdeaff"/><circle cx="12" cy="31" r="4" fill="#202b3a"/><circle cx="29" cy="31" r="4" fill="#202b3a"/>'},
      rocket:{name:'Fusée',svg:'<path d="M20 3C29 10 29 23 20 30 11 23 11 10 20 3Z" fill="#e9edf8" stroke="#344a70" stroke-width="2"/><circle cx="20" cy="15" r="4" fill="#69c7ef"/><path d="M12 20 5 28 14 27M28 20 35 28 26 27M16 28 20 38 24 28" fill="#f08b43" stroke="#9a4930" stroke-width="2"/>'},
      pirate:{name:'Masque de moussaillon',svg:'<path d="M5 20Q20 4 35 20L32 30Q20 37 8 30Z" fill="#202b3a" stroke="#e7eaf2" stroke-width="2"/><path d="M5 19Q20 8 35 19L32 23Q20 16 8 23Z" fill="#b83d35"/><path d="M13 25Q20 20 27 25" fill="none" stroke="#fff" stroke-width="3"/><circle cx="20" cy="27" r="2" fill="#fff"/>'},
      hero:{name:'Masque de super-héros',svg:'<path d="M4 14Q20 2 36 14L32 31Q20 38 8 31Z" fill="#d83242" stroke="#5b1830" stroke-width="2"/><path d="M7 19Q14 13 18 21L20 25 22 21Q28 13 33 19L30 26Q25 22 20 29Q15 22 10 26Z" fill="#f7e9b5" stroke="#5b1830" stroke-width="1.5"/>'},
      crown:{name:'Couronne',svg:'<path d="M4 29 2 10 13 19 20 5 27 19 38 10 36 29Z" fill="#f5c542" stroke="#855a16" stroke-width="2"/><rect x="4" y="30" width="32" height="5" rx="2" fill="#d99c2b"/>'},
      tree:{name:'Arbre',svg:'<path d="M17 22H23V37H17Z" fill="#805332"/><path d="M20 3 7 20H13L5 29H35L27 20H33Z" fill="#3b9a68" stroke="#205b48" stroke-width="2"/>'},
      explosion:{name:'Explosion',svg:'<defs><radialGradient id="boom"><stop stop-color="#fff9c4"/><stop offset=".35" stop-color="#ffb52e"/><stop offset=".7" stop-color="#ed4b20"/><stop offset="1" stop-color="#8c1d26" stop-opacity=".1"/></radialGradient></defs><path d="M20 1 25 12 37 6 32 18 40 23 28 26 31 39 20 31 10 39 12 27 1 22 13 18 8 6 18 12Z" fill="url(#boom)" stroke="#ffcf65"/>'},
      lightning:{name:'Éclair',svg:'<path d="M23 2 8 22H18L14 38 33 15H22Z" fill="#ffe45c" stroke="#fff6b5" stroke-width="1.5"/>'},
      smoke:{name:'Nuage de fumée',svg:'<path d="M8 31Q1 26 8 19Q5 10 16 12Q20 2 28 12Q39 11 34 22Q41 31 30 34H13Z" fill="#9ba8b8" fill-opacity=".85" stroke="#e1e7ee"/>'},
      flame:{name:'Flamme',svg:'<path d="M20 2Q28 15 24 19Q35 14 34 25Q35 39 20 39Q5 39 6 26Q7 18 15 13Q14 23 20 24Q25 17 20 2Z" fill="#ff7a25" stroke="#ffd05a"/><path d="M20 22Q27 31 20 35Q13 33 20 22Z" fill="#fff1a6"/>'},
      sword:{name:'Épée',svg:'<path d="M23 3 29 9 14 27 10 23Z" fill="#dce8f5" stroke="#52677f" stroke-width="2"/><path d="M7 25 15 33M5 29 11 23" stroke="#d5a34a" stroke-width="4" stroke-linecap="round"/><path d="M8 31 4 36" stroke="#805332" stroke-width="4"/>'},
    }
    const asset=artwork[kind];if(!asset)return
    const svg='<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40">'+asset.svg+'</svg>'
    const file=new File([svg],asset.name.toLowerCase().replace(/[^a-z0-9]+/g,'-')+'.svg',{type:'image/svg+xml'})
    const url=URL.createObjectURL(file);const image=new Image();image.src=url
    try{await image.decode();const id=Date.now()+'-'+Math.random().toString(36).slice(2,8),start=playheadTime,base:ImageKeyframe={time:start,x:50,y:50,scale:100,opacity:100,rotation:0},frames:ImageKeyframe[]=!animated?[]:kind==='explosion'?[{...base,scale:18,opacity:0},{...base,time:start+.12,scale:155,opacity:100},{...base,time:start+.55,scale:230,opacity:0}]:kind==='smoke'?[{...base,scale:45,opacity:10},{...base,time:start+1.2,y:35,scale:125,opacity:65},{...base,time:start+2.6,y:18,scale:190,opacity:0}]:kind==='flame'?[{...base,scale:75,opacity:70},{...base,time:start+.22,scale:115,opacity:100},{...base,time:start+.45,scale:82,opacity:78},{...base,time:start+.7,scale:120,opacity:100},{...base,time:start+1,scale:75,opacity:0}]:[{...base,scale:35,opacity:0},{...base,time:start+.08,scale:150,opacity:100},{...base,time:start+.18,scale:85,opacity:0}];setImageLayers(prev=>[...prev,{id,file,url,image,x:50,y:50,scale:100,opacity:100,rotation:0,flipX:false,keyframes:frames,category:'sticker',hue:0,saturation:100,brightness:100}]);setSelectedImageLayerId(id);setNotice(asset.name+(animated?' animé avec des images clés':' ajouté')+'.')}catch{URL.revokeObjectURL(url);setNotice('Impossible de charger cet élément graphique.')}
  }
  function addSynchronizedVfx(kind:'explosion'|'smoke'|'flame'|'lightning',sound:'explosion'|'whoosh'|'fire'|'thunder'){void addStickerAsset(kind,true);addGeneratedSound(sound);setNotice('Effet visuel animé et son ajoutés au même point de lecture. Ajustez leur position si nécessaire.')}
  function updateImageLayer(id:string,patch:Partial<Pick<ImageLayer,'x'|'y'|'scale'|'opacity'|'rotation'|'flipX'|'category'|'hue'|'saturation'|'brightness'>>){setImageLayers(prev=>prev.map(layer=>layer.id===id?{...layer,...patch}:layer))}
  function addImageLayerKeyframe(id:string){
    setImageLayers(prev=>prev.map(layer=>layer.id!==id?layer:{...layer,keyframes:[...layer.keyframes.filter(k=>Math.abs(k.time-playheadTime)>.04),{time:playheadTime,x:layer.x,y:layer.y,scale:layer.scale,opacity:layer.opacity,rotation:layer.rotation}].sort((a,b)=>a.time-b.time)}))
    setNotice('Position clé enregistrée à '+playheadTime.toFixed(2)+' s.')
  }
  function tuneImageLayerAnimation(id:string,timeFactor:number,intensityFactor:number){setImageLayers(prev=>prev.map(layer=>{if(layer.id!==id||layer.keyframes.length<2)return layer;const origin=layer.keyframes[0].time;return{...layer,keyframes:layer.keyframes.map(frame=>({...frame,time:origin+(frame.time-origin)*timeFactor,scale:Math.max(5,Math.min(400,frame.scale*intensityFactor)),opacity:Math.max(0,Math.min(100,frame.opacity*intensityFactor))}))}}));setNotice('Animation ajustée : durée ×'+timeFactor.toFixed(2)+' · intensité ×'+intensityFactor.toFixed(2)+'.')}
  function applyImageMotionPreset(id:string,preset:'enter'|'exit'|'flight'|'bounce'|'spin'|'fade'){
    const layer=imageLayers.find(item=>item.id===id);if(!layer)return
    const start=playheadTime,step=0.8,end=start+step
    const base={x:layer.x,y:layer.y,scale:layer.scale,opacity:layer.opacity,rotation:layer.rotation}
    let frames:ImageKeyframe[]=[]
    const make=(time:number,values:Partial<typeof base>):ImageKeyframe=>({time,...base,...values})
    if(preset==='enter')frames=[make(start,{x:Math.max(0,layer.x-35),opacity:0}),make(end,{opacity:layer.opacity})]
    if(preset==='exit')frames=[make(start,{}),make(end,{x:Math.min(100,layer.x+35),opacity:0})]
    if(preset==='flight')frames=[make(start,{x:Math.max(0,layer.x-25),y:Math.min(100,layer.y+15),rotation:layer.rotation-12}),make(start+1.2,{x:layer.x,y:Math.max(0,layer.y-20),rotation:layer.rotation}),make(start+2.4,{x:Math.min(100,layer.x+25),y:layer.y,rotation:layer.rotation+12})]
    if(preset==='bounce')frames=[make(start,{y:layer.y}),make(start+0.35,{y:Math.max(0,layer.y-12)}),make(start+0.7,{y:layer.y}),make(start+1.05,{y:Math.max(0,layer.y-6)}),make(start+1.4,{y:layer.y})]
    if(preset==='spin')frames=[make(start,{rotation:layer.rotation}),make(start+1.6,{rotation:layer.rotation+360})]
    if(preset==='fade')frames=[make(start,{opacity:0}),make(end,{opacity:layer.opacity})]
    setImageLayers(prev=>prev.map(item=>item.id!==id?item:{...item,keyframes:[...item.keyframes.filter(k=>!frames.some(frame=>Math.abs(frame.time-k.time)<.04)),...frames].sort((a,b)=>a.time-b.time)}))
    setNotice('Mouvement « '+({enter:'Entrée',exit:'Sortie',flight:'Vol',bounce:'Rebond',spin:'Rotation',fade:'Fondu'}[preset])+' » ajouté. Ajustez les positions si nécessaire.')
  }
  function getAnimatedImageLayer(layer:ImageLayer,time:number){
    const frames=[...layer.keyframes].sort((a,b)=>a.time-b.time)
    if(!frames.length)return layer
    let before=frames[0],after=frames[frames.length-1]
    for(const frame of frames){if(frame.time<=time)before=frame;if(frame.time>=time){after=frame;break}}
    if(before===after)return {...layer,...before}
    const t=Math.max(0,Math.min(1,(time-before.time)/Math.max(.001,after.time-before.time)))
    return {...layer,x:before.x+(after.x-before.x)*t,y:before.y+(after.y-before.y)*t,scale:before.scale+(after.scale-before.scale)*t,opacity:before.opacity+(after.opacity-before.opacity)*t,rotation:before.rotation+(after.rotation-before.rotation)*t}
  }
  function removeImageLayer(id:string){const layer=imageLayers.find(x=>x.id===id);if(layer)URL.revokeObjectURL(layer.url);setImageLayers(prev=>prev.filter(x=>x.id!==id))}
  async function duplicateImageLayer(id:string){
    const source=imageLayers.find(layer=>layer.id===id);if(!source)return
    const url=URL.createObjectURL(source.file);const image=new Image();image.src=url
    try{await image.decode();const copy:ImageLayer={...source,id:Date.now()+'-'+Math.random().toString(36).slice(2,8),url,image,x:Math.min(100,source.x+4),y:Math.min(100,source.y+4)};setImageLayers(prev=>{const index=prev.findIndex(layer=>layer.id===id);const next=[...prev];next.splice(index+1,0,copy);return next});setSelectedImageLayerId(copy.id);setNotice('Calque dupliqué. Vous pouvez modifier sa position indépendamment.')}catch{URL.revokeObjectURL(url);setNotice('Impossible de dupliquer ce calque.')}
  }
  function moveImageLayer(id:string,direction:'up'|'down'){
    setImageLayers(prev=>{const index=prev.findIndex(layer=>layer.id===id),target=direction==='up'?index+1:index-1;if(index<0||target<0||target>=prev.length)return prev;const next=[...prev];[next[index],next[target]]=[next[target],next[index]];return next})
  }
  function applyChromaKey(ctx:CanvasRenderingContext2D,canvas:HTMLCanvasElement){
     if(!chromaEnabled)return
     try{
       const frame=ctx.getImageData(0,0,canvas.width,canvas.height);const p=frame.data
       const key=chromaColor==='green'?[0,255,0]:[0,70,255]
       const threshold=chromaTolerance*2.2;const softness=Math.max(1,chromaSoftness*1.2);const spill=chromaSpill/100
       for(let i=0;i<p.length;i+=4){
         const r=p[i],g=p[i+1],b=p[i+2]
         const distance=Math.hypot(r-key[0],g-key[1],b-key[2])
         const dominant=chromaColor==='green'?g-Math.max(r,b):b-Math.max(r,g)
         const score=Math.max(distance,255-Math.max(0,dominant)*1.15)
         const edge=Math.max(0,Math.min(1,(score-threshold)/softness))
         p[i+3]=Math.round(p[i+3]*edge)
         if(chromaColor==='green'&&g>r&&g>b)p[i+1]=Math.round(g*(1-spill)+Math.max(r,b)*spill)
         if(chromaColor==='blue'&&b>r&&b>g)p[i+2]=Math.round(b*(1-spill)+Math.max(r,g)*spill)
       }
       ctx.putImageData(frame,0,0)
     }catch{setNotice('Le détourage VFX a échoué : réduisez la résolution ou désactivez le Chroma Key.')}
   }
   function applyManualMask(ctx:CanvasRenderingContext2D,canvas:HTMLCanvasElement){if(!manualMaskEnabled)return;try{let polygon=manualMaskPoints,strokes=manualBrushStrokes;const currentTime=videoRef.current?.currentTime??playheadTime;if(maskKeyframes.length){const ordered=[...maskKeyframes].sort((a,b)=>a.time-b.time);let before=ordered[0],after=ordered[ordered.length-1];for(const frame of ordered){if(frame.time<=currentTime)before=frame;if(frame.time>=currentTime){after=frame;break}}if(before===after){polygon=before.points;strokes=before.strokes}else{const span=Math.max(.001,after.time-before.time),t=Math.max(0,Math.min(1,(currentTime-before.time)/span));if(before.points.length===after.points.length)polygon=before.points.map((p,i)=>({x:p.x+(after.points[i].x-p.x)*t,y:p.y+(after.points[i].y-p.y)*t}));else polygon=t<.5?before.points:after.points;if(before.strokes.length===after.strokes.length)strokes=before.strokes.map((s,i)=>({...s,points:s.points.length===after.strokes[i].points.length?s.points.map((p,j)=>({x:p.x+(after.strokes[i].points[j].x-p.x)*t,y:p.y+(after.strokes[i].points[j].y-p.y)*t})):t<.5?s.points:after.strokes[i].points,size:s.size+(after.strokes[i].size-s.size)*t,mode:t<.5?s.mode:after.strokes[i].mode}));else strokes=t<.5?before.strokes:after.strokes}}const frame=ctx.getImageData(0,0,canvas.width,canvas.height),p=frame.data;if(polygon.length>=3){const inside=(x:number,y:number)=>{let hit=false;for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){const a=polygon[i],b=polygon[j];if(((a.y>y)!==(b.y>y))&&(x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x))hit=!hit}return hit};for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++){if(inside(x/canvas.width*100,y/canvas.height*100))p[(y*canvas.width+x)*4+3]=manualMaskMode==='protect'?255:0}}if(strokes.length){const mask=document.createElement('canvas');mask.width=canvas.width;mask.height=canvas.height;const m=mask.getContext('2d');if(m){strokes.forEach(stroke=>{if(!stroke.points.length)return;m.save();m.lineCap='round';m.lineJoin='round';m.lineWidth=canvas.height*stroke.size/100;m.strokeStyle=stroke.mode==='protect'?'white':'black';m.fillStyle=m.strokeStyle;if(stroke.points.length===1){m.beginPath();m.arc(stroke.points[0].x/100*canvas.width,stroke.points[0].y/100*canvas.height,m.lineWidth/2,0,Math.PI*2);m.fill()}else{m.beginPath();stroke.points.forEach((pt,i)=>{const x=pt.x/100*canvas.width,y=pt.y/100*canvas.height;if(i===0)m.moveTo(x,y);else m.lineTo(x,y)});m.stroke()}m.restore()});const mp=m.getImageData(0,0,canvas.width,canvas.height).data;for(let i=0;i<p.length;i+=4)if(mp[i+3]>0)p[i+3]=mp[i]>127?255:0}}ctx.putImageData(frame,0,0)}catch{setNotice('Masque animé trop lourd à appliquer. Essayez une résolution plus faible.')}}
   function drawImageLayers(ctx:CanvasRenderingContext2D,canvas:HTMLCanvasElement,time=playheadTime){imageLayers.forEach(source=>{const layer=getAnimatedImageLayer(source,time);const w=canvas.width*.3*layer.scale/100;const h=w*(layer.image.naturalHeight/Math.max(1,layer.image.naturalWidth));ctx.save();ctx.globalAlpha=layer.opacity/100;ctx.filter='hue-rotate('+(layer.hue??0)+'deg) saturate('+(layer.saturation??100)+'%) brightness('+(layer.brightness??100)+'%)';ctx.translate(canvas.width*layer.x/100,canvas.height*layer.y/100);ctx.rotate(layer.rotation*Math.PI/180);ctx.scale(layer.flipX?-1:1,1);ctx.drawImage(layer.image,-w/2,-h/2,w,h);ctx.restore()})}
  function drawColorWheels(ctx:CanvasRenderingContext2D,canvas:HTMLCanvasElement){const wheels:[[string,number],[string,number]]|Array<[string,number]>=[[shadowTint,shadowMix],[midTint,midMix],[highlightTint,highlightMix]];wheels.forEach(([color,mix])=>{if(mix<=0)return;ctx.save();ctx.globalCompositeOperation='soft-light';ctx.globalAlpha=mix/100;ctx.fillStyle=color;ctx.fillRect(0,0,canvas.width,canvas.height);ctx.restore()})}
  async function importCubeLut(file:File){
    try{
      const lines=(await file.text()).split(/\r?\n/)
      let size=0;let domainMin:[number,number,number]=[0,0,0];let domainMax:[number,number,number]=[1,1,1]
      const values:number[][]=[]
      for(const raw of lines){const line=raw.replace(/#.*/,'').trim();if(!line)continue;const parts=line.split(/\s+/);const key=parts[0].toUpperCase()
        if(key==='TITLE'||key==='LUT_1D_SIZE'||key==='LUT_1D_INPUT_RANGE'||key==='LUT_3D_INPUT_RANGE')continue
        if(key==='LUT_3D_SIZE'){size=Number(parts[1]);continue}
        if(key==='DOMAIN_MIN'||key==='DOMAIN_MAX'){const v=parts.slice(1,4).map(Number);if(v.length===3&&v.every(Number.isFinite)){if(key==='DOMAIN_MIN')domainMin=v as [number,number,number];else domainMax=v as [number,number,number]}continue}
        if(parts.length>=3){const rgb=parts.slice(0,3).map(Number);if(rgb.every(Number.isFinite))values.push(rgb)}
      }
      if(!Number.isInteger(size)||size<2||size>33)throw new Error('Taille 3D non prise en charge (choisissez une LUT de 2 à 33 points).')
      if(values.length!==size*size*size)throw new Error('Fichier .cube incomplet ou invalide : nombre de couleurs incorrect.')
      if(domainMax.some((v,i)=>v<=domainMin[i]))throw new Error('Domaine de couleurs invalide.')
      setCubeLut({name:file.name,size,domainMin,domainMax,values:new Float32Array(values.flat())})
      setNotice('LUT '+file.name+' chargée. Elle sera appliquée au rendu exporté.')
    }catch(error){setNotice(error instanceof Error?error.message:'Impossible de lire cette LUT .cube.')}
  }
  function applyCubeLut(ctx:CanvasRenderingContext2D,canvas:HTMLCanvasElement){
    if(!cubeLut)return
    const image=ctx.getImageData(0,0,canvas.width,canvas.height);const data=image.data;const lut=cubeLut;const n=lut.size;const min=lut.domainMin;const max=lut.domainMax
    const sample=(r:number,g:number,b:number,channel:number)=>{
      const i=((b*n+g)*n+r)*3+channel
      return lut.values[i]
    }
    for(let p=0;p<data.length;p+=4){
      const rf=Math.max(0,Math.min(n-1,(data[p]/255-min[0])/(max[0]-min[0])*(n-1)))
      const gf=Math.max(0,Math.min(n-1,(data[p+1]/255-min[1])/(max[1]-min[1])*(n-1)))
      const bf=Math.max(0,Math.min(n-1,(data[p+2]/255-min[2])/(max[2]-min[2])*(n-1)))
      const r0=Math.floor(rf),g0=Math.floor(gf),b0=Math.floor(bf)
      const r1=Math.min(n-1,r0+1),g1=Math.min(n-1,g0+1),b1=Math.min(n-1,b0+1)
      const tr=rf-r0,tg=gf-g0,tb=bf-b0
      for(let channel=0;channel<3;channel++){
        const c00=sample(r0,g0,b0,channel)*(1-tr)+sample(r1,g0,b0,channel)*tr
        const c10=sample(r0,g1,b0,channel)*(1-tr)+sample(r1,g1,b0,channel)*tr
        const c01=sample(r0,g0,b1,channel)*(1-tr)+sample(r1,g0,b1,channel)*tr
        const c11=sample(r0,g1,b1,channel)*(1-tr)+sample(r1,g1,b1,channel)*tr
        const c0=c00*(1-tg)+c10*tg
        const c1=c01*(1-tg)+c11*tg
        data[p+channel]=Math.max(0,Math.min(255,Math.round((c0*(1-tb)+c1*tb)*255)))
      }
    }
    ctx.putImageData(image,0,0)
  }
  function smoothCurvePath(points:CurvePoint[]){
    const sorted=[...points].sort((a,b)=>a.x-b.x)
    if(sorted.length<3)return sorted.map((p,i)=>(i?'L':'M')+' '+(p.x/255*200).toFixed(1)+' '+((255-p.y)/255*200).toFixed(1)).join(' ')
    let d='M '+(sorted[0].x/255*200).toFixed(1)+' '+((255-sorted[0].y)/255*200).toFixed(1)
    for(let i=1;i<sorted.length-1;i++){
      const p=sorted[i],next=sorted[i+1]
      const mx=(p.x+next.x)/2/255*200,my=(510-p.y-next.y)/2/255*200
      d+=' Q '+(p.x/255*200).toFixed(1)+' '+((255-p.y)/255*200).toFixed(1)+' '+mx.toFixed(1)+' '+my.toFixed(1)
    }
    const last=sorted[sorted.length-1]
    return d+' L '+(last.x/255*200).toFixed(1)+' '+((255-last.y)/255*200).toFixed(1)
  }
  function removeSelectedCurvePoint(channel:CurveChannel){
    if(curveSelected?.channel!==channel)return
    setCurvePoints(prev=>({...prev,[channel]:prev[channel].filter((_,i)=>i!==curveSelected.index)}))
    setCurveSelected(null)
  }
  function updateCurvePoint(channel:CurveChannel,index:number,event:React.PointerEvent<SVGSVGElement>){
    const rect=event.currentTarget.getBoundingClientRect()
    const rawX=Math.max(0,Math.min(255,((event.clientX-rect.left)/rect.width)*255))
    const y=Math.max(0,Math.min(255,(1-(event.clientY-rect.top)/rect.height)*255))
    setCurvePoints(prev=>{
      const points=[...prev[channel]].sort((a,b)=>a.x-b.x)
      const minX=index===0?0:points[index-1].x+5
      const maxX=index===points.length-1?255:points[index+1].x-5
      const x=index===0?0:index===points.length-1?255:Math.max(minX,Math.min(maxX,rawX))
      return {...prev,[channel]:points.map((point,i)=>i===index?{x,y}:point)}
    })
  }
  function applyRgbCurves(ctx:CanvasRenderingContext2D,canvas:HTMLCanvasElement){
    const curves:[CurvePoint[],CurvePoint[],CurvePoint[],CurvePoint[]]=[curvePoints.Master,curvePoints.Rouge,curvePoints.Vert,curvePoints.Bleu]
    const maps=curves.map(points=>{
      const sorted=[...points].sort((a,b)=>a.x-b.x)
      const map=new Uint8ClampedArray(256)
      for(let x=0;x<256;x++){
        let right=sorted.findIndex(p=>p.x>=x)
        if(right<=0){map[x]=Math.round(sorted[0].y);continue}
        if(right<0){map[x]=Math.round(sorted[sorted.length-1].y);continue}
        const a=sorted[right-1],b=sorted[right],span=Math.max(0.001,b.x-a.x),t=(x-a.x)/span
        map[x]=Math.round(a.y+(b.y-a.y)*t)
      }
      return map
    })
    const image=ctx.getImageData(0,0,canvas.width,canvas.height);const data=image.data
    for(let p=0;p<data.length;p+=4){const master=maps[0];data[p]=maps[1][master[data[p]]];data[p+1]=maps[2][master[data[p+1]]];data[p+2]=maps[3][master[data[p+2]]]}
    ctx.putImageData(image,0,0)
  }
  type LookCategory='Hollywood'|'K-drama'|'Documentaire'|'Animation'|'Publicité'
  const [lookCategory,setLookCategory]=useState<LookCategory|'Tous'|'Favoris'>('Tous')
  const [lookFavorites,setLookFavorites]=useState<string[]>(()=>{try{return JSON.parse(localStorage.getItem('kenneth-video-look-favorites')||'[]')}catch{return []}})
  const [showOriginal,setShowOriginal]=useState(false)
  type SceneGrade={time:number;brightness:number;contrast:number;saturation:number;temperature:number;exposure:number;vibrance:number}
  type AutoGradeSuggestion=SceneGrade&{metrics:{luminance:number;contrast:number;saturation:number;warmth:number;frames:number;variation:number};scenes:SceneGrade[]}
  const [autoGrade,setAutoGrade]=useState<AutoGradeSuggestion|null>(null)
  useEffect(()=>{try{localStorage.setItem('kenneth-video-look-favorites',JSON.stringify(lookFavorites))}catch{setNotice('Stockage des favoris indisponible sur cet appareil.')}},[lookFavorites])
  function toggleLookFavorite(name:string){setLookFavorites(prev=>prev.includes(name)?prev.filter(x=>x!==name):[...prev,name])}
  function resetOriginalImage(){resetColor();setShowOriginal(false);setNotice('Image originale restaurée : étalonnage et filtres couleur réinitialisés.')}
  async function analyzeVideoScenes(){
    const video=videoRef.current
    if(!video||video.readyState<2||!video.videoWidth||!video.videoHeight){setNotice('Chargez une vidéo et attendez que son image apparaisse avant l’analyse.');return}
    const wasPlaying=!video.paused
    const originalTime=video.currentTime
    const duration=Number.isFinite(video.duration)?video.duration:0
    const sampleTimes=duration>1?[0.08,duration*.25,duration*.5,duration*.75,Math.max(.08,duration-.12)].map(t=>Math.max(0,Math.min(Math.max(0,duration-.05),t))):[originalTime]
    const uniqueTimes=Array.from(new Set(sampleTimes.map(t=>Math.round(t*10)/10)))
    const canvas=document.createElement('canvas');canvas.width=96;canvas.height=54
    const ctx=canvas.getContext('2d',{willReadFrequently:true})
    if(!ctx){setNotice('Canvas indisponible pour analyser la vidéo.');return}
    const measurements:{lum:number;sd:number;sat:number;warm:number}[]=[]
    setNotice('Analyse de la vidéo en cours : '+uniqueTimes.length+' images échantillonnées…')
    video.pause()
    const seekTo=(time:number)=>new Promise<void>((resolve,reject)=>{
      if(Math.abs(video.currentTime-time)<.04){resolve();return}
      let finished=false
      const cleanup=()=>{video.removeEventListener('seeked',done);clearTimeout(timer)}
      const done=()=>{if(finished)return;finished=true;cleanup();resolve()}
      const timer=window.setTimeout(()=>{if(finished)return;finished=true;cleanup();reject(new Error('Une image vidéo n’a pas pu être lue.'))},2500)
      video.addEventListener('seeked',done,{once:true})
      try{video.currentTime=time}catch(error){finished=true;cleanup();reject(error)}
    })
    try{
      for(const time of uniqueTimes){
        await seekTo(time)
        ctx.drawImage(video,0,0,canvas.width,canvas.height)
        const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data
        let lum=0,lum2=0,sat=0,red=0,blue=0,count=0
        for(let i=0;i<pixels.length;i+=4){
          const r=pixels[i]/255,g=pixels[i+1]/255,b=pixels[i+2]/255
          const y=.2126*r+.7152*g+.0722*b
          const hi=Math.max(r,g,b),lo=Math.min(r,g,b)
          lum+=y;lum2+=y*y;sat+=(hi===0?0:(hi-lo)/hi);red+=r;blue+=b;count++
        }
        const mean=lum/count
        measurements.push({lum:mean,sd:Math.sqrt(Math.max(0,lum2/count-mean*mean)),sat:sat/count,warm:(red-blue)/count})
      }
      const avg=(key:'lum'|'sd'|'sat'|'warm')=>measurements.reduce((sum,m)=>sum+m[key],0)/measurements.length
      const mean=avg('lum'),sd=avg('sd'),avgSat=avg('sat'),warm=avg('warm')
      const lumValues=measurements.map(m=>m.lum)
      const variation=Math.max(...lumValues)-Math.min(...lumValues)
      const brightness=Math.round(Math.max(82,Math.min(118,100+(0.48-mean)*32)))
      const contrast=Math.round(Math.max(88,Math.min(125,100+(58-sd*255)*.32)))
      const saturation=Math.round(Math.max(82,Math.min(125,100+(0.34-avgSat)*32)))
      const temperature=Math.round(Math.max(-18,Math.min(18,-warm*34)))
      const exposure=Math.round(Math.max(-24,Math.min(24,(0.48-mean)*45)))
      const vibrance=Math.round(Math.max(90,Math.min(125,100+(0.32-avgSat)*25)))
      setAutoGrade({time:0,brightness,contrast,saturation,temperature,exposure,vibrance,metrics:{luminance:Math.round(mean*100),contrast:Math.round(sd*100),saturation:Math.round(avgSat*100),warmth:Math.round(warm*100),frames:measurements.length,variation:Math.round(variation*100)},scenes:measurements.map((m,i)=>({time:uniqueTimes[i],brightness:Math.round(Math.max(82,Math.min(118,100+(0.48-m.lum)*32))),contrast:Math.round(Math.max(88,Math.min(125,100+(58-m.sd*255)*.32))),saturation:Math.round(Math.max(82,Math.min(125,100+(0.34-m.sat)*32))),temperature:Math.round(Math.max(-18,Math.min(18,-m.warm*34))),exposure:Math.round(Math.max(-24,Math.min(24,(0.48-m.lum)*45))),vibrance:Math.round(Math.max(90,Math.min(125,100+(0.32-m.sat)*25)))}))})
      setNotice('Analyse multi-images terminée. Les réglages proposés représentent la moyenne des images échantillonnées.')
    }catch(error){setNotice('Analyse impossible : '+(error instanceof Error?error.message:'erreur vidéo'))}
    finally{
      try{await seekTo(originalTime)}catch{}
      if(wasPlaying){try{await video.play()}catch{}}
    }
  }
  function applySceneGrade(scene:SceneGrade){const video=videoRef.current;if(video){video.pause();video.currentTime=scene.time}setEffect('none');setBrightness(scene.brightness);setContrast(scene.contrast);setSaturation(scene.saturation);setTemperature(scene.temperature);setExposure(scene.exposure);setVibrance(scene.vibrance);setShowOriginal(false);setNotice('Profil de cette image appliqué à l’aperçu. Les réglages restent globaux au clip.')}
  function applyAutoGrade(){
    if(!autoGrade)return
    setEffect('none');setBrightness(autoGrade.brightness);setContrast(autoGrade.contrast);setSaturation(autoGrade.saturation);setTemperature(autoGrade.temperature);setExposure(autoGrade.exposure);setVibrance(autoGrade.vibrance);setShowOriginal(false)
    setNotice('Étalonnage automatique appliqué. Vous pouvez encore ajuster chaque réglage.')
  }


  const cinematicLooks:{name:string;category:LookCategory;description:string;swatch:string;brightness:number;contrast:number;saturation:number;temperature:number;hue:number;exposure:number;vibrance:number}[]=[
    {name:'Blockbuster',category:'Hollywood',description:'Contraste marqué et couleurs riches.',swatch:'linear-gradient(120deg,#101c36,#d46a35,#f4c58a)',brightness:98,contrast:118,saturation:112,temperature:8,hue:0,exposure:2,vibrance:112},
    {name:'Nuit bleue',category:'Hollywood',description:'Ambiance nocturne froide.',swatch:'linear-gradient(120deg,#07152f,#245a83,#8b9eb6)',brightness:88,contrast:112,saturation:88,temperature:-24,hue:4,exposure:-8,vibrance:95},
    {name:'Golden Hour',category:'Hollywood',description:'Lumière dorée et tons chaleureux.',swatch:'linear-gradient(120deg,#59331e,#d58a3d,#ffe0a1)',brightness:106,contrast:108,saturation:112,temperature:28,hue:-3,exposure:12,vibrance:115},
    {name:'Romance pastel',category:'K-drama',description:'Peaux lumineuses et couleurs délicates.',swatch:'linear-gradient(120deg,#d5b9bd,#f4d9c4,#b7cbd4)',brightness:108,contrast:92,saturation:88,temperature:10,hue:2,exposure:16,vibrance:105},
    {name:'Seoul night',category:'K-drama',description:'Néons doux et ambiance urbaine.',swatch:'linear-gradient(120deg,#17234c,#9c5e9e,#f08c83)',brightness:96,contrast:112,saturation:116,temperature:-8,hue:8,exposure:0,vibrance:120},
    {name:'Naturel',category:'Documentaire',description:'Rendu équilibré et réaliste.',swatch:'linear-gradient(120deg,#344b35,#a2a17a,#d9c7a0)',brightness:100,contrast:100,saturation:96,temperature:2,hue:0,exposure:0,vibrance:100},
    {name:'Terre & poussière',category:'Documentaire',description:'Tons terreux et saturation contenue.',swatch:'linear-gradient(120deg,#42352d,#9c7956,#d5b78b)',brightness:98,contrast:106,saturation:82,temperature:14,hue:-2,exposure:-2,vibrance:92},
    {name:'Anime éclatant',category:'Animation',description:'Couleurs vives et contraste net.',swatch:'linear-gradient(120deg,#254fa5,#e84c79,#ffd65c)',brightness:104,contrast:120,saturation:132,temperature:0,hue:0,exposure:5,vibrance:135},
    {name:'Pop cartoon',category:'Animation',description:'Palette lumineuse et énergique.',swatch:'linear-gradient(120deg,#00a6a6,#ff6b4a,#f6d64a)',brightness:108,contrast:112,saturation:140,temperature:4,hue:-4,exposure:10,vibrance:145},
    {name:'Produit premium',category:'Publicité',description:'Propre, lumineux et élégant.',swatch:'linear-gradient(120deg,#202c3d,#aab8c5,#f2eee5)',brightness:106,contrast:110,saturation:92,temperature:3,hue:0,exposure:10,vibrance:104},
    {name:'Food warm',category:'Publicité',description:'Chaleur et couleurs appétissantes.',swatch:'linear-gradient(120deg,#65331d,#cf7132,#f6c77d)',brightness:105,contrast:108,saturation:118,temperature:20,hue:-2,exposure:8,vibrance:120}
  ]
  function applyCinematicLook(look:typeof cinematicLooks[number]){
    setBrightness(look.brightness);setContrast(look.contrast);setSaturation(look.saturation);setTemperature(look.temperature);setHue(look.hue);setExposure(look.exposure);setVibrance(look.vibrance)
    setNotice('Look « '+look.name+' » appliqué. Ajustez ensuite les réglages à votre goût.')
  }
  const curvePresets:{name:string;description:string;points:Record<CurveChannel,CurvePoint[]>}[]=[
    {name:'Film doux',description:'Contraste cinéma subtil.',points:{Master:[{x:0,y:10},{x:48,y:43},{x:128,y:130},{x:205,y:211},{x:255,y:246}],Rouge:[{x:0,y:7},{x:80,y:76},{x:175,y:181},{x:255,y:250}],Vert:defaultCurve.map(p=>({...p})),Bleu:[{x:0,y:16},{x:80,y:84},{x:175,y:174},{x:255,y:239}]}},
    {name:'Teal & Orange',description:'Ombres froides, tons chauds.',points:{Master:[{x:0,y:5},{x:64,y:56},{x:128,y:132},{x:192,y:205},{x:255,y:250}],Rouge:[{x:0,y:0},{x:64,y:54},{x:128,y:139},{x:192,y:218},{x:255,y:255}],Vert:defaultCurve.map(p=>({...p})),Bleu:[{x:0,y:34},{x:64,y:91},{x:128,y:121},{x:192,y:178},{x:255,y:222}]}},
    {name:'Fade',description:'Noirs relevés et contraste doux.',points:{Master:[{x:0,y:24},{x:64,y:78},{x:128,y:137},{x:192,y:203},{x:255,y:238}],Rouge:defaultCurve.map(p=>({...p})),Vert:defaultCurve.map(p=>({...p})),Bleu:[{x:0,y:28},{x:64,y:84},{x:128,y:132},{x:192,y:194},{x:255,y:242}]}},
    {name:'Contraste fort',description:'Noirs profonds et blancs éclatants.',points:{Master:[{x:0,y:0},{x:64,y:42},{x:128,y:128},{x:192,y:216},{x:255,y:255}],Rouge:defaultCurve.map(p=>({...p})),Vert:defaultCurve.map(p=>({...p})),Bleu:defaultCurve.map(p=>({...p}))}}
  ]
  function applyCurvePreset(preset:typeof curvePresets[number]){
    setCurvePoints({Master:preset.points.Master.map(p=>({...p})),Rouge:preset.points.Rouge.map(p=>({...p})),Vert:preset.points.Vert.map(p=>({...p})),Bleu:preset.points.Bleu.map(p=>({...p}))})
    setCurveSelected(null);setCurveDrag(null);setNotice('Préréglage « '+preset.name+' » appliqué.')
  }
  function cloneCurvePoints(points:Record<CurveChannel,CurvePoint[]>):Record<CurveChannel,CurvePoint[]>{return {Master:points.Master.map(p=>({...p})),Rouge:points.Rouge.map(p=>({...p})),Vert:points.Vert.map(p=>({...p})),Bleu:points.Bleu.map(p=>({...p}))}}
  function saveCurveProfile(){
    const name=curveProfileName.trim()
    if(!name){setNotice('Donnez un nom à votre profil avant de le sauvegarder.');return}
    const profile:CurveProfile={id:Date.now().toString(36),name,createdAt:new Date().toISOString(),points:cloneCurvePoints(curvePoints)}
    setCurveProfiles(prev=>[profile,...prev.filter(p=>p.name.toLowerCase()!==name.toLowerCase())])
    setCurveProfileName('');setNotice('Profil « '+name+' » sauvegardé sur cet appareil.')
  }
  function loadCurveProfile(profile:CurveProfile){
    setCurvePoints(cloneCurvePoints(profile.points));setCurveSelected(null);setCurveDrag(null);setNotice('Profil « '+profile.name+' » chargé.')
  }
  function deleteCurveProfile(id:string){setCurveProfiles(prev=>prev.filter(p=>p.id!==id))}
  function exportCurveProfiles(){
    if(!curveProfiles.length){setNotice('Aucun profil sauvegardé à exporter.');return}
    const blob=new Blob([JSON.stringify({app:'KENNETH VIDEO',version:1,profiles:curveProfiles},null,2)],{type:'application/json'})
    const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='kenneth-video-profils-couleur.json';a.click();URL.revokeObjectURL(url);setNotice('Fichier de profils prêt à être enregistré.')
  }
  async function importCurveProfiles(file:File){
    try{
      const parsed=JSON.parse(await file.text())
      const incoming=Array.isArray(parsed)?parsed:parsed.profiles
      if(!Array.isArray(incoming)||!incoming.length)throw new Error('Aucun profil trouvé')
      const valid:CurveProfile[]=incoming.filter((p:any)=>p&&typeof p.name==='string'&&p.points&&(['Master','Rouge','Vert','Bleu'] as CurveChannel[]).every(ch=>Array.isArray(p.points[ch])&&p.points[ch].length>=2&&p.points[ch].length<=40&&p.points[ch].every((v:any)=>Number.isFinite(v.x)&&Number.isFinite(v.y)&&v.x>=0&&v.x<=255&&v.y>=0&&v.y<=255))).map((p:any)=>({id:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7),name:p.name.slice(0,60),createdAt:typeof p.createdAt==='string'?p.createdAt:new Date().toISOString(),points:cloneCurvePoints(p.points)}))
      if(!valid.length)throw new Error('Format de profils invalide')
      setCurveProfiles(prev=>[...valid,...prev]);setNotice(valid.length+' profil(s) importé(s).')
    }catch{setNotice('Import impossible : vérifiez le fichier JSON de profils.')}
  }
  function resetRgbCurves(){
    setCurvePoints({Master:defaultCurve.map(p=>({...p})),Rouge:defaultCurve.map(p=>({...p})),Vert:defaultCurve.map(p=>({...p})),Bleu:defaultCurve.map(p=>({...p}))})
  }
  function resetColor(){setEffect('none');setOverlayEffect('none');setBrightness(100);setContrast(100);setSaturation(100);setTemperature(0);setHue(0);setExposure(0);setVibrance(100);setShadowMix(0);setMidMix(0);setHighlightMix(0);setShadowTint('#263b70');setMidTint('#9b7650');setHighlightTint('#ffd49a');setCubeLut(null);resetRgbCurves()}

  async function exportVideo(){
    const video=videoRef.current
    if(!video||!file)return
    if(!('captureStream' in HTMLCanvasElement.prototype)||typeof MediaRecorder==='undefined'){setNotice('Export canvas non pris en charge. Essayez Chrome récent.');return}
    const qualitySize=exportQuality==='720p'?720:exportQuality==='1080p'?1080:exportQuality==='1440p'?1440:2160;const ratio=aspect==='9:16'?9/16:aspect==='1:1'?1:aspect==='4:5'?4/5:16/9;const canvas=document.createElement('canvas');canvas.width=Math.round(ratio>=1?qualitySize*ratio:qualitySize);canvas.height=Math.round(ratio>=1?qualitySize:qualitySize/ratio)
    const ctx=canvas.getContext('2d');if(!ctx){setNotice('Canvas indisponible.');return}
    const stream=canvas.captureStream(30)
    let audioContext:AudioContext|null=null
    const mixedAudioElements:HTMLAudioElement[]=[]
    const backgroundVideo=document.createElement('video');backgroundVideo.muted=true;backgroundVideo.loop=true;backgroundVideo.playsInline=true;backgroundVideo.preload='auto';if(vfxVideoBackground)backgroundVideo.src=vfxVideoBackground.url
    const mixedAudioNodes:MediaElementAudioSourceNode[]=[]
    const mixedGains:GainNode[]=[]
    try{
      if(audioTracks.length){
        const AudioContextClass=window.AudioContext
        if(!AudioContextClass)throw new Error('Web Audio indisponible')
        audioContext=new AudioContextClass()
        const destination=audioContext.createMediaStreamDestination()
        const videoSource=(video as HTMLVideoElement & {captureStream?:()=>MediaStream}).captureStream
        if(videoSource){try{videoSource.call(video).getAudioTracks().forEach(track=>destination.stream.addTrack(track))}catch{}}
        audioTracks.forEach(track=>{
          const audio=new Audio(track.url);audio.preload='auto';audio.crossOrigin='anonymous'
          const source=audioContext!.createMediaElementSource(audio)
          const gain=audioContext!.createGain()
          source.connect(gain);gain.connect(destination)
          const delay=Math.max(0,track.offset-trimStart)
          const seek=Math.max(0,trimStart-track.offset)
          gain.gain.setValueAtTime(0,audioContext!.currentTime)
          gain.gain.setValueAtTime(track.volume/100,audioContext!.currentTime+delay)
          audio.currentTime=seek
          mixedAudioElements.push(audio);mixedAudioNodes.push(source);mixedGains.push(gain)
        })
        destination.stream.getAudioTracks().forEach(track=>stream.addTrack(track))
        await audioContext.resume()
      }else{
        const sourceCapture=(video as HTMLVideoElement & {captureStream?:()=>MediaStream}).captureStream
        if(sourceCapture){try{sourceCapture.call(video).getAudioTracks().forEach(track=>stream.addTrack(track))}catch{}}
      }
    }catch(error){
      audioContext?.close();stream.getTracks().forEach(t=>t.stop())
      setNotice('Impossible de préparer le mixage audio : '+(error instanceof Error?error.message:'erreur audio'));return
    }
    const mime=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))
    if(!mime){setNotice('Aucun encodeur WebM compatible.');return}
    const bitrate=exportQuality==='720p'?6500000:exportQuality==='1080p'?12000000:exportQuality==='1440p'?20000000:32000000;const chunks:BlobPart[]=[];const recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:bitrate})
    setExporting(true);setNotice('Rendu vidéo en cours. Gardez cette page ouverte.')
    recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
    recorder.onerror=()=>{setExporting(false);setNotice('Erreur pendant le rendu.')}
    recorder.onstop=()=>{const blob=new Blob(chunks,{type:mime});const out=URL.createObjectURL(blob);const a=document.createElement('a');a.href=out;a.download=(file?.name.replace(/\.[^.]+$/,'')||'kenneth-video')+'-edited.webm';a.click();setTimeout(()=>URL.revokeObjectURL(out),30000);stream.getTracks().forEach(t=>t.stop());mixedAudioElements.forEach(a=>{a.pause();a.removeAttribute('src');a.load()});audioContext?.close();setExporting(false);setNotice('Export WebM terminé avec les pistes audio synchronisées, si présentes.')}
    video.pause();video.playbackRate=playbackSpeed;video.currentTime=trimStart
    await new Promise<void>(resolve=>{if(Math.abs(video.currentTime-trimStart)<.03){resolve();return}const done=()=>{video.removeEventListener('seeked',done);resolve()};video.addEventListener('seeked',done)})
    const draw=()=>{if(!ctx||!video.videoWidth)return;const scale=Math.max(canvas.width/video.videoWidth,canvas.height/video.videoHeight);const zoom=1+(zoomStart/100-1)+(zoomEnd-zoomStart)/100*Math.max(0,Math.min(1,(video.currentTime-trimStart)/Math.max(.01,trimEnd-trimStart)));const cameraT=video.currentTime;const cameraPulse=Math.max(0,1-cameraT%1.15/1.15);const cameraProgress=Math.max(0,Math.min(1,(cameraT-trimStart)/Math.max(.01,trimEnd-trimStart)));const cameraX=cameraEffect==='shake'?Math.sin(cameraT*47)*cameraIntensity*.18:cameraEffect==='impact'?Math.sin(cameraT*38)*cameraIntensity*.34*cameraPulse:cameraEffect==='pan-left'?canvas.width*cameraIntensity/100*(.5-cameraProgress):cameraEffect==='pan-right'?canvas.width*cameraIntensity/100*(cameraProgress-.5):0;const cameraY=cameraEffect==='shake'?Math.cos(cameraT*39)*cameraIntensity*.14:cameraEffect==='impact'?Math.cos(cameraT*31)*cameraIntensity*.25*cameraPulse:cameraEffect==='tilt-up'?canvas.height*cameraIntensity/100*(.5-cameraProgress):cameraEffect==='tilt-down'?canvas.height*cameraIntensity/100*(cameraProgress-.5):0;const cameraZoom= cameraEffect==='zoom'?1+cameraIntensity/500:cameraEffect==='impact'?1+cameraIntensity/900*cameraPulse:1;const cameraRoll=cameraEffect==='roll'?Math.sin(cameraProgress*Math.PI*2)*cameraIntensity*.12:0;const w=video.videoWidth*scale*zoom*(frameZoom/100)*cameraZoom,h=video.videoHeight*scale*zoom*(frameZoom/100)*cameraZoom;ctx.save();ctx.clearRect(0,0,canvas.width,canvas.height);if(vfxVideoBackground&&backgroundVideo.readyState>=2&&backgroundVideo.videoWidth){const bw=backgroundVideo.videoWidth,bh=backgroundVideo.videoHeight,bgScale=Math.max(canvas.width/bw,canvas.height/bh),dw=bw*bgScale,dh=bh*bgScale;ctx.drawImage(backgroundVideo,(canvas.width-dw)/2,(canvas.height-dh)/2,dw,dh)}else if(vfxBackground){const bg=vfxBackground.image;const bgScale=Math.max(canvas.width/bg.naturalWidth,canvas.height/bg.naturalHeight);const bw=bg.naturalWidth*bgScale,bh=bg.naturalHeight*bgScale;ctx.drawImage(bg,(canvas.width-bw)/2,(canvas.height-bh)/2,bw,bh)}else{ctx.fillStyle='#20242b';ctx.fillRect(0,0,canvas.width,canvas.height)}if(chromaEnabled){const fg=document.createElement('canvas');fg.width=canvas.width;fg.height=canvas.height;const fgctx=fg.getContext('2d');if(fgctx){fgctx.filter=previewFilter;fgctx.translate(canvas.width/2+canvas.width*frameX/100+cameraX,canvas.height/2+canvas.height*frameY/100+cameraY);fgctx.rotate((rotation+cameraRoll)*Math.PI/180);fgctx.scale(mirror?-1:1,1);fgctx.drawImage(video,-w/2,-h/2,w,h);fgctx.setTransform(1,0,0,1,0,0);applyChromaKey(fgctx,fg);applyManualMask(fgctx,fg);ctx.drawImage(fg,0,0)}}else{ctx.filter=previewFilter;ctx.translate(canvas.width/2+canvas.width*frameX/100,canvas.height/2+canvas.height*frameY/100);ctx.rotate((rotation+cameraRoll)*Math.PI/180);ctx.scale(mirror?-1:1,1);ctx.drawImage(video,-w/2,-h/2,w,h);ctx.setTransform(1,0,0,1,0,0)}ctx.filter='none';applyCubeLut(ctx,canvas);applyRgbCurves(ctx,canvas);drawColorWheels(ctx,canvas);drawImageLayers(ctx,canvas,video.currentTime);const timed=timedCaptions.filter(item=>item.clipId===activeClipId&&video.currentTime>=item.start&&video.currentTime<=item.end).sort((a,b)=>b.start-a.start)[0];const visibleText=timed?.text||caption;if(visibleText.trim()){ctx.font='bold '+Math.round(canvas.width/1280*42)+'px Arial';ctx.textAlign='center';ctx.lineWidth=Math.max(3,canvas.width/1280*5);ctx.strokeStyle='rgba(0,0,0,.8)';ctx.fillStyle='white';const pos=timed?.position||captionPosition;const y=pos==='top'?70:pos==='center'?canvas.height/2:canvas.height-60;ctx.strokeText(visibleText,canvas.width/2,y,canvas.width-80);ctx.fillText(visibleText,canvas.width/2,y,canvas.width-80)}
      if(overlayEffect==='vignette'){const g=ctx.createRadialGradient(canvas.width/2,canvas.height/2,canvas.height*.18,canvas.width/2,canvas.height/2,canvas.width*.72);g.addColorStop(0,'transparent');g.addColorStop(1,'rgba(0,0,0,.72)');ctx.fillStyle=g;ctx.fillRect(0,0,canvas.width,canvas.height)}
      if(overlayEffect==='scanlines'||overlayEffect==='vhs'){ctx.fillStyle='rgba(0,0,0,.18)';for(let y=0;y<canvas.height;y+=4)ctx.fillRect(0,y,canvas.width,1)}
      if(overlayEffect==='grain'||overlayEffect==='vhs'){for(let i=0;i<180;i++){ctx.fillStyle=`rgba(255,255,255,${Math.random()*.12})`;ctx.fillRect(Math.random()*canvas.width,Math.random()*canvas.height,2,2)}}
      if(overlayEffect==='glitch'){for(let i=0;i<5;i++){const y=Math.random()*canvas.height;ctx.fillStyle=i%2?'rgba(0,220,255,.12)':'rgba(255,0,100,.12)';ctx.fillRect(Math.random()*35,y,canvas.width*.45,2+Math.random()*9)}}
      if(overlayEffect==='lightleak'){const g=ctx.createLinearGradient(0,0,canvas.width*.7,canvas.height);g.addColorStop(0,'rgba(255,90,20,.25)');g.addColorStop(.45,'rgba(255,190,80,.08)');g.addColorStop(1,'transparent');ctx.fillStyle=g;ctx.fillRect(0,0,canvas.width,canvas.height)}
      ctx.restore()}
    recorder.start(250)
    try{if(vfxVideoBackground){backgroundVideo.currentTime=0;await backgroundVideo.play()}await video.play();await Promise.all(mixedAudioElements.map(a=>{const p=a.play();return p.catch(()=>{throw new Error('Lecture audio bloquée par le navigateur')})}))}catch{recorder.stop();mixedAudioElements.forEach(a=>a.pause());audioContext?.close();setExporting(false);setNotice('Autorisez la lecture audio puis relancez l’export.');return}
    const tick=()=>{draw();if(video.currentTime>=trimEnd||video.ended){video.pause();if(recorder.state!=='inactive')recorder.stop()}else if(recorder.state!=='inactive')requestAnimationFrame(tick)}
    requestAnimationFrame(tick)
  }


  async function exportProjectSequence(){
    const sequence=clips.filter(c=>c.duration>0)
    if(!sequence.length){setNotice('Ajoutez des clips et attendez leur chargement avant l’export.');return}
    if(typeof MediaRecorder==='undefined'){setNotice('Export non pris en charge. Essayez Chrome récent.');return}
    const canvas=document.createElement('canvas');canvas.width=1280;canvas.height=720
    const ctx=canvas.getContext('2d');if(!ctx){setNotice('Canvas indisponible.');return}
    const stream=canvas.captureStream(30)
    const mime=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))
    if(!mime){setNotice('Aucun encodeur WebM compatible.');return}
    const chunks:BlobPart[]=[]
    let audioContext:AudioContext|null=null
    const audioElements:HTMLAudioElement[]=[]
    const videoElements:HTMLVideoElement[]=[]
    let renderError:string|null=null
    const cleanup=()=>{audioElements.forEach(a=>{a.pause();a.removeAttribute('src');a.load()});videoElements.forEach(v=>{v.pause();v.removeAttribute('src');v.load()});audioContext?.close();stream.getTracks().forEach(t=>t.stop())}
    const bitrate=exportQuality==='720p'?6500000:exportQuality==='1080p'?12000000:exportQuality==='1440p'?20000000:32000000;const recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:bitrate})
    setExporting(true);setNotice('Préparation des clips et des transitions…')
    recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
    recorder.onerror=()=>{cleanup();setExporting(false);setNotice('Erreur pendant le rendu du projet.')}
    recorder.onstop=()=>{if(renderError){cleanup();setExporting(false);setNotice('Export incomplet : '+renderError);return}const blob=new Blob(chunks,{type:mime});const out=URL.createObjectURL(blob);const a=document.createElement('a');a.href=out;a.download='kenneth-ai-studio-project.webm';a.click();setTimeout(()=>URL.revokeObjectURL(out),30000);cleanup();setExporting(false);setNotice('Projet complet exporté avec transitions et pistes audio.')}
    const drawVideo=(v:HTMLVideoElement,alpha=1,shift=0,scale=1)=>{
      if(!ctx||!v.videoWidth)return
      const fit=Math.max(canvas.width/v.videoWidth,canvas.height/v.videoHeight)
      const w=v.videoWidth*fit,h=v.videoHeight*fit
      const clipIndex=videoElements.indexOf(v)
      const clipId=clipIndex>=0?sequence[clipIndex]?.id:''
      const grade=segmentGrades.filter(s=>s.clipId===clipId&&s.start<=v.currentTime).sort((a,b)=>b.start-a.start)[0]
      const gradeFilter=grade?'brightness('+grade.brightness*Math.pow(2,grade.exposure/100)+'%) contrast('+grade.contrast+'%) saturate('+grade.saturation*grade.vibrance/100+'%) sepia('+grade.temperature/250+') hue-rotate('+hue+'deg)':previewFilter
      ctx.save();ctx.globalAlpha=alpha;ctx.filter=gradeFilter
      ctx.translate(canvas.width/2+shift+canvas.width*frameX/100,canvas.height/2+canvas.height*frameY/100);ctx.rotate(rotation*Math.PI/180);ctx.scale((mirror?-1:1)*scale*(frameZoom/100),scale*(frameZoom/100))
      ctx.drawImage(v,-w/2,-h/2,w,h);ctx.restore();ctx.filter='none';ctx.globalAlpha=1
    }
    const drawCaption=(video:HTMLVideoElement,clipIndex:number)=>{
      const timed=timedCaptions.filter(item=>item.clipId===sequence[clipIndex]?.id&&video.currentTime>=item.start&&video.currentTime<=item.end).sort((a,b)=>b.start-a.start)[0]
      const visibleText=timed?.text||caption;if(!visibleText.trim()||!ctx)return
      ctx.font='bold 42px Arial';ctx.textAlign='center';ctx.lineWidth=5;ctx.strokeStyle='rgba(0,0,0,.8)';ctx.fillStyle='white'
      const pos=timed?.position||captionPosition;const y=pos==='top'?70:pos==='center'?canvas.height/2:canvas.height-60
      ctx.strokeText(visibleText,canvas.width/2,y,canvas.width-80);ctx.fillText(visibleText,canvas.width/2,y,canvas.width-80)
    }
    try{
      for(let i=0;i<sequence.length;i++){
        const v=document.createElement('video');v.src=sequence[i].url;v.muted=false;v.volume=1;v.playsInline=true;v.preload='auto'
        await new Promise<void>((resolve,reject)=>{v.onloadedmetadata=()=>resolve();v.onerror=()=>reject(new Error('Impossible de lire '+sequence[i].file.name));v.load()})
        await new Promise<void>(resolve=>{if(v.readyState>=2){resolve();return}v.onloadeddata=()=>resolve()})
        videoElements.push(v)
      }
      if(audioTracks.length||videoElements.length){
        const AudioContextClass=window.AudioContext
        if(AudioContextClass){
          audioContext=new AudioContextClass()
          const destination=audioContext.createMediaStreamDestination()
          videoElements.forEach(v=>{const source=audioContext!.createMediaElementSource(v);const gain=audioContext!.createGain();gain.gain.value=0;source.connect(gain);gain.connect(destination);(v as HTMLVideoElement & {__kenGain?:GainNode}).__kenGain=gain})
          audioTracks.forEach(track=>{
            const a=new Audio(track.url);a.preload='auto';a.loop=false
            const source=audioContext!.createMediaElementSource(a);const gain=audioContext!.createGain();gain.gain.setValueAtTime(0,audioContext!.currentTime)
            gain.gain.linearRampToValueAtTime(track.volume/100,audioContext!.currentTime+Math.max(0,track.offset)+0.03)
            source.connect(gain);gain.connect(destination);audioElements.push(a)
          })
          destination.stream.getAudioTracks().forEach(t=>stream.addTrack(t))
          await audioContext.resume()
        }else{videoElements.forEach(v=>{v.muted=true});if(audioTracks.length)setNotice('Web Audio indisponible : export vidéo sans pistes audio ajoutées.')}
      }
      audioElements.forEach(a=>{a.play().catch(()=>{})})
      const recorderStart=()=>{if(recorder.state==='inactive')recorder.start(250)}
      recorderStart()
      for(let i=0;i<videoElements.length;i++){
        const current=videoElements[i]
        const next=videoElements[i+1]
        const transition=next?next.dataset.transition||sequence[i+1].transitionIn:'cut'
        const currentRange=Math.max(.1,(sequence[i].sourceEnd??current.duration)-(sequence[i].sourceStart??0));const nextRange=next?Math.max(.1,(sequence[i+1].sourceEnd??next.duration)-(sequence[i+1].sourceStart??0)):0
        const duration=next&&transition!=='cut'?Math.min(sequence[i+1].transitionDuration||0.5,Math.max(.2,currentRange*.45),Math.max(.2,nextRange*.45)):0
        const currentGain=(current as HTMLVideoElement & {__kenGain?:GainNode}).__kenGain
        const nextGain=next?(next as HTMLVideoElement & {__kenGain?:GainNode}).__kenGain:undefined
        if(currentGain)currentGain.gain.setValueAtTime(1,audioContext?.currentTime||0)
        current.currentTime=sequence[i].sourceStart??0;await current.play()
        let transitionStarted=false;let transitionStart=0
        if(next){next.currentTime=sequence[i+1].sourceStart??0}
        await new Promise<void>((resolve,reject)=>{
          const paint=()=>{
            if(current.error){reject(new Error('Erreur de lecture : '+sequence[i].file.name));return}
            const remaining=(sequence[i].sourceEnd??current.duration)-current.currentTime
            if(next&&duration>0&&!transitionStarted&&remaining<=duration){
              transitionStarted=true;transitionStart=current.currentTime
              next.play().catch(reject)
              if(currentGain&&nextGain&&audioContext){const now=audioContext.currentTime;currentGain.gain.cancelScheduledValues(now);nextGain.gain.cancelScheduledValues(now);currentGain.gain.setValueAtTime(1,now);nextGain.gain.setValueAtTime(0,now);currentGain.gain.linearRampToValueAtTime(0,now+duration);nextGain.gain.linearRampToValueAtTime(1,now+duration)}
            }
            if(transitionStarted&&next){
              const t=Math.max(0,Math.min(1,(current.currentTime-transitionStart)/duration))
              ctx!.fillStyle='black';ctx!.fillRect(0,0,canvas.width,canvas.height)
              if(transition==='fade'){drawVideo(current,1-t);drawVideo(next,t)}
              else if(transition==='fade-black'){if(t<.5)drawVideo(current,1-t*2);else drawVideo(next,(t-.5)*2)}
              else if(transition==='slide'){drawVideo(current,1,-canvas.width*t);drawVideo(next,1,canvas.width*(1-t))}
              else if(transition==='zoom'){drawVideo(current,1-t,0,1+.12*t);drawVideo(next,t,0,1.12-.12*t)}
              else{drawVideo(current);drawVideo(next,t)}
              if(t>=1){current.pause();resolve();return}
            }else{ctx!.fillStyle='black';ctx!.fillRect(0,0,canvas.width,canvas.height);drawVideo(current)}
            applyCubeLut(ctx!,canvas);applyRgbCurves(ctx!,canvas);drawColorWheels(ctx!,canvas);drawImageLayers(ctx!,canvas,current.currentTime);drawCaption(current,i)
            if(current.ended||current.currentTime>=(sequence[i].sourceEnd??current.duration)-.015){current.pause();resolve();return}
            requestAnimationFrame(paint)
          }
          requestAnimationFrame(paint)
        })
        current.pause()
        if(currentGain&&audioContext)currentGain.gain.setValueAtTime(0,audioContext.currentTime)
        if(next&&nextGain&&duration>0){nextGain.gain.setValueAtTime(1,audioContext?.currentTime||0)}
        setNotice('Rendu du projet : clip '+(i+1)+' / '+videoElements.length)
      }
      if(recorder.state!=='inactive')recorder.stop()
    }catch(error){
      renderError=error instanceof Error?error.message:'erreur inconnue'
      if(recorder.state!=='inactive')recorder.stop()
      else{cleanup();setExporting(false);setNotice('Assemblage interrompu : '+renderError)}
    }
  }

  useEffect(()=>{
    if(panel!=='vfx'||!chromaEnabled||(!vfxBackground&&!vfxVideoBackground))return
    const canvas=vfxPreviewCanvasRef.current,source=videoRef.current
    if(!canvas||!source)return
    const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)return
    const foreground=document.createElement('canvas');foreground.width=480;foreground.height=270
    const fg=foreground.getContext('2d',{willReadFrequently:true});if(!fg)return
    let backgroundVideo:HTMLVideoElement|null=null,raf=0,last=0,active=true
    if(vfxVideoBackground){backgroundVideo=document.createElement('video');backgroundVideo.src=vfxVideoBackground.url;backgroundVideo.muted=true;backgroundVideo.loop=true;backgroundVideo.playsInline=true;backgroundVideo.play().catch(()=>{})}
    const draw=()=>{if(!active)return;const now=performance.now();if(now-last>90&&source.readyState>=2){last=now;try{ctx.clearRect(0,0,480,270);if(backgroundVideo&&backgroundVideo.readyState>=2)ctx.drawImage(backgroundVideo,0,0,480,270);else if(vfxBackground)ctx.drawImage(vfxBackground.image,0,0,480,270);else ctx.fillStyle='#172338',ctx.fillRect(0,0,480,270);fg.clearRect(0,0,480,270);fg.drawImage(source,0,0,480,270);applyChromaKey(fg,foreground);applyManualMask(fg,foreground);ctx.drawImage(foreground,0,0)}catch{}}
      raf=requestAnimationFrame(draw)}
    canvas.width=480;canvas.height=270;draw()
    return()=>{active=false;cancelAnimationFrame(raf);if(backgroundVideo){backgroundVideo.pause();backgroundVideo.removeAttribute('src');backgroundVideo.load()}}
  },[panel,chromaEnabled,chromaColor,chromaTolerance,chromaSoftness,chromaSpill,manualMaskEnabled,manualMaskPoints,manualMaskMode,manualBrushStrokes,maskKeyframes,playheadTime,vfxBackground,vfxVideoBackground])

  return <section className={'video-studio video-studio-pro video-mobile-editor'+(toolPageOpen?' tool-page-open':'')}>
    <div className="video-mobile-topbar"><button className="video-back-button" onClick={()=>setNotice('Projet en cours · vos modifications restent dans cette session.')}>‹</button><div><b>KENNETH VIDEO</b><small>{file?file.name:'Nouveau projet'}</small></div><button className="button-primary" onClick={()=>{setPanel('export');setToolPageOpen(true)}}>Exporter</button></div>
    <div className="video-history-actions"><button type="button" onClick={undoEditorChange} disabled={!undoStack.length}>↶ Annuler</button><button type="button" onClick={redoEditorChange} disabled={!redoStack.length}>↷ Rétablir</button></div>
    <div className="video-mode-switch video-mode-switch-mobile"><button className={mode==='edit'?'active':''} onClick={()=>setMode('edit')}>✂ Montage</button><button className={mode==='generate'?'active':''} onClick={()=>{setMode('generate');setPanel('ai');setToolPageOpen(true)}}>✧ Génération IA</button></div>
    <div className="video-pro-layout">
      <main className="video-pro-main">
        <div className="panel video-preview-panel">
          <div className="video-panel-heading video-preview-heading"><div><div className="eyebrow">APERÇU EN DIRECT</div><h2>{file?file.name:'Votre création'}</h2></div><button className="button-primary" onClick={()=>inputRef.current?.click()}>＋ Vidéo</button></div>
          <input ref={inputRef} hidden type="file" accept="video/*" multiple onChange={e=>{if(e.target.files)chooseVideos(e.target.files);e.currentTarget.value=''}}/>
          {url?<div className={'video-live-stage overlay-'+overlayEffect} onPointerUp={e=>{imageLayerDragRef.current=false;imageLayerResizeRef.current=null;if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId)}} onClick={e=>{if(!manualMaskEnabled||manualBrushEnabled||panel!=='vfx')return;const rect=e.currentTarget.getBoundingClientRect();setManualMaskPoints(prev=>[...prev,{x:Math.max(0,Math.min(100,(e.clientX-rect.left)/rect.width*100)),y:Math.max(0,Math.min(100,(e.clientY-rect.top)/rect.height*100))}])}} onPointerDown={e=>{if(panel==='compositing'&&selectedImageLayerId){e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);imageLayerDragRef.current=true;const r=e.currentTarget.getBoundingClientRect(),x=Math.max(0,Math.min(100,(e.clientX-r.left)/r.width*100)),y=Math.max(0,Math.min(100,(e.clientY-r.top)/r.height*100));setImageLayers(prev=>prev.map(layer=>layer.id===selectedImageLayerId?{...layer,x,y}:layer));return}if(!manualMaskEnabled||!manualBrushEnabled||panel!=='vfx')return;e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);const r=e.currentTarget.getBoundingClientRect();setManualBrushStrokes(prev=>[...prev,{mode:manualMaskMode,size:manualBrushSize,points:[{x:Math.max(0,Math.min(100,(e.clientX-r.left)/r.width*100)),y:Math.max(0,Math.min(100,(e.clientY-r.top)/r.height*100))}]}])}} onPointerMove={e=>{if(panel==='compositing'&&imageLayerResizeRef.current&&e.currentTarget.hasPointerCapture(e.pointerId)){const r=e.currentTarget.getBoundingClientRect(),d=imageLayerResizeRef.current,dx=e.clientX-d.startX,dy=e.clientY-d.startY,delta=Math.max(-d.stageWidth*.8,Math.min(d.stageWidth*2,Math.max(dx,dy)));updateImageLayer(d.id,{scale:Math.max(5,Math.min(500,d.startScale+delta/r.width*100))});return}if(panel==='compositing'&&imageLayerDragRef.current&&e.currentTarget.hasPointerCapture(e.pointerId)){const r=e.currentTarget.getBoundingClientRect(),x=Math.max(0,Math.min(100,(e.clientX-r.left)/r.width*100)),y=Math.max(0,Math.min(100,(e.clientY-r.top)/r.height*100));setImageLayers(prev=>prev.map(layer=>layer.id===selectedImageLayerId?{...layer,x,y}:layer));return}if(!manualMaskEnabled||!manualBrushEnabled||panel!=='vfx'||!e.currentTarget.hasPointerCapture(e.pointerId))return;const r=e.currentTarget.getBoundingClientRect(),point={x:Math.max(0,Math.min(100,(e.clientX-r.left)/r.width*100)),y:Math.max(0,Math.min(100,(e.clientY-r.top)/r.height*100))};setManualBrushStrokes(prev=>prev.map((s,i)=>i===prev.length-1&&s.points.length<600?{...s,points:[...s.points,point]}:s))}} style={manualBrushEnabled&&manualMaskEnabled?{touchAction:'none'}:undefined}><svg className="video-preview-filter-defs" aria-hidden="true" focusable="false"><defs><filter id="ken-rgb-curves"><feComponentTransfer><feFuncR type="table" tableValues={curveFilterValues.master}/><feFuncG type="table" tableValues={curveFilterValues.master}/><feFuncB type="table" tableValues={curveFilterValues.master}/></feComponentTransfer><feComponentTransfer><feFuncR type="table" tableValues={curveFilterValues.red}/><feFuncG type="table" tableValues={curveFilterValues.green}/><feFuncB type="table" tableValues={curveFilterValues.blue}/></feComponentTransfer></filter></defs></svg><video key={transitionPreviewKey} ref={videoRef} className={'video-preview transition-preview-'+activeTransition} src={url} controls playsInline onLoadedMetadata={e=>{const d=e.currentTarget.duration;const selected=clips.find(c=>c.id===activeClipId);const start=selected?.sourceStart??0;const end=selected?.sourceEnd??d;setDuration(d);setTrimStart(start);setTrimEnd(Math.min(d,end));e.currentTarget.currentTime=start;e.currentTarget.playbackRate=playbackSpeed;setClips(prev=>prev.map(c=>c.id===activeClipId?{...c,duration:d}:c))}} style={{transform:`translate(${frameX+ (cameraEffect==='shake'?Math.sin(playheadTime*47)*cameraIntensity*.018:cameraEffect==='impact'?Math.sin(playheadTime*38)*cameraIntensity*.034*Math.max(0,1-playheadTime%1.15/1.15):0)}%,${frameY+(cameraEffect==='shake'?Math.cos(playheadTime*39)*cameraIntensity*.014:cameraEffect==='impact'?Math.cos(playheadTime*31)*cameraIntensity*.025*Math.max(0,1-playheadTime%1.15/1.15):0)}%) scale(${zoomStart/100*frameZoom/100*(cameraEffect==='zoom'?1+cameraIntensity/500:cameraEffect==='impact'?1+cameraIntensity/900*Math.max(0,1-playheadTime%1.15/1.15):1)}) rotate(${rotation}deg) scaleX(${mirror?-1:1})`,filter:showOriginal?'none':(cameraEffect==='flash'&&playheadTime%1.15<.12?`brightness(${1+cameraIntensity/30}) `:'')+`url(#ken-rgb-curves) ${previewFilter}`,aspectRatio:aspect==='16:9'?'16/9':aspect==='9:16'?'9/16':aspect==='1:1'?'1/1':'4/5'}} onTimeUpdate={e=>{const t=e.currentTarget.currentTime;setPlayheadTime(t);if(t>=trimEnd-.025&&!e.currentTarget.paused){e.currentTarget.pause();e.currentTarget.currentTime=trimEnd;setPlayheadTime(trimEnd)}}} onRateChange={e=>setPlaybackSpeed(e.currentTarget.playbackRate)}/>{safeGuides&&<div className="video-safe-guides" aria-hidden="true"><span/><i/></div>}{manualMaskEnabled&&(manualMaskPoints.length>0||manualBrushStrokes.length>0)&&<svg className="video-manual-mask-overlay" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">{manualMaskPoints.length>0&&<polygon points={manualMaskPoints.map(p=>p.x+','+p.y).join(' ')} fill="rgba(255,190,40,.18)" stroke="#ffc04d" strokeWidth=".7" strokeDasharray="2 1"/>}{manualBrushStrokes.map((s,i)=><polyline key={i} points={s.points.map(p=>p.x+','+p.y).join(' ')} fill="none" stroke={s.mode==='protect'?'#36e0a1':'#ff5c68'} strokeWidth={s.size} strokeLinecap="round" strokeLinejoin="round"/>)}</svg>}{model3dUrl&&<div className="video-3d-stage-overlay" style={{left:model3dPosition.x+'%',top:model3dPosition.y+'%',width:model3dPosition.size+'%',opacity:model3dPosition.opacity/100}}><ModelViewer3D src={model3dUrl} alt={model3dName||model3dFile?.name||'Objet 3D'} camera-controls disable-pan shadow-intensity="1" exposure="1" environment-image="neutral" style={{width:'100%',height:'100%',background:'transparent'}}/></div>}{imageLayers.map(source=>{const layer=getAnimatedImageLayer(source,playheadTime);return <div key={layer.id} className={'video-composite-layer-wrap '+(layer.id===selectedImageLayerId?'is-selected':'')} style={{left:layer.x+'%',top:layer.y+'%',width:30*layer.scale/100+'%',opacity:layer.opacity/100,transform:'translate(-50%,-50%) rotate('+layer.rotation+'deg)'}} onPointerDown={e=>{e.stopPropagation();setSelectedImageLayerId(layer.id)}}><img className="video-composite-preview-layer" src={layer.url} alt="" style={{transform:'scaleX('+(layer.flipX?-1:1)+')'}}/>{layer.id===selectedImageLayerId&&<button type="button" className="video-layer-resize-handle" aria-label="Redimensionner le calque" onPointerDown={e=>{e.preventDefault();e.stopPropagation();const stage=e.currentTarget.closest('.video-live-stage');if(!stage)return;const r=stage.getBoundingClientRect();imageLayerResizeRef.current={id:layer.id,startX:e.clientX,startY:e.clientY,startScale:layer.scale,stageWidth:r.width};stage.setPointerCapture(e.pointerId)}}/>}</div>})}<div className={'video-caption-overlay '+captionPosition}>{caption}</div></div>:<button className="video-empty" onClick={()=>inputRef.current?.click()}><span>▶</span><b>Importer plusieurs clips vidéo</b><small>MP4, WebM, MOV · 150 Mo maximum par clip</small></button>}
          <div className="video-notice" role="status">{notice}</div>
          {file&&<div className="video-file-meta"><span>{file.type}</span><span>{(file.size/1048576).toFixed(1)} Mo</span><button className="button-quiet" onClick={()=>{clips.forEach(c=>URL.revokeObjectURL(c.url));setClips([]);setFile(null);setUrl('');setActiveClipId('');setDuration(0);setTrimStart(0);setTrimEnd(0)}}>Vider le projet</button></div>}
        </div>
        <aside className="panel video-tools-panel">
        <div className="video-tool-panel-heading"><div><div className="eyebrow">{toolPageOpen?'ESPACE DE RÉGLAGE':'OUTILS DE MONTAGE'}</div><h2>{toolPageOpen?activePanelLabel:'Choisir un outil'}</h2></div>{toolPageOpen&&<button type="button" className="video-tool-done" onClick={()=>setToolPageOpen(false)}>OK · Terminer</button>}</div>
        {!toolPageOpen&&<div className="video-tool-tabs">{panels.map(p=><button key={p.id} className={panel===p.id?'active':''} onClick={()=>{setPanel(p.id);setToolPageOpen(true)}}><span>{p.icon}</span>{p.label}</button>)}</div>}
        <div className="video-tool-content" style={{display:toolPageOpen?'':'none'}}>
          {panel==='compositing'&&<><h3>Compositing & calques</h3>
            <CharacterStudio/><section className="video-3d-workspace">
              <div className="video-3d-heading"><b>◇ Atelier d’objets 3D</b><span>GLB / glTF · aperçu interactif</span></div>
              <p className="video-engine-note">Importez un modèle 3D détaillé. Faites-le pivoter avec la souris ou le doigt et rapprochez la caméra avec le zoom. Le format GLB est recommandé car il regroupe généralement le modèle et ses textures dans un seul fichier.</p>
              <ModelLibrary onLoad={(remoteUrl,name)=>{if(model3dUrl.startsWith('blob:'))URL.revokeObjectURL(model3dUrl);setModel3dFile(null);setModel3dName(name);setModel3dUrl(remoteUrl);setModel3dError('');setNotice('Modèle 3D chargé depuis la bibliothèque : '+name)}}/>
              <input ref={model3dInputRef} hidden type="file" accept=".glb,.gltf,model/gltf-binary,model/gltf+json" onChange={e=>{const picked=e.currentTarget.files?.[0];if(picked){if(model3dUrl)URL.revokeObjectURL(model3dUrl);const next=URL.createObjectURL(picked);setModel3dFile(picked);setModel3dName(picked.name);setModel3dUrl(next);setModel3dError('');setNotice('Modèle 3D chargé dans l’atelier : '+picked.name)}e.currentTarget.value=''}}/>
              <button type="button" className="button-primary" onClick={()=>model3dInputRef.current?.click()}>＋ Importer un modèle 3D (.GLB / .GLTF)</button>
              {model3dUrl?<><div className="video-3d-file"><b>{model3dName||model3dFile?.name||'Modèle 3D'}</b><small>{model3dFile?(model3dFile.size/1024/1024).toFixed(2)+' Mo · fichier local':'Modèle distant · chargé à la demande'}</small><button type="button" onClick={()=>{if(model3dUrl.startsWith('blob:'))URL.revokeObjectURL(model3dUrl);setModel3dUrl('');setModel3dFile(null);setModel3dName('');setModel3dError('')}}>Retirer</button></div>
              {(()=>{const ModelViewer='model-viewer' as any;return <ModelViewer src={model3dUrl} alt={model3dName||model3dFile?.name||'Modèle 3D'} camera-controls auto-rotate shadow-intensity="1" exposure="1" environment-image="neutral" touch-action="pan-y" style={{display:'block',width:'100%',height:'300px',background:'radial-gradient(ellipse at center,#263b55,#0b1423)',borderRadius:'12px',overflow:'hidden'}} onError={()=>setModel3dError('Impossible de lire ce modèle. Essayez un GLB autonome avec ses textures intégrées.')}/>})()}
              </>:<div className="video-3d-empty">Aucun modèle chargé. Importez un fichier GLB pour examiner un objet en trois dimensions.</div>}
              {model3dError&&<p className="video-engine-note">{model3dError}</p>}
              <div className="video-3d-stage-controls"><b>Placement sur la vidéo</b><label>Horizontal · {model3dPosition.x}%<input type="range" min="5" max="95" value={model3dPosition.x} onChange={e=>setModel3dPosition(p=>({...p,x:+e.target.value}))}/></label><label>Vertical · {model3dPosition.y}%<input type="range" min="5" max="95" value={model3dPosition.y} onChange={e=>setModel3dPosition(p=>({...p,y:+e.target.value}))}/></label><label>Taille · {model3dPosition.size}%<input type="range" min="10" max="85" value={model3dPosition.size} onChange={e=>setModel3dPosition(p=>({...p,size:+e.target.value}))}/></label><label>Opacité · {model3dPosition.opacity}%<input type="range" min="0" max="100" value={model3dPosition.opacity} onChange={e=>setModel3dPosition(p=>({...p,opacity:+e.target.value}))}/></label><button type="button" className="button-quiet" onClick={()=>setModel3dPosition({x:50,y:50,size:34,opacity:100})}>Réinitialiser le placement</button></div><p className="video-engine-note">Cette première étape sert à visualiser et inspecter le modèle. Son insertion comme calque 3D dans la scène vidéo, son ombre sur le décor et son export dans le rendu final seront développés ensuite. Les modèles importés doivent être libres d’utilisation ou disposer d’une licence compatible avec votre projet.</p>
            </section><p className="video-engine-note">Ajoutez des objets graphiques prêts à l’emploi ou importez vos propres PNG transparents, logos et images. Les éléments peuvent être superposés et positionnés sur la vidéo.</p><b>Effets cinéma · visuel + son synchronisés</b><div className="video-sticker-library"><button type="button" className="video-sticker-button" onClick={()=>addSynchronizedVfx("explosion","explosion")}><span>💥</span>Explosion + son</button><button type="button" className="video-sticker-button" onClick={()=>addSynchronizedVfx("smoke","whoosh")}><span>☁️</span>Fumée + souffle</button><button type="button" className="video-sticker-button" onClick={()=>addSynchronizedVfx("flame","fire")}><span>🔥</span>Flamme + feu</button><button type="button" className="video-sticker-button" onClick={()=>addSynchronizedVfx("lightning","thunder")}><span>⚡</span>Éclair + tonnerre</button></div><p className="video-engine-note">Les effets sont des animations 2D par images clés et des sons WAV synthétiques. Ils sont ajoutés au même temps de lecture ; le déplacement ultérieur des pistes reste manuel.</p><b>Bibliothèque d’éléments</b><div className="video-sticker-library">{[{id:"plane",label:"Avion"},{id:"house",label:"Maison"},{id:"car",label:"Voiture"},{id:"rocket",label:"Fusée"},{id:"tree",label:"Arbre"},{id:"pirate",label:"Masque pirate"},{id:"hero",label:"Masque héros"},{id:"crown",label:"Couronne"},{id:"sword",label:"Épée"}].map(item=><button type="button" className="video-sticker-button" key={item.id} onClick={()=>void addStickerAsset(item.id)}><span>{item.id==="plane"?"✈":item.id==="house"?"⌂":item.id==="car"?"🚗":item.id==="rocket"?"🚀":item.id==="tree"?"🌳":item.id==="pirate"?"🏴‍☠️":item.id==="hero"?"🦸":item.id==="crown"?"♛":"⚔"}</span>{item.label}</button>)}</div><label className="video-range-label">Type du prochain calque<select value={newLayerCategory} onChange={e=>setNewLayerCategory(e.target.value as NonNullable<ImageLayer['category']>)}><option value="image">Image / personnage complet</option><option value="character-skin">Partie de personnage · peau</option><option value="character-hair">Partie de personnage · cheveux</option><option value="character-clothing">Partie de personnage · vêtements</option><option value="watermark">Logo / filigrane</option><option value="sticker">Sticker</option><option value="prop">Objet / accessoire</option></select></label><button className="button-primary" onClick={()=>imageInputRef.current?.click()}>＋ Importer mes images / éléments HD</button><input ref={imageInputRef} hidden type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple onChange={e=>{if(e.target.files)void chooseImages(e.target.files);e.currentTarget.value=''}}/>{imageLayers.length?imageLayers.map((layer,index)=><div className="video-transition-setting" key={layer.id}><div className="video-layer-heading"><img src={layer.url} alt="Aperçu du calque"/><b>Calque {index+1} · {layer.file.name}</b></div><label>Catégorie du calque<select value={layer.category??'image'} onChange={e=>updateImageLayer(layer.id,{category:e.target.value as NonNullable<ImageLayer['category']>})}><option value="image">Image / personnage complet</option><option value="character-skin">Peau</option><option value="character-hair">Cheveux / coiffure</option><option value="character-clothing">Vêtements</option><option value="watermark">Logo / filigrane</option><option value="sticker">Sticker</option><option value="prop">Objet / accessoire</option></select></label><div className="video-layer-color-tools"><b>Personnaliser les couleurs de ce calque</b><label>Teinte · {layer.hue??0}°<input type="range" min="-180" max="180" value={layer.hue??0} onChange={e=>updateImageLayer(layer.id,{hue:+e.target.value})}/></label><label>Saturation · {layer.saturation??100}%<input type="range" min="0" max="250" value={layer.saturation??100} onChange={e=>updateImageLayer(layer.id,{saturation:+e.target.value})}/></label><label>Luminosité · {layer.brightness??100}%<input type="range" min="30" max="180" value={layer.brightness??100} onChange={e=>updateImageLayer(layer.id,{brightness:+e.target.value})}/></label><button type="button" className="button-quiet" onClick={()=>updateImageLayer(layer.id,{hue:0,saturation:100,brightness:100})}>Réinitialiser les couleurs</button></div><button type="button" className={selectedImageLayerId===layer.id?"video-layer-select active":"video-layer-select"} onClick={()=>{setSelectedImageLayerId(selectedImageLayerId===layer.id?"":layer.id);setNotice(selectedImageLayerId===layer.id?"Déplacement direct désactivé.":"Calque sélectionné : faites-le glisser sur l’aperçu vidéo.")}}>{selectedImageLayerId===layer.id?"✓ Déplacement sur aperçu activé":"↔ Déplacer sur l’aperçu"}</button><label>Position horizontale · {layer.x}%<input type="range" min="0" max="100" value={layer.x} onChange={e=>updateImageLayer(layer.id,{x:+e.target.value})}/></label><label>Position verticale · {layer.y}%<input type="range" min="0" max="100" value={layer.y} onChange={e=>updateImageLayer(layer.id,{y:+e.target.value})}/></label><label>Taille · {layer.scale}%<input type="range" min="10" max="250" value={layer.scale} onChange={e=>updateImageLayer(layer.id,{scale:+e.target.value})}/></label><label>Rotation · {layer.rotation}°<input type="range" min="-180" max="180" value={layer.rotation} onChange={e=>updateImageLayer(layer.id,{rotation:+e.target.value})}/></label><button type="button" className="button-quiet" onClick={()=>updateImageLayer(layer.id,{flipX:!layer.flipX})}>{layer.flipX?"↔ Rétablir le sens":"↔ Retourner horizontalement"}</button><button type="button" className="button-quiet" onClick={()=>updateImageLayer(layer.id,{rotation:0,flipX:false})}>Réinitialiser rotation / miroir</button><label>Opacité · {layer.opacity}%<input type="range" min="0" max="100" value={layer.opacity} onChange={e=>updateImageLayer(layer.id,{opacity:+e.target.value})}/></label><div className="video-millisecond-controls"><b>Précision temporelle</b><label>Temps (secondes)<input type="number" min="0" max={duration||undefined} step="0.001" value={playheadTime.toFixed(3)} onChange={e=>setPlayheadTime(Math.max(0,Math.min(duration||Number.MAX_SAFE_INTEGER,Number(e.target.value)||0)))}/></label><div className="video-layer-actions"><button type="button" className="button-quiet" onClick={()=>setPlayheadTime(t=>Math.max(0,t-.001))}>− 1 ms</button><button type="button" className="button-quiet" onClick={()=>setPlayheadTime(t=>Math.min(duration||Number.MAX_SAFE_INTEGER,t+.001))}>＋ 1 ms</button><button type="button" className="button-quiet" onClick={()=>setPlayheadTime(t=>Math.max(0,t-.033333))}>← 1 image</button><button type="button" className="button-quiet" onClick={()=>setPlayheadTime(t=>Math.min(duration||Number.MAX_SAFE_INTEGER,t+.033333))}>1 image →</button></div><small>Le temps est réglable au millième de seconde ; l'image affichée dépend de la cadence de la vidéo.</small></div><button type="button" className="button-primary" onClick={()=>addImageLayerKeyframe(layer.id)}>◆ Enregistrer la position à {playheadTime.toFixed(2)} s</button>{layer.keyframes.length>=2&&<><div className="video-engine-note">Réglage de l’animation · {layer.keyframes.length} images clés</div><div className="video-layer-actions"><button type="button" className="button-quiet" onClick={()=>tuneImageLayerAnimation(layer.id,.5,1)}>⏩ Deux fois plus rapide</button><button type="button" className="button-quiet" onClick={()=>tuneImageLayerAnimation(layer.id,2,1)}>🐢 Deux fois plus lent</button></div><div className="video-layer-actions"><button type="button" className="button-quiet" onClick={()=>tuneImageLayerAnimation(layer.id,1,1.2)}>＋ Intensifier</button><button type="button" className="button-quiet" onClick={()=>tuneImageLayerAnimation(layer.id,1,.8)}>－ Atténuer</button></div></>}<div className="video-engine-note">Mouvements prédéfinis</div><div className="video-layer-actions"><button type="button" className="button-quiet" onClick={()=>applyImageMotionPreset(layer.id,'enter')}>↘ Entrée</button><button type="button" className="button-quiet" onClick={()=>applyImageMotionPreset(layer.id,'exit')}>↗ Sortie</button><button type="button" className="button-quiet" onClick={()=>applyImageMotionPreset(layer.id,'flight')}>✈ Vol</button></div><div className="video-layer-actions"><button type="button" className="button-quiet" onClick={()=>applyImageMotionPreset(layer.id,'bounce')}>↕ Rebond</button><button type="button" className="button-quiet" onClick={()=>applyImageMotionPreset(layer.id,'spin')}>⟳ Rotation</button><button type="button" className="button-quiet" onClick={()=>applyImageMotionPreset(layer.id,'fade')}>◌ Fondu</button></div><div className="video-engine-note">{layer.keyframes.length} position(s) clé · interpolation automatique</div>{layer.keyframes.length>0&&<div className="video-keyframe-list">{[...layer.keyframes].sort((a,b)=>a.time-b.time).map((keyframe,keyIndex)=><div className="video-keyframe-row" key={keyframe.time}><span><b>Position {keyIndex+1}</b><small>{keyframe.time.toFixed(2)} s · X {keyframe.x.toFixed(0)}% · Y {keyframe.y.toFixed(0)}%</small></span><button type="button" className="button-quiet" onClick={()=>setImageLayers(prev=>prev.map(item=>item.id===layer.id?{...item,keyframes:item.keyframes.filter(k=>k.time!==keyframe.time)}:item))}>Retirer</button></div>)}</div>}<div className="video-layer-actions"><button type="button" className="button-quiet" onClick={()=>void duplicateImageLayer(layer.id)}>＋ Dupliquer</button><button type="button" className="button-quiet" disabled={index===imageLayers.length-1} onClick={()=>moveImageLayer(layer.id,'up')}>↑ Avancer</button><button type="button" className="button-quiet" disabled={index===0} onClick={()=>moveImageLayer(layer.id,'down')}>↓ Reculer</button></div><button className="button-quiet" onClick={()=>removeImageLayer(layer.id)}>Supprimer ce calque</button></div>):<p className="video-engine-note">Aucun calque image. Importez un logo ou une image pour commencer.</p>}<p className="video-engine-note">Les calques image sont intégrés au rendu du clip actif et à l’export de la séquence. Les masques fournis sont des éléments graphiques à positionner manuellement : le suivi automatique des visages et des mouvements n’est pas encore activé.</p></>}
          {panel==='framing'&&<><h3>Cadrage & composition</h3><p className="video-engine-note">Ajustez le zoom, la position du sujet et les repères de composition. Ces réglages sont appliqués au rendu du clip et du projet.</p><label className="video-range-label">Échelle / recadrage <b>{frameZoom}%</b><input type="range" min="100" max="220" value={frameZoom} onChange={e=>setFrameZoom(+e.target.value)}/></label><label className="video-range-label">Position horizontale <b>{frameX}%</b><input type="range" min="-50" max="50" value={frameX} onChange={e=>setFrameX(+e.target.value)}/></label><label className="video-range-label">Position verticale <b>{frameY}%</b><input type="range" min="-50" max="50" value={frameY} onChange={e=>setFrameY(+e.target.value)}/></label><label className="video-range-label"><input type="checkbox" checked={safeGuides} onChange={e=>setSafeGuides(e.target.checked)}/> Repères de cadrage (tiers + zone de sécurité)</label><div className="video-quick-buttons"><button onClick={()=>{setFrameZoom(100);setFrameX(0);setFrameY(0)}}>Réinitialiser le cadrage</button><button onClick={()=>setSafeGuides(v=>!v)}>{safeGuides?'Masquer':'Afficher'} les repères</button></div></>}
          {panel==='edit'&&<><h3>Édition rapide</h3><div className="video-quick-buttons"><button type="button" onClick={splitActiveClip}>✂ Diviser le clip ici</button><button type="button" onClick={addColorCut}>＋ Ajouter un point de couleur</button><button type="button" onClick={saveGradeToSegment}>Enregistrer la couleur du segment</button><button type="button" onClick={()=>{const last=[...segmentGrades].filter(s=>s.clipId===activeClipId).sort((a,b)=>b.start-a.start)[0];if(last)removeColorCut(last.id);else setNotice('Aucun point de couleur à supprimer.')}}>Supprimer le dernier point couleur</button></div><label className="video-range-label">Vitesse <b>{playbackSpeed.toFixed(2)}×</b><input type="range" min="0.25" max="3" step="0.05" value={playbackSpeed} onChange={e=>{const v=+e.target.value;setPlaybackSpeed(v);if(videoRef.current)videoRef.current.playbackRate=v}}/></label><div className="video-quick-buttons"><button onClick={()=>setRotation(v=>(v+270)%360)}>↶ Rotation</button><button onClick={()=>setRotation(v=>(v+90)%360)}>↻ Rotation</button><button className={mirror?'active':''} onClick={()=>setMirror(v=>!v)}>⇋ Miroir</button><button onClick={()=>{setRotation(0);setMirror(false);setPlaybackSpeed(1);if(videoRef.current)videoRef.current.playbackRate=1}}>Réinitialiser</button></div><label className="video-range-label">Format de l’aperçu<select value={aspect} onChange={e=>setAspect(e.target.value as typeof aspect)}><option value="16:9">Paysage 16:9</option><option value="9:16">Portrait 9:16</option><option value="1:1">Carré 1:1</option><option value="4:5">Social 4:5</option></select></label><p className="video-engine-note">Vitesse, rotation et miroir sont appliqués à l’aperçu. La vitesse est lue en direct ; l’export conserve actuellement le flux de lecture du navigateur.</p></>}
          {panel==='color'&&<><h3>Étalonnage cinéma</h3><div className="video-color-subtabs">{([{id:'looks',label:'Looks'},{id:'auto',label:'Analyse IA'},{id:'basic',label:'Réglages'},{id:'curves',label:'Courbes'},{id:'wheels',label:'Roues'},{id:'lut',label:'LUT'}] as const).map(tab=><button type="button" key={tab.id} className={colorSection===tab.id?'active':''} onClick={()=>setColorSection(tab.id)}>{tab.label}</button>)}</div>{colorSection==='auto'&&<div className="video-color-section"><section className="video-auto-grade"><div><b>Analyse visuelle automatique</b><p className="video-engine-note">Échantillonne jusqu’à 5 images réparties dans la vidéo et mesure lumière, contraste, saturation et dominante. Analyse locale, sans API payante.</p></div><button type="button" className="button-primary" onClick={()=>void analyzeVideoScenes()}>✦ Analyser plusieurs scènes</button>{autoGrade&&<><div className="video-auto-grade-metrics"><span>Lumière <b>{autoGrade.metrics.luminance}%</b></span><span>Contraste <b>{autoGrade.metrics.contrast}%</b></span><span>Saturation <b>{autoGrade.metrics.saturation}%</b></span><span>Dominante R–B <b>{autoGrade.metrics.warmth>0?'+':''}{autoGrade.metrics.warmth}</b></span><span>Images analysées <b>{autoGrade.metrics.frames}</b></span><span>Variation lumière <b>{autoGrade.metrics.variation}%</b></span></div><p className="video-engine-note">Proposition : luminosité {autoGrade.brightness}%, contraste {autoGrade.contrast}%, saturation {autoGrade.saturation}%, température {autoGrade.temperature>0?'+':''}{autoGrade.temperature}, exposition {autoGrade.exposure>0?'+':''}{(autoGrade.exposure/50).toFixed(1)} EV.</p><button type="button" className="button-primary" onClick={applyAutoGrade}>Appliquer la proposition</button><div className="video-auto-scenes"><b>Propositions par image</b>{autoGrade.scenes.map((scene,index)=><div className="video-auto-scene" key={index}><span>Image {index+1} · {Math.floor(scene.time/60)}:{String(Math.floor(scene.time%60)).padStart(2,'0')}</span><small>Lum. {scene.brightness}% · Contraste {scene.contrast}% · Saturation {scene.saturation}%</small><button type="button" onClick={()=>applySceneGrade(scene)}>Appliquer à l’aperçu</button></div>)}</div></>}</section></div>}{colorSection==='looks'&&<div className="video-color-section"><section className="video-look-library"><div className="video-look-heading"><b>Looks cinématographiques</b><small>Choisissez une ambiance puis personnalisez-la.</small></div><div className="video-look-categories">{(['Tous','Favoris','Hollywood','K-drama','Documentaire','Animation','Publicité'] as const).map(category=><button type="button" key={category} className={lookCategory===category?'active':''} onClick={()=>setLookCategory(category)}>{category}</button>)}</div><div className="video-look-grid">{cinematicLooks.filter(look=>(lookCategory==='Tous'||lookCategory==='Favoris'&&lookFavorites.includes(look.name)||look.category===lookCategory)).map(look=><div key={look.name} className="video-look-card"><button type="button" className="video-look-apply" onClick={()=>applyCinematicLook(look)}><span className="video-look-swatch" style={{background:look.swatch}}/><strong>{look.name}</strong><small>{look.category} · {look.description}</small></button><button type="button" className="video-look-favorite" aria-label={lookFavorites.includes(look.name)?'Retirer des favoris':'Ajouter aux favoris'} onClick={()=>toggleLookFavorite(look.name)}>{lookFavorites.includes(look.name)?'★':'☆'}</button></div>)}</div></section><div className="video-look-tools"><button type="button" onClick={()=>setShowOriginal(v=>!v)}>{showOriginal?'Afficher le rendu':'Comparer avec l’original'}</button><button type="button" onClick={resetOriginalImage}>↺ Image originale</button></div></div>}{colorSection==='lut'&&<div className="video-color-section"><div className="video-color-wheels"><h4>Profil LUT 3D (.cube)</h4><p className="video-engine-note">Importez un profil de couleur 3D (2 à 33 points). La LUT est appliquée aux exports du clip et du projet complet ; l’aperçu vidéo reste sans LUT pour préserver la fluidité sur mobile.</p><button className="button-primary" onClick={()=>lutInputRef.current?.click()}>{cubeLut?'Changer la LUT':'＋ Importer une LUT .cube'}</button><input ref={lutInputRef} hidden type="file" accept=".cube,text/plain" onChange={e=>{const selected=e.target.files?.[0];if(selected)void importCubeLut(selected);e.currentTarget.value=''}}/>{cubeLut&&<div className="video-layer-heading"><b>✓ {cubeLut.name} · {cubeLut.size}³</b><button className="button-quiet" onClick={()=>{setCubeLut(null);setNotice('LUT retirée.')}}>Retirer</button></div>}</div></div>}{colorSection==='basic'&&<div className="video-color-section"><p className="video-engine-note">Réglez l’exposition, le contraste, la richesse des couleurs et la balance thermique. L’aperçu et le rendu du clip actif utilisent les mêmes filtres.</p><label className="video-range-label">Exposition <b>{exposure>0?'+':''}{(exposure/50).toFixed(1)} EV</b><input type="range" min="-100" max="100" value={exposure} onChange={e=>setExposure(+e.target.value)}/></label><label className="video-range-label">Luminosité <b>{brightness}%</b><input type="range" min="40" max="180" value={brightness} onChange={e=>setBrightness(+e.target.value)}/></label><label className="video-range-label">Contraste <b>{contrast}%</b><input type="range" min="50" max="180" value={contrast} onChange={e=>setContrast(+e.target.value)}/></label><label className="video-range-label">Saturation <b>{saturation}%</b><input type="range" min="0" max="200" value={saturation} onChange={e=>setSaturation(+e.target.value)}/></label><label className="video-range-label">Vibrance <b>{vibrance}%</b><input type="range" min="0" max="200" value={vibrance} onChange={e=>setVibrance(+e.target.value)}/></label><label className="video-range-label">Température <b>{temperature}</b><input type="range" min="-100" max="100" value={temperature} onChange={e=>setTemperature(+e.target.value)}/></label><label className="video-range-label">Teinte globale <b>{hue}°</b><input type="range" min="-180" max="180" value={hue} onChange={e=>setHue(+e.target.value)}/></label></div>}{colorSection==='curves'&&<div className="video-color-section"><div className="video-color-wheels"><h4>Courbes graphiques RGB</h4><p className="video-engine-note">Déplacez les points avec le doigt pour modifier la luminosité et les couleurs. Les extrémités restent fixes pour conserver les niveaux noir et blanc.</p><div className="video-curve-library"><b>Mes profils personnels</b><div className="video-curve-save-row"><input aria-label="Nom du profil couleur" value={curveProfileName} onChange={e=>setCurveProfileName(e.target.value)} maxLength={60} placeholder="Nommer mon étalonnage…"/><button type="button" onClick={saveCurveProfile}>Sauvegarder</button></div><div className="video-curve-file-actions"><button type="button" onClick={exportCurveProfiles}>Exporter JSON</button><button type="button" onClick={()=>curveProfileInputRef.current?.click()}>Importer JSON</button><input ref={curveProfileInputRef} hidden type="file" accept=".json,application/json" onChange={e=>{const f=e.target.files?.[0];if(f)void importCurveProfiles(f);e.currentTarget.value=''}}/></div>{curveProfiles.length?curveProfiles.map(profile=><div className="video-curve-saved-item" key={profile.id}><span><strong>{profile.name}</strong><small>{new Date(profile.createdAt).toLocaleDateString()}</small></span><button type="button" onClick={()=>loadCurveProfile(profile)}>Charger</button><button type="button" aria-label={'Supprimer '+profile.name} onClick={()=>deleteCurveProfile(profile.id)}>×</button></div>):<small>Aucun profil personnel sauvegardé sur cet appareil.</small>}</div><div className="video-curve-channel-tabs">{(['Master','Rouge','Vert','Bleu'] as CurveChannel[]).map(channel=><button type="button" key={channel} className={curveGraphTab===channel?'active':''} onClick={()=>setCurveGraphTab(channel)}>{channel}</button>)}</div><div className="video-curve-presets"><b>Préréglages cinéma</b><div className="video-curve-preset-list">{curvePresets.map(preset=><button type="button" key={preset.name} className="video-curve-preset" title={preset.description} onClick={()=>applyCurvePreset(preset)}><strong>{preset.name}</strong><small>{preset.description}</small></button>)}</div></div>{([{name:'Master' as CurveChannel,color:'#e8edf5'},{name:'Rouge' as CurveChannel,color:'#ef6262'},{name:'Vert' as CurveChannel,color:'#55ce8a'},{name:'Bleu' as CurveChannel,color:'#61a8ff'}] as const).filter(curve=>curve.name===curveGraphTab).map(curve=>{const points=curvePoints[curve.name];const path=smoothCurvePath(points);return <div className="video-curve-editor" key={curve.name}><div className="video-curve-title"><b style={{color:curve.color}}>{curve.name}</b><button type="button" className="video-curve-delete" disabled={curveSelected?.channel!==curve.name||curveSelected.index===0||curveSelected.index===points.length-1||points.length<=3} onClick={()=>removeSelectedCurvePoint(curve.name)}>Supprimer le point</button></div><svg viewBox="0 0 200 200" role="img" aria-label={'Courbe '+curve.name} onPointerDown={e=>{const rect=e.currentTarget.getBoundingClientRect();const x=(e.clientX-rect.left)/rect.width*200;const y=(e.clientY-rect.top)/rect.height*200;const candidates=points.map((p,index)=>({index,d:Math.hypot(p.x/255*200-x,(255-p.y)/255*200-y)})).filter(p=>p.index>0&&p.index<points.length-1).sort((a,b)=>a.d-b.d);if(candidates[0]&&candidates[0].d<20){setCurveSelected({channel:curve.name,index:candidates[0].index});setCurveDrag({channel:curve.name,index:candidates[0].index})}else{const point={x:Math.max(1,Math.min(254,x/200*255)),y:Math.max(1,Math.min(254,(1-y/200)*255))};const next=[...points,point].sort((a,b)=>a.x-b.x);const index=next.indexOf(point);setCurvePoints(prev=>({...prev,[curve.name]:next}));setCurveSelected({channel:curve.name,index});setCurveDrag({channel:curve.name,index})}e.currentTarget.setPointerCapture(e.pointerId)}} onPointerMove={e=>{if(curveDrag?.channel===curve.name)updateCurvePoint(curve.name,curveDrag.index,e)}} onPointerUp={()=>setCurveDrag(null)} onPointerCancel={()=>setCurveDrag(null)}><path d="M0 0V200H200" className="video-curve-axis"/><path d="M0 200L200 0" className="video-curve-guide"/><path d={path} className="video-curve-line" style={{stroke:curve.color}}/>{points.map((p,index)=><circle key={index} cx={p.x/255*200} cy={(255-p.y)/255*200} r={index===0||index===points.length-1?3:5} className={index===0||index===points.length-1?'video-curve-endpoint':'video-curve-point'} style={{stroke:curve.color,fill:curveSelected?.channel===curve.name&&curveSelected.index===index?curve.color:undefined}}/> )}</svg></div>})}<button className="button-quiet" onClick={resetRgbCurves}>Réinitialiser les courbes</button></div></div>}{colorSection==='wheels'&&<div className="video-color-section"><div className="video-color-wheels"><h4>Roues chromatiques</h4><p className="video-engine-note">Ajoutez une dominante douce aux ombres, tons moyens et hautes lumières. Le mélange est appliqué à l’aperçu et au rendu.</p><div className="video-wheel-row"><label><span>Ombres</span><input aria-label="Teinte des ombres" type="color" value={shadowTint} onChange={e=>setShadowTint(e.target.value)}/></label><input aria-label="Intensité des ombres" type="range" min="0" max="35" value={shadowMix} onChange={e=>setShadowMix(+e.target.value)}/><b>{shadowMix}%</b></div><div className="video-wheel-row"><label><span>Tons moyens</span><input aria-label="Teinte des tons moyens" type="color" value={midTint} onChange={e=>setMidTint(e.target.value)}/></label><input aria-label="Intensité des tons moyens" type="range" min="0" max="35" value={midMix} onChange={e=>setMidMix(+e.target.value)}/><b>{midMix}%</b></div><div className="video-wheel-row"><label><span>Hautes lumières</span><input aria-label="Teinte des hautes lumières" type="color" value={highlightTint} onChange={e=>setHighlightTint(e.target.value)}/></label><input aria-label="Intensité des hautes lumières" type="range" min="0" max="35" value={highlightMix} onChange={e=>setHighlightMix(+e.target.value)}/><b>{highlightMix}%</b></div></div><button className="button-quiet" onClick={resetColor}>Réinitialiser les couleurs</button></div>}<div className="video-edit-confirm"><button type="button" className="button-primary" onClick={()=>setNotice('Modification confirmée pour l’aperçu et le prochain export.')}>✓ Confirmer</button><button type="button" className="button-quiet" onClick={resetColor}>Annuler les couleurs</button></div></>}{panel==='effects'&&<><h3>Filtres & effets</h3><div className="video-effect-grid">{(['none','cinema','mono','warm','vivid','dream','vintage','noir','cyber','sunset','cold','matte','bleach','soft','crisp'] as Effect[]).map(e=><button key={e} className={effect===e?'active':''} onClick={()=>setEffect(e)}><span className={'video-effect-swatch '+e}/>{({none:'Original',cinema:'Cinéma',mono:'N&B',warm:'Chaud',vivid:'Vif',dream:'Doux',vintage:'Vintage',noir:'Noir profond',cyber:'Cyber néon',sunset:'Coucher soleil',cold:'Glacial',matte:'Mat',bleach:'Bleach',soft:'Flou doux',crisp:'Netteté'} as Record<Effect,string>)[e]}</button>)}</div><h3 className="video-effects-subtitle">Effets de texture</h3><div className="video-effect-grid">{(['none','vhs','glitch','vignette','grain','scanlines','lightleak'] as OverlayEffect[]).map(e=><button key={e} className={overlayEffect===e?'active':''} onClick={()=>setOverlayEffect(e)}><span className={'video-effect-swatch texture-'+e}/>{{none:'Aucun',vhs:'VHS',glitch:'Glitch RGB',vignette:'Vignette',grain:'Grain film',scanlines:'Scanlines',lightleak:'Fuite lumière'}[e]}</button>)}</div><p className="video-engine-note">Filtres et textures sont appliqués à l’aperçu et au rendu du clip actif. Les textures sont générées localement, sans téléchargement d’effets payants.</p><h3 className="video-effects-subtitle">Caméra cinématographique</h3><div className="video-effect-grid">{([{id:'none',label:'Aucune'},{id:'shake',label:'Tremblement'},{id:'impact',label:'Impact'},{id:'flash',label:'Flash lumineux'},{id:'zoom',label:'Zoom dramatique'},{id:'pan-left',label:'Panoramique gauche'},{id:'pan-right',label:'Panoramique droite'},{id:'tilt-up',label:'Inclinaison haut'},{id:'tilt-down',label:'Inclinaison bas'},{id:'roll',label:'Rotation caméra'}] as const).map(item=><button type="button" key={item.id} className={cameraEffect===item.id?'active':''} onClick={()=>setCameraEffect(item.id)}>{item.label}</button>)}</div><label className="video-control-label">Intensité : {cameraIntensity}%</label><input type="range" min="5" max="100" value={cameraIntensity} onChange={e=>setCameraIntensity(Number(e.target.value))}/><p className="video-engine-note">Tremblement, impact, flash et zoom sont calculés localement. Le tremblement et le zoom sont rendus sur le clip exporté ; le flash est visible dans l’aperçu.</p></>}
          {panel==='audio'&&<><h3>Audio & musique</h3><button className="button-primary" onClick={()=>audioInputRef.current?.click()}>＋ Ajouter une piste audio</button><div className="video-engine-note">Effets sonores générés localement · ajoutés à la position de lecture</div><div className="video-layer-actions"><button type="button" className="button-quiet" onClick={()=>addGeneratedSound('explosion')}>💥 Explosion</button><button type="button" className="button-quiet" onClick={()=>addGeneratedSound('impact')}>🥊 Impact</button><button type="button" className="button-quiet" onClick={()=>addGeneratedSound('whoosh')}>💨 Whoosh</button></div><div className="video-layer-actions"><button type="button" className="button-quiet" onClick={()=>addGeneratedSound('laser')}>⚡ Laser</button><button type="button" className="button-quiet" onClick={()=>addGeneratedSound('thunder')}>🌩 Tonnerre</button><button type="button" className="button-quiet" onClick={()=>addGeneratedSound('magic')}>✨ Magie</button><button type="button" className="button-quiet" onClick={()=>addGeneratedSound('fire')}>🔥 Feu</button></div><input ref={audioInputRef} hidden type="file" accept="audio/*" multiple onChange={e=>{if(e.target.files)chooseAudio(e.target.files);e.currentTarget.value=''}}/>{audioTracks.length>0?<div className="video-audio-track-list">{audioTracks.map((track,index)=><div className="video-audio-track" key={track.id}><b>♫ Piste {index+1} · {track.file.name}</b><div className="video-audio-lane"><span style={{left:`${Math.min(95,track.offset/300*100)}%`}}>{formatTime(track.offset)} · {track.file.name}</span></div><label className="video-range-label">Position de départ <b>{formatTime(track.offset)}</b><input type="range" min="0" max="300" step="0.001" value={track.offset} onChange={e=>updateAudioTrack(track.id,{offset:+e.target.value})}/></label><label className="video-range-label">Ajustement précis (secondes)<input type="number" min="0" max="300" step="0.001" value={track.offset.toFixed(3)} onChange={e=>updateAudioTrack(track.id,{offset:Math.max(0,Math.min(300,Number(e.target.value)||0))})}/></label><div className="video-layer-actions"><button type="button" className="button-quiet" onClick={()=>updateAudioTrack(track.id,{offset:Math.max(0,track.offset-.001)})}>− 1 ms</button><button type="button" className="button-quiet" onClick={()=>updateAudioTrack(track.id,{offset:Math.min(300,track.offset+.001)})}>＋ 1 ms</button><button type="button" className="button-quiet" onClick={()=>updateAudioTrack(track.id,{offset:playheadTime})}>↔ Aligner sur la lecture</button></div><label className="video-range-label">Volume <b>{track.volume}%</b><input type="range" min="0" max="150" step="1" value={track.volume} onChange={e=>updateAudioTrack(track.id,{volume:+e.target.value})}/></label><audio id={'audio-'+track.id} controls preload="metadata" src={track.url} onLoadedMetadata={e=>updateAudioTrack(track.id,{duration:e.currentTarget.duration||0})}/><button className="button-quiet" onClick={()=>removeAudioTrack(track.id)}>Retirer cette piste</button></div>)}</div>:<p className="video-engine-note">Aucune piste audio ajoutée.</p>}<p className="video-engine-note">Chaque piste possède maintenant une position de départ et un volume réglable, avec une représentation visuelle sur la timeline. Les pistes audio sont mixées dans l’export du clip actif ; l’export de toute la séquence reste à intégrer.</p></>}
          {panel==='captions'&&<><h3>Texte & sous-titres</h3><div className="video-subtitle-editor"><b>Reconnaissance vocale en direct</b><label>Langue parlée<select value={speechLanguage} onChange={e=>setSpeechLanguage(e.target.value)} disabled={speechListening}><option value="fr-FR">Français</option><option value="en-US">English (US)</option><option value="en-GB">English (UK)</option><option value="es-ES">Español</option><option value="de-DE">Deutsch</option></select></label><div className="video-subtitle-file-actions">{speechListening?<button type="button" onClick={stopLiveTranscription}>■ Arrêter l’écoute</button>:<button type="button" onClick={startLiveTranscription}>● Démarrer le microphone</button>}</div><small>Mode expérimental : démarrez l’écoute, puis faites jouer la vidéo près du microphone. Les phrases finales reconnues sont ajoutées avec un minutage approximatif. Autorisez le microphone et gardez une connexion active. Ce mode dépend de la prise en charge vocale de votre navigateur.</small></div><div className="video-subtitle-editor"><b>Fichiers de sous-titres SRT</b><div className="video-subtitle-file-actions"><label className="video-subtitle-import">Importer un fichier .srt<input type="file" accept=".srt,application/x-subrip,text/plain" onChange={e=>{const file=e.target.files?.[0];if(file)void importSrt(file);e.currentTarget.value=""}}/></label><button type="button" onClick={exportSrt}>Exporter le clip en .srt</button></div><small>L’import remplace les sous-titres chronométrés du clip actif. L’export concerne uniquement ce clip.</small></div><div className="video-subtitle-editor"><b>Créer un sous-titre chronométré</b><label>Phrase<textarea rows={2} value={captionDraft} onChange={e=>setCaptionDraft(e.target.value)} placeholder="Saisissez une phrase…"/></label><div className="video-subtitle-times"><label>Début (s)<input type="number" min="0" step=".1" value={captionStart} onChange={e=>setCaptionStart(Math.max(0,+e.target.value))}/></label><label>Fin (s)<input type="number" min=".2" step=".1" value={captionEnd} onChange={e=>setCaptionEnd(Math.max(.2,+e.target.value))}/></label></div><button className="button-primary" onClick={addTimedCaption}>＋ Ajouter à la timeline</button><small>Les temps sont exprimés dans le clip actif. Placez la tête de lecture sur la zone pour prévisualiser la phrase.</small></div><div className="video-subtitle-list">{timedCaptions.filter(item=>item.clipId===activeClipId).map(item=><div className="video-subtitle-item" key={item.id}><button onClick={()=>{setPlayheadTime(item.start);if(videoRef.current){videoRef.current.currentTime=item.start;videoRef.current.pause()}}}><b>{formatTime(item.start)}–{formatTime(item.end)}</b><span>{item.text}</span></button><button aria-label="Supprimer le sous-titre" onClick={()=>setTimedCaptions(prev=>prev.filter(x=>x.id!==item.id))}>×</button></div>)}</div><label>Texte fixe (optionnel)<textarea rows={2} value={caption} onChange={e=>setCaption(e.target.value)} placeholder="Titre permanent…"/></label><label>Position du texte fixe<select value={captionPosition} onChange={e=>setCaptionPosition(e.target.value as 'top'|'center'|'bottom')}><option value="top">En haut</option><option value="center">Au centre</option><option value="bottom">En bas</option></select></label><p className="video-engine-note">Les sous-titres chronométrés apparaissent dans l’aperçu et l’export du clip actif. La transcription directe du fichier vidéo n’est pas disponible : cette fonction utilise le microphone du téléphone.</p></>}
          {panel==='ai'&&<><h3>Assistant vidéo IA</h3><label>Décrivez le résultat souhaité<textarea rows={5} value={prompt} onChange={e=>setPrompt(e.target.value)} placeholder="Ex. Crée un rendu cinématique, ajoute des sous-titres et propose une musique douce…"/></label><button className="button-primary" onClick={()=>setNotice('Assistant IA : connecteur de génération non configuré. Votre prompt est conservé dans le projet.')}>✧ Préparer la demande</button><p className="video-engine-note">L'interface est prête. La génération vidéo et les transformations IA nécessitent un fournisseur de modèle compatible ; aucun service payant n'est activé.</p></>}
          {panel==='motion'&&<><h3>Animation & keyframes</h3><p className="video-engine-note">Réglez le zoom de départ et d'arrivée pour créer un mouvement progressif dans l’export.</p><label className="video-range-label">Zoom de départ <b>{zoomStart}%</b><input type="range" min="100" max="150" value={zoomStart} onChange={e=>setZoomStart(+e.target.value)}/></label><label className="video-range-label">Zoom de fin <b>{zoomEnd}%</b><input type="range" min="100" max="180" value={zoomEnd} onChange={e=>setZoomEnd(+e.target.value)}/></label><button className="button-quiet" onClick={()=>{setZoomStart(100);setZoomEnd(100)}}>Réinitialiser le mouvement</button></>}
          {panel==='transitions'&&<><h3>Transitions entre clips</h3><p className="video-engine-note">Choisissez une transition à l’entrée de chaque clip (sauf le premier). La durée est réglable. L’aperçu montre l’animation d’entrée du clip sélectionné ; le rendu final multipiste avec transitions reste à intégrer.</p>{clips.length>1?clips.slice(1).map((clip,index)=><div className="video-transition-setting" key={clip.id}><b>Entre clip {index+1} et {index+2}</b><select value={clip.transitionIn} onChange={e=>updateClipTransition(clip.id,{transitionIn:e.target.value as Transition})}><option value="cut">Coupe directe</option><option value="fade">Fondu</option><option value="fade-black">Fondu au noir</option><option value="slide">Glissement</option><option value="zoom">Zoom</option></select><label>Durée · {clip.transitionDuration.toFixed(1)} s<input type="range" min="0.2" max="2" step="0.1" value={clip.transitionDuration} onChange={e=>updateClipTransition(clip.id,{transitionDuration:+e.target.value})}/></label></div>):<p className="video-engine-note">Ajoutez au moins deux clips pour régler une transition.</p>}</>}
          {panel==='vfx'&&<><h3>VFX · Incrustation Chroma Key</h3><div className="video-transition-setting"><b>Préréglages de détourage</b><p className="video-engine-note">Choisissez une base, puis ajustez les curseurs selon votre éclairage et votre sujet.</p><div className="video-button-row"><button type="button" className="button-quiet" onClick={()=>{setChromaEnabled(true);setChromaColor("green");setChromaTolerance(85);setChromaSoftness(35);setChromaSpill(35)}}>Vert · équilibré</button><button type="button" className="button-quiet" onClick={()=>{setChromaEnabled(true);setChromaColor("green");setChromaTolerance(115);setChromaSoftness(55);setChromaSpill(55)}}>Vert · doux</button><button type="button" className="button-quiet" onClick={()=>{setChromaEnabled(true);setChromaColor("blue");setChromaTolerance(90);setChromaSoftness(40);setChromaSpill(40)}}>Bleu · studio</button><button type="button" className="button-quiet" onClick={()=>{setChromaEnabled(false);setChromaTolerance(85);setChromaSoftness(35);setChromaSpill(35)}}>Désactiver</button></div></div><div className="video-transition-setting"><b>Masque manuel polygonal</b><p className="video-engine-note">Activez le masque puis touchez l’aperçu pour placer les points autour de la zone à corriger. Fermez mentalement le contour en ajoutant au moins 3 points ; le polygone sera appliqué au rendu.</p><label className="video-snap-toggle"><input type="checkbox" checked={manualMaskEnabled} onChange={e=>setManualMaskEnabled(e.target.checked)}/> Activer le masque sur l’aperçu</label><label>Zone du masque<select value={manualMaskMode} onChange={e=>setManualMaskMode(e.target.value as 'protect'|'remove')}><option value="protect">Protéger le sujet (conserver opaque)</option><option value="remove">Supprimer cette zone</option></select></label><div className="video-engine-note">Points polygonaux : {manualMaskPoints.length} · Traits pinceau : {manualBrushStrokes.length}</div><div className="video-transition-setting"><b>Suivi par points-clés</b><p className="video-engine-note">Place le curseur à une position du clip, ajuste le masque autour du sujet puis enregistre une image clé. Répète après un mouvement : les contours de même structure seront interpolés entre les images clés.</p><button type="button" className="button-primary" onClick={()=>setMaskKeyframes(prev=>[...prev.filter(k=>Math.abs(k.time-playheadTime)>.04),{time:playheadTime,points:manualMaskPoints.map(p=>({...p})),strokes:manualBrushStrokes.map(s=>({...s,points:s.points.map(p=>({...p}))}))}].sort((a,b)=>a.time-b.time))}>＋ Enregistrer le masque à {playheadTime.toFixed(2)} s</button><div className="video-engine-note">{maskKeyframes.length} image(s) clé enregistrée(s) · interpolation pendant l’export</div>{maskKeyframes.length>0&&<div className="video-keyframe-list">{[...maskKeyframes].sort((a,b)=>a.time-b.time).map((keyframe,index)=><div className="video-keyframe-row" key={keyframe.time}><span><b>Image clé {index+1}</b><small>{keyframe.time.toFixed(2)} s · {keyframe.points.length} points · {keyframe.strokes.length} traits</small></span><button type="button" className="button-quiet" onClick={()=>{const v=videoRef.current;if(v){v.currentTime=keyframe.time;setPlayheadTime(keyframe.time)}setManualMaskPoints(keyframe.points.map(p=>({...p})));setManualBrushStrokes(keyframe.strokes.map(s=>({...s,points:s.points.map(p=>({...p}))})));setNotice('Image clé chargée pour modification.')}}>Modifier</button><button type="button" className="button-quiet" onClick={()=>setMaskKeyframes(prev=>prev.filter(k=>k.time!==keyframe.time))}>×</button></div>)}</div>}<div className="video-button-row"><button type="button" className="button-quiet" onClick={()=>setMaskKeyframes(prev=>prev.filter(k=>Math.abs(k.time-playheadTime)>.04))} disabled={!maskKeyframes.some(k=>Math.abs(k.time-playheadTime)<=.04)}>Supprimer à cette position</button><button type="button" className="button-quiet" onClick={()=>setMaskKeyframes([])} disabled={!maskKeyframes.length}>Effacer les images clés</button></div></div><div className="video-button-row"><button type="button" className="button-quiet" onClick={()=>setManualMaskPoints(points=>points.slice(0,-1))} disabled={!manualMaskPoints.length}>↶ Retirer le dernier point</button><button type="button" className="button-quiet" onClick={()=>setManualMaskPoints([])} disabled={!manualMaskPoints.length}>Effacer polygone</button></div><hr/><b>Pinceau de rotoscopie manuelle</b><p className="video-engine-note">Activez le pinceau puis dessinez au doigt sur l’aperçu. Vert = zone conservée ; rouge = zone supprimée. Les traits sont appliqués à l’export du clip actif.</p><label className="video-snap-toggle"><input type="checkbox" checked={manualBrushEnabled} onChange={e=>setManualBrushEnabled(e.target.checked)}/> Activer le pinceau sur l’aperçu</label><label>Taille du pinceau · {manualBrushSize}%<input type="range" min="1" max="14" value={manualBrushSize} onChange={e=>setManualBrushSize(+e.target.value)}/></label><div className="video-button-row"><button type="button" className="button-quiet" onClick={()=>setManualBrushStrokes(s=>s.slice(0,-1))} disabled={!manualBrushStrokes.length}>↶ Annuler le dernier trait</button><button type="button" className="button-quiet" onClick={()=>setManualBrushStrokes([])} disabled={!manualBrushStrokes.length}>Effacer les traits</button></div></div><p className="video-engine-note">Détourage couleur local : retire le vert ou le bleu avec réglages de tolérance, douceur et suppression des débordements. Le masque manuel et ses images clés corrigent les zones difficiles. Outil 2D de base, sans rotoscopie IA ni rendu 3D.</p><div className="video-vfx-live-preview"><b>Moniteur composite · aperçu avant export</b><canvas ref={vfxPreviewCanvasRef} aria-label="Aperçu du détourage et du décor de remplacement"/><small>Lecture en aperçu allégé pour préserver les performances du téléphone. Le rendu final reste calculé à l’export.</small></div><div className="video-transition-setting"><b>Décor de remplacement</b><button className="button-primary" type="button" onClick={()=>vfxBackgroundInputRef.current?.click()}>＋ Importer une image de décor</button><button className="button-quiet" type="button" onClick={()=>vfxVideoBackgroundInputRef.current?.click()}>＋ Importer une vidéo de décor</button><input ref={vfxVideoBackgroundInputRef} hidden type="file" accept="video/mp4,video/webm,video/quicktime" onChange={e=>{const selected=e.target.files?.[0];if(selected){const objectUrl=URL.createObjectURL(selected);setVfxVideoBackground(prev=>{if(prev)URL.revokeObjectURL(prev.url);return{url:objectUrl,file:selected}});setNotice('Vidéo de décor chargée : elle sera lue en boucle pendant l’export du clip actif.')}e.currentTarget.value=''}}/>{vfxVideoBackground&&<><b>Vidéo : {vfxVideoBackground.file.name}</b><button type="button" className="button-quiet" onClick={()=>{URL.revokeObjectURL(vfxVideoBackground.url);setVfxVideoBackground(null)}}>Retirer la vidéo de décor</button></>}<input ref={vfxBackgroundInputRef} hidden type="file" accept="image/png,image/jpeg,image/webp" onChange={async e=>{const selected=e.target.files?.[0];if(selected){const objectUrl=URL.createObjectURL(selected);const image=new Image();image.src=objectUrl;try{await image.decode();setVfxBackground(prev=>{if(prev)URL.revokeObjectURL(prev.url);return{url:objectUrl,image,file:selected}});setNotice('Décor de remplacement chargé. Il sera intégré à l’export du clip actif.')}catch{URL.revokeObjectURL(objectUrl);setNotice('Impossible de lire cette image de décor.')}}e.currentTarget.value=''}}/>{vfxBackground&&<><img src={vfxBackground.url} alt="Décor importé" style={{width:'100%',maxHeight:150,objectFit:'cover',borderRadius:10}}/><b>{vfxBackground.file.name}</b><button type="button" className="button-quiet" onClick={()=>{URL.revokeObjectURL(vfxBackground.url);setVfxBackground(null)}}>Retirer le décor</button></>}{!vfxBackground&&<p className="video-engine-note">Aucun décor importé. Le fond de contrôle sera gris foncé.</p>}</div><label className="video-snap-toggle"><input type="checkbox" checked={chromaEnabled} onChange={e=>setChromaEnabled(e.target.checked)}/> Activer le Chroma Key</label><label>Couleur du fond à retirer<select value={chromaColor} onChange={e=>setChromaColor(e.target.value as 'green'|'blue')}><option value="green">Vert (green screen)</option><option value="blue">Bleu (blue screen)</option></select></label><label className="video-range-label">Tolérance · {chromaTolerance}<input type="range" min="10" max="180" value={chromaTolerance} onChange={e=>setChromaTolerance(+e.target.value)}/></label><label className="video-range-label">Douceur des contours · {chromaSoftness}<input type="range" min="1" max="100" value={chromaSoftness} onChange={e=>setChromaSoftness(+e.target.value)}/></label><label className="video-range-label">Réduction du débordement vert/bleu · {chromaSpill}<input type="range" min="0" max="100" value={chromaSpill} onChange={e=>setChromaSpill(+e.target.value)}/></label><button className="button-quiet" onClick={()=>{setChromaEnabled(false);setChromaColor('green');setChromaTolerance(85);setChromaSoftness(35);setChromaSpill(35)}}>Réinitialiser le détourage</button><p className="video-engine-note">Conseil : filmez avec un fond uniformément éclairé, éloignez le sujet du fond et évitez les vêtements de la même couleur. Le résultat est intégré au rendu WebM du clip actif ; le remplacement par un décor et l’aperçu temps réel seront les prochaines améliorations.</p></>}
          {panel==='export'&&<><h3>Exporter le clip actif</h3><label className="video-range-label">Qualité de sortie<select value={exportQuality} onChange={e=>setExportQuality(e.target.value as typeof exportQuality)}><option value="720p">HD · 1280 × 720</option><option value="1080p">Full HD · 1920 × 1080</option><option value="1440p">2K / QHD · 2560 × 1440</option><option value="2160p">4K / UHD · 3840 × 2160</option></select></label><div className="video-export-summary"><span>Format</span><b>WebM</b><span>Résolution de rendu</span><b>{exportQuality==='720p'?'1280 × 720':exportQuality==='1080p'?'1920 × 1080':exportQuality==='1440p'?'2560 × 1440':'3840 × 2160'}</b><span>Couleurs & texte</span><b>Intégrés</b><span>Audio original</span><b>Selon navigateur</b></div><button className="button-primary video-export-button" disabled={!file||exporting||trimEnd-trimStart<.2} onClick={exportVideo}>{exporting?'Rendu en cours…':'↓ Exporter le clip actif'}</button><button className="button-quiet video-export-button" disabled={!clips.length||exporting||clips.some(c=>!c.duration)} onClick={exportProjectSequence}>{exporting?'Assemblage…':'⇢ Exporter tout le projet ('+clips.length+' clips)'}</button><p className="video-engine-note">L’export actuel traite le clip sélectionné, avec couleurs, textures, texte, rotation, miroir et zoom. L’export complet assemble tous les clips avec des coupes directes et applique les réglages visuels communs. Les transitions configurées et les pistes audio séparées ne sont pas encore intégrées à cet export. Format et compatibilité dépendent de Chrome.</p></>}
        </div>
        </aside>
<div className="panel video-timeline-panel">
          <div className="video-timeline-head"><div><div className="eyebrow">TIMELINE</div><h3>Séquences du projet</h3></div><button className="button-quiet" onClick={()=>inputRef.current?.click()}>＋ Clip</button></div>
          {clips.length? <div className="video-clip-list">{clips.map((clip,index)=><div className={clip.id===activeClipId?'video-clip-row active':'video-clip-row'} key={clip.id}><button className="video-clip-select" onClick={()=>activateClip(clip)}><span className="video-clip-number">{String(index+1).padStart(2,'0')}</span><span className="video-clip-name">{clip.file.name}</span><small>{clip.duration?formatTime((clip.sourceEnd??clip.duration)-(clip.sourceStart??0)):'Lecture…'}</small></button><div className="video-clip-actions"><button disabled={index===0} onClick={()=>moveClip(index,-1)} aria-label="Déplacer vers le haut">↑</button><button disabled={index===clips.length-1} onClick={()=>moveClip(index,1)} aria-label="Déplacer vers le bas">↓</button><button onClick={()=>removeClip(clip.id)} aria-label="Supprimer">×</button></div>{index>0&&<div className="video-clip-transition"><label>Transition vers ce clip<select value={clip.transitionIn} onChange={e=>updateClipTransition(clip.id,{transitionIn:e.target.value as Transition})}><option value="cut">Aucune · coupe</option><option value="fade">Fondu</option><option value="fade-black">Fondu noir</option><option value="slide">Glissement</option><option value="zoom">Zoom</option></select></label><label>Durée <b>{clip.transitionDuration.toFixed(1)} s</b><input type="range" min="0.2" max="2" step="0.1" value={clip.transitionDuration} onChange={e=>updateClipTransition(clip.id,{transitionDuration:+e.target.value})}/></label></div>}</div>)}</div>:<p className="video-engine-note">Ajoutez des clips pour construire votre séquence.</p>}
          {audioTracks.length>0&&<div className="video-audio-timeline"><div className="video-timeline-head"><span>Pistes audio · position sur la séquence</span><b>{audioTracks.length} piste(s)</b></div><label className="video-timeline-zoom">Zoom des pistes audio · {timelineZoom.toFixed(1)}×<input aria-label="Zoom de la timeline" type="range" min="1" max="4" step=".25" value={timelineZoom} onChange={e=>setTimelineZoom(+e.target.value)}/></label><label className="video-snap-toggle"><input type="checkbox" checked={snapEnabled} onChange={e=>setSnapEnabled(e.target.checked)}/> Alignement magnétique · {snapEnabled?"activé":"désactivé"} <small>Accroche à 0,25 s des repères</small></label>{(()=>{const videoTotal=clips.reduce((sum,clip)=>sum+Math.max(.1,(clip.sourceEnd??clip.duration)-(clip.sourceStart??0)),0);const total=Math.max(1,videoTotal,...audioTracks.map(t=>t.offset+(t.duration||0)));return <><div className="video-time-ruler"><span>00:00</span><span>{formatTime(total/2)}</span><span>{formatTime(total)}</span></div>{audioTracks.map((track,index)=><div className="video-audio-timeline-row" key={track.id}><div className="video-audio-timeline-label"><b>♫ {index+1}. {track.file.name}</b><small>{formatTime(track.offset)} → {track.duration?formatTime(track.offset+track.duration):'durée en cours de lecture'}</small></div><div className="video-audio-timeline-lane" style={{width:(timelineZoom*100)+'%'}}><span role="slider" aria-label={"Déplacer "+track.file.name} tabIndex={0} style={{left:(track.offset/total*100)+'%',width:Math.max(2,(track.duration||Math.max(5,total*.12))/total*100)+'%'}} onPointerDown={e=>{e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);e.currentTarget.dataset.startX=String(e.clientX);e.currentTarget.dataset.startOffset=String(track.offset)}} onPointerMove={e=>{if(!e.currentTarget.hasPointerCapture(e.pointerId))return;const lane=e.currentTarget.parentElement;if(!lane)return;const rect=lane.getBoundingClientRect();const dx=e.clientX-Number(e.currentTarget.dataset.startX||e.clientX);const initial=Number(e.currentTarget.dataset.startOffset||0);updateAudioTrack(track.id,{offset:Math.max(0,Math.min(Math.max(30,total),snapTimelineTime(initial+dx/Math.max(1,rect.width)*total,track.id)))})}} onPointerUp={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId)}} onPointerCancel={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId)}}>{(audioWaveforms[track.id]||[]).map((peak,i)=><i key={i} style={{left:(i/140*100)+'%',height:(peak*85+8)+'%'}}/> )}</span></div><label className="video-audio-position">Déplacer sur la timeline · {formatTime(track.offset)}<input aria-label={'Position de la piste audio '+(index+1)} type="range" min="0" max={Math.max(30,total)} step=".1" value={Math.min(track.offset,Math.max(30,total))} onChange={e=>updateAudioTrack(track.id,{offset:snapTimelineTime(+e.target.value,track.id)})}/></label></div>)}</>})()}</div>}{clips.length>0&&<div className="video-visual-timeline"><div className="video-timeline-head"><span>Timeline visuelle · toucher un bloc pour le sélectionner</span><b>{clips.length} piste(s) vidéo</b></div><div className="video-marker-panel"><div className="video-marker-toolbar"><b>Repères de montage · {timelineMarkers.filter(m=>m.clipId===activeClipId).length}</b><button type="button" onClick={addTimelineMarker}>＋ Ajouter un repère ici</button></div>{timelineMarkers.filter(m=>m.clipId===activeClipId).sort((a,b)=>a.time-b.time).length>0?<div className="video-marker-list">{timelineMarkers.filter(m=>m.clipId===activeClipId).sort((a,b)=>a.time-b.time).map(marker=><div className="video-marker-chip" key={marker.id}><button type="button" onClick={()=>jumpToMarker(marker)}>◆ {marker.label} · {formatTime(marker.time)}</button><button type="button" aria-label="Supprimer le repère" onClick={()=>setTimelineMarkers(prev=>prev.filter(m=>m.id!==marker.id))}>×</button></div>)}</div>:<small className="video-engine-note">Ajoutez des repères pour retrouver rapidement les moments importants et préparer vos coupes.</small>}</div><div className="video-visual-track">{clips.map((clip,index)=>{const range=Math.max(.1,(clip.sourceEnd??clip.duration)-(clip.sourceStart??0));return <button type="button" key={clip.id} data-clip-id={clip.id} className={clip.id===activeClipId?'video-visual-clip active':'video-visual-clip'} style={{flexGrow:Math.max(1,range),flexBasis:'72px'}} onClick={()=>activateClip(clip)} onPointerDown={e=>{if(e.pointerType==='mouse')return;e.currentTarget.setPointerCapture(e.pointerId);e.currentTarget.dataset.dragging='true'}} onPointerUp={e=>{if(e.currentTarget.dataset.dragging!=='true')return;e.currentTarget.dataset.dragging='false';if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);const target=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>('[data-clip-id]');if(target?.dataset.clipId)reorderClips(clip.id,target.dataset.clipId)}} draggable onDragStart={e=>{e.dataTransfer.setData('text/plain',clip.id);e.dataTransfer.effectAllowed='move'}} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();reorderClips(e.dataTransfer.getData('text/plain'),clip.id)}}><span>{String(index+1).padStart(2,'0')} · {clip.file.name}</span><small>{clip.duration?formatTime(range):'…'}</small></button>})}</div>{(()=>{const selected=clips.find(c=>c.id===activeClipId);const start=selected?.sourceStart??0;const end=selected?.sourceEnd??selected?.duration??duration;return selected&&end>start?<div className="video-playhead-control"><label>Position de lecture · {formatTime(playheadTime)} / {formatTime(end)}<input aria-label="Déplacer la tête de lecture" type="range" min={start} max={end} step=".05" value={Math.max(start,Math.min(end,playheadTime))} onChange={e=>{const t=+e.target.value;setPlayheadTime(t);if(videoRef.current){videoRef.current.currentTime=t;videoRef.current.pause()}}}/></label><button type="button" onClick={()=>{const t=videoRef.current?.currentTime??playheadTime;setPlayheadTime(t);setNotice('Tête de lecture positionnée à '+formatTime(t)+'.')}}>Marquer cette position</button></div>:null})()}</div>}
          {file&&duration>0&&<div className="video-trim-controls"><div className="video-timeline-head"><span>Poignées de découpage du clip</span><b>{formatTime(trimEnd-trimStart)}</b></div><p className="video-engine-note">Ajustez le début et la fin, puis appliquez les poignées pour enregistrer cette plage dans la timeline.</p><label className="video-range-label">Début · {formatTime(trimStart)}<input type="range" min="0" max={Math.max(0,duration-.1)} step=".1" value={trimStart} onChange={e=>{const v=Math.min(+e.target.value,trimEnd-.1);setTrimStart(Math.max(0,v));if(videoRef.current)videoRef.current.currentTime=Math.max(0,v)}}/></label><label className="video-range-label">Fin · {formatTime(trimEnd)}<input type="range" min={Math.min(duration,trimStart+.1)} max={duration} step=".1" value={trimEnd} onChange={e=>{const v=Math.max(+e.target.value,trimStart+.1);setTrimEnd(Math.min(duration,v));if(videoRef.current)videoRef.current.currentTime=Math.min(duration,v)}}/></label><button type="button" className="button-primary" onClick={applyClipTrim}>Appliquer à la timeline</button></div>}
        </div>
              </main>

    </div>
    <div className="video-engine-footer"><b>Architecture gratuite et progressive</b><span>Interface React · Aperçu Canvas/CSS · Export navigateur · FFmpeg à intégrer pour le montage multipiste complet</span></div>
  </section>
}
