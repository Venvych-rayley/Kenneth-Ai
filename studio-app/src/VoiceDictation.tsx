import { useEffect, useRef, useState } from 'react'

type Transcriber = (audio: Float32Array, options?: Record<string, unknown>) => Promise<{ text?: string }>
type Segment = { start: number; end: number }
type VoicePart = { text: string; speaker: number; start: number; end: number; confidence: number }
const MODEL_ID = 'onnx-community/whisper-tiny'
const MIN_SEGMENT_SECONDS = 0.25
const SILENCE_SECONDS = 0.7
const VAD_THRESHOLD = 0.035
const MAX_RECORDING_SECONDS = 30 * 60
const SEGMENT_PADDING_SECONDS = 0.18

// Lightweight acoustic fingerprint. It is an experimental grouping hint, not biometric speaker recognition.
function voiceFeatures(samples: Float32Array, rate: number) {
  const stride = Math.max(1, Math.floor(samples.length / 5000))
  let energy = 0
  let crossings = 0
  let previous = samples[0] || 0
  for (let i = 0; i < samples.length; i += stride) {
    const value = samples[i]
    energy += value * value
    if ((value >= 0 && previous < 0) || (value < 0 && previous >= 0)) crossings += 1
    previous = value
  }
  const rms = Math.sqrt(energy / Math.max(1, Math.ceil(samples.length / stride)))
  const zcr = crossings / Math.max(1, Math.ceil(samples.length / stride))
  // Autocorrelation estimates the dominant periodicity in a speech-friendly range.
  const minLag = Math.max(1, Math.floor(rate / 280))
  const maxLag = Math.min(Math.floor(rate / 70), Math.floor(samples.length / 3))
  let bestLag = 0
  let best = -Infinity
  const window = Math.min(samples.length, rate * 0.35)
  for (let lag = minLag; lag <= Math.min(maxLag, rate / 70); lag += 2) {
    let corr = 0
    let normA = 0
    let normB = 0
    for (let i = 0; i < window - lag; i += 4) {
      const a = samples[i]
      const b = samples[i + lag]
      corr += a * b
      normA += a * a
      normB += b * b
    }
    const score = corr / Math.sqrt((normA * normB) || 1)
    if (score > best) { best = score; bestLag = lag }
  }
  const pitch = bestLag ? rate / bestLag : 0
  return [Math.log(Math.max(rms, 0.00001)), zcr, pitch ? Math.log(pitch) : 0]
}

function distance(a: number[], b: number[]) {
  const scales = [0.8, 0.035, 0.35]
  return Math.sqrt(a.reduce((sum, value, index) => sum + ((value - b[index]) / scales[index]) ** 2, 0))
}

function clusterVoices(features: number[][]) {
  const prototypes: number[][] = []
  return features.map(feature => {
    if (!feature[2]) return 1
    let closest = -1
    let best = Infinity
    prototypes.forEach((prototype, index) => {
      const score = distance(feature, prototype)
      if (score < best) { best = score; closest = index }
    })
    if (closest < 0 || best > 2.1) {
      prototypes.push(feature)
      return prototypes.length
    }
    prototypes[closest] = prototypes[closest].map((v, i) => v * 0.7 + feature[i] * 0.3)
    return closest + 1
  })
}

export default function VoiceDictation({ onTranscript }: { onTranscript: (text: string) => void }) {
  const [recording, setRecording] = useState(false)
  const [paused, setPaused] = useState(false)
  const [working, setWorking] = useState(false)
  const [status, setStatus] = useState('Appuie sur le microphone pour parler.')
  const [level, setLevel] = useState(0)
  const [segments, setSegments] = useState(0)
  const [elapsed, setElapsed] = useState(0)
  const [parts, setParts] = useState<VoicePart[]>([])
  const streamRef = useRef<MediaStream | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const contextRef = useRef<AudioContext | null>(null)
  const frameRef = useRef<number>(0)
  const startRef = useRef(0)
  const pausedAtRef = useRef<number | null>(null)
  const pausedTotalRef = useRef(0)
  const speechStartRef = useRef<number | null>(null)
  const lastVoiceRef = useRef(0)
  const segmentsRef = useRef<Segment[]>([])
  const chunksRef = useRef<BlobPart[]>([])
  const transcriberRef = useRef<Transcriber | null>(null)
  const cancelRef = useRef(false)

  function release() {
    cancelAnimationFrame(frameRef.current)
    streamRef.current?.getTracks().forEach(track => track.stop())
    streamRef.current = null
    if (contextRef.current) { void contextRef.current.close(); contextRef.current = null }
  }

  async function loadModel() {
    if (transcriberRef.current) return transcriberRef.current
    setStatus('Chargement initial de Whisper Tiny…')
    const { pipeline } = await import('@huggingface/transformers')
    const options = { dtype: 'q8' as const }
    let model: Transcriber
    if ('gpu' in navigator) {
      try { model = await pipeline('automatic-speech-recognition', MODEL_ID, { ...options, device: 'webgpu' }) as unknown as Transcriber }
      catch { model = await pipeline('automatic-speech-recognition', MODEL_ID, options) as unknown as Transcriber }
    } else model = await pipeline('automatic-speech-recognition', MODEL_ID, options) as unknown as Transcriber
    transcriberRef.current = model
    return model
  }

  async function transcribe(blob: Blob, detected: Segment[]) {
    setWorking(true)
    setParts([])
    try {
      const decoder = new AudioContext()
      try {
        setStatus('Décodage audio et analyse des voix…')
        const decoded = await decoder.decodeAudioData(await blob.arrayBuffer())
        const rate = 16000
        const offline = new OfflineAudioContext(1, Math.max(1, Math.ceil(decoded.duration * rate)), rate)
        const source = offline.createBufferSource()
        source.buffer = decoded
        source.connect(offline.destination)
        const audio = (await offline.startRendering()).getChannelData(0)
        const ranges = detected.filter(s => s.end - s.start >= MIN_SEGMENT_SECONDS)
        const spans = ranges.length ? ranges : [{ start: 0, end: decoded.duration }]
        const slices = spans.map(span => audio.slice(Math.max(0, Math.floor(span.start * rate)), Math.min(audio.length, Math.ceil(span.end * rate))))
        const labels = clusterVoices(slices.map(slice => voiceFeatures(slice, rate)))
        const model = await loadModel()
        const output: VoicePart[] = []
        for (let i = 0; i < slices.length; i += 1) {
          if (!slices[i].length) continue
          setStatus('Transcription du segment ' + (i + 1) + ' / ' + slices.length + '…')
          const result = await model(slices[i], { chunk_length_s: 20, stride_length_s: 3 })
          if (result.text?.trim()) output.push({ text: result.text.trim(), speaker: labels[i], start: spans[i].start, end: spans[i].end, confidence: 0 })
        }
        setParts(output)
        if (!output.length) { setStatus('Aucune parole claire détectée. Réessaie dans un endroit plus calme.'); return }
        onTranscript(output.map(part => '[Voix ' + part.speaker + '] ' + part.text).join(' '))
        setStatus('Transcription ajoutée au chat. Vérifie les étiquettes de voix avant envoi.')
      } finally { await decoder.close() }
    } catch (error) {
      setStatus('Échec de transcription : ' + (error instanceof Error ? error.message : 'erreur inconnue'))
    } finally { setWorking(false) }
  }

  function changeSpeaker(index: number, speaker: number) {
    setParts(current => {
      const next = current.map((part, i) => i === index ? { ...part, speaker } : part)
      onTranscript(next.map(part => '[Voix ' + part.speaker + '] ' + part.text).join(' '))
      return next
    })
  }

  async function start() {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setStatus('Microphone non pris en charge. Essaie avec Chrome récent.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
      streamRef.current = stream
      const context = new AudioContext()
      contextRef.current = context
      const source = context.createMediaStreamSource(stream)
      const analyser = context.createAnalyser()
      analyser.fftSize = 1024
      source.connect(analyser)
      const mimeType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find(type => MediaRecorder.isTypeSupported(type))
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      recorderRef.current = recorder
      chunksRef.current = []
      cancelRef.current = false
      setPaused(false)
      segmentsRef.current = []
      speechStartRef.current = null
      lastVoiceRef.current = 0
      startRef.current = Date.now()
      pausedAtRef.current = null
      pausedTotalRef.current = 0
      setSegments(0)
      setElapsed(0)
      setParts([])
      recorder.ondataavailable = event => { if (event.data.size) chunksRef.current.push(event.data) }
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' })
        const finalSegments = [...segmentsRef.current]
        const activeElapsed = Math.max(0, (Date.now() - startRef.current - pausedTotalRef.current - (pausedAtRef.current === null ? 0 : Date.now() - pausedAtRef.current)) / 1000)
        if (cancelRef.current) { chunksRef.current = []; setStatus('Dictée annulée.'); return }
        if (speechStartRef.current !== null) {
          finalSegments.push({ start: Math.max(0, speechStartRef.current - SEGMENT_PADDING_SECONDS), end: Math.max(speechStartRef.current + MIN_SEGMENT_SECONDS, activeElapsed) + SEGMENT_PADDING_SECONDS })
          speechStartRef.current = null
        }
        release()
        void transcribe(blob, finalSegments)
      }
      recorder.start(250)
      setRecording(true)
      setStatus('Écoute en cours : les pauses séparent les segments.')
      const samples = new Uint8Array(analyser.fftSize)
      const detect = () => {
        analyser.getByteTimeDomainData(samples)
        let sum = 0
        for (let i = 0; i < samples.length; i += 1) { const value = (samples[i] - 128) / 128; sum += value * value }
        const rms = Math.sqrt(sum / samples.length)
        setLevel(Math.min(100, Math.round(rms * 300)))
        const now = (Date.now() - startRef.current - pausedTotalRef.current - (pausedAtRef.current === null ? 0 : Date.now() - pausedAtRef.current)) / 1000
        if (recorder.state === 'paused') { frameRef.current = requestAnimationFrame(detect); return }
        if (rms > VAD_THRESHOLD) {
          if (speechStartRef.current === null) speechStartRef.current = now
          lastVoiceRef.current = now
        } else if (speechStartRef.current !== null && now - lastVoiceRef.current >= SILENCE_SECONDS) {
          const segment = { start: Math.max(0, speechStartRef.current - SEGMENT_PADDING_SECONDS), end: lastVoiceRef.current + SEGMENT_PADDING_SECONDS }
          if (segment.end - segment.start >= MIN_SEGMENT_SECONDS) {
            segmentsRef.current.push(segment)
            setSegments(segmentsRef.current.length)
          }
          speechStartRef.current = null
        }
        setElapsed(now)
        if (now >= MAX_RECORDING_SECONDS) { setStatus('Durée maximale de 30 minutes atteinte.'); stop(); return }
        if (recorder.state !== 'inactive') frameRef.current = requestAnimationFrame(detect)
      }
      detect()
    } catch (error) {
      release()
      setRecording(false)
      setStatus('Accès au microphone impossible : ' + (error instanceof Error ? error.message : 'vérifie les autorisations'))
    }
  }

  function pauseOrResume() {
    const recorder = recorderRef.current
    if (!recorder || recorder.state === 'inactive') return
    if (recorder.state === 'recording') {
      recorder.pause()
      pausedAtRef.current = Date.now()
      const pauseAt = (Date.now() - startRef.current - pausedTotalRef.current) / 1000
      if (speechStartRef.current !== null) {
        const segment = { start: Math.max(0, speechStartRef.current - SEGMENT_PADDING_SECONDS), end: pauseAt + SEGMENT_PADDING_SECONDS }
        if (segment.end - segment.start >= MIN_SEGMENT_SECONDS) { segmentsRef.current.push(segment); setSegments(segmentsRef.current.length) }
        speechStartRef.current = null
      }
      setPaused(true)
      setStatus('Dictée en pause. Tu peux reprendre ou terminer.')
    } else if (recorder.state === 'paused') {
      recorder.resume()
      if (pausedAtRef.current !== null) pausedTotalRef.current += Date.now() - pausedAtRef.current
      pausedAtRef.current = null
      setPaused(false)
      setStatus('Écoute reprise.')
      
    }
  }

  function stop() {
    const recorder = recorderRef.current
    if (recorder && recorder.state !== 'inactive') {
      setRecording(false)
      setPaused(false)
      setLevel(0)
      setStatus('Enregistrement terminé. Préparation de la transcription…')
      recorder.stop()
    }
  }

  useEffect(() => () => {
    cancelRef.current = true
    cancelAnimationFrame(frameRef.current)
    if (recorderRef.current && recorderRef.current.state !== 'inactive') recorderRef.current.stop()
    release()
  }, [])

  return <div className="voice-dictation">
    <div className="voice-controls">
      <button className={recording ? 'voice-mic-button recording' : 'voice-mic-button'} type="button" onClick={() => recording ? stop() : void start()} disabled={working}>
        <span aria-hidden="true">{recording ? '■' : '🎙'}</span>{recording ? 'Terminer' : 'Parler'}
      </button>
      {recording && <>
        <button className="voice-secondary-button" type="button" onClick={pauseOrResume}>{paused ? 'Reprendre' : 'Pause'}</button>
        <button className="voice-secondary-button voice-cancel-button" type="button" onClick={() => { cancelRef.current = true; stop() }}>Annuler</button>
      </>}
    </div>
    <div className="voice-dictation-info">
      <div className="voice-dictation-status" role="status">{working && <span className="voice-spinner" />}{status}</div>
      <div className="voice-dictation-metrics"><span>{elapsed.toFixed(1)} s</span><span>{segments} segment(s)</span><span>Niveau {level}%</span></div>
      <div className="voice-level"><span style={{ width: level + '%' }} /></div>
    </div>
    {parts.length > 0 && <div className="voice-speaker-review">
      <strong>Segments reconnus — vérifie les voix</strong>
      {parts.map((part, index) => <div className="voice-speaker-part" key={index}>
        <label>Voix
          <select value={part.speaker} onChange={event => changeSpeaker(index, Number(event.target.value))}>
            {Array.from({ length: Math.max(3, ...parts.map(item => item.speaker)) }, (_, i) => i + 1).map(number => <option key={number} value={number}>Voix {number}</option>)}
          </select>
        </label>
        <span>{part.text}</span>
        <small>{part.start.toFixed(1)}s – {part.end.toFixed(1)}s</small>
      </div>)}
      <p>Les voix sont proposées automatiquement à partir d’indices acoustiques simples. Corrige les étiquettes si nécessaire.</p>
    </div>}
  </div>
}
