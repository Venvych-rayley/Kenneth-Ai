import { useEffect, useRef, useState } from 'react'

type Transcriber = (audio: Float32Array, options?: Record<string, unknown>) => Promise<{ text?: string }>
type Segment = { start: number; end: number }
const MODEL_ID = 'onnx-community/whisper-tiny'
const MIN_SEGMENT_SECONDS = 0.25
const SILENCE_SECONDS = 0.7
const VAD_THRESHOLD = 0.035

export default function VoiceDictation({ onTranscript }: { onTranscript: (text: string) => void }) {
  const [recording, setRecording] = useState(false)
  const [working, setWorking] = useState(false)
  const [status, setStatus] = useState('Appuie sur le microphone pour parler.')
  const [level, setLevel] = useState(0)
  const [segments, setSegments] = useState(0)
  const [elapsed, setElapsed] = useState(0)
  const streamRef = useRef<MediaStream | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const contextRef = useRef<AudioContext | null>(null)
  const frameRef = useRef<number>(0)
  const startRef = useRef(0)
  const speechStartRef = useRef<number | null>(null)
  const lastVoiceRef = useRef(0)
  const segmentsRef = useRef<Segment[]>([])
  const chunksRef = useRef<BlobPart[]>([])
  const transcriberRef = useRef<Transcriber | null>(null)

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
    try {
      const decoder = new AudioContext()
      try {
        setStatus('Décodage et conversion audio en mono 16 kHz…')
        const decoded = await decoder.decodeAudioData(await blob.arrayBuffer())
        const rate = 16000
        const offline = new OfflineAudioContext(1, Math.max(1, Math.ceil(decoded.duration * rate)), rate)
        const source = offline.createBufferSource()
        source.buffer = decoded
        source.connect(offline.destination)
        const audio = (await offline.startRendering()).getChannelData(0)
        const model = await loadModel()
        const ranges = detected.filter(s => s.end - s.start >= MIN_SEGMENT_SECONDS)
        const parts = ranges.length ? ranges : [{ start: 0, end: decoded.duration }]
        const textParts: string[] = []
        for (let i = 0; i < parts.length; i += 1) {
          const from = Math.max(0, Math.floor(parts[i].start * rate))
          const to = Math.min(audio.length, Math.ceil(parts[i].end * rate))
          if (to <= from) continue
          setStatus('Transcription du segment ' + (i + 1) + ' / ' + parts.length + '…')
          const result = await model(audio.slice(from, to), { chunk_length_s: 20, stride_length_s: 3 })
          if (result.text?.trim()) textParts.push(result.text.trim())
        }
        const result = textParts.join(' ').replace(/\s+/g, ' ').trim()
        if (!result) { setStatus('Aucune parole claire détectée. Réessaie dans un endroit plus calme.'); return }
        onTranscript(result)
        setStatus('Texte ajouté au champ du chat. Relis-le avant de l’envoyer.')
      } finally { await decoder.close() }
    } catch (error) {
      setStatus('Échec de transcription : ' + (error instanceof Error ? error.message : 'erreur inconnue'))
    } finally { setWorking(false) }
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
      const recorder = new MediaRecorder(stream)
      recorderRef.current = recorder
      chunksRef.current = []
      segmentsRef.current = []
      speechStartRef.current = null
      lastVoiceRef.current = 0
      startRef.current = Date.now()
      setSegments(0)
      setElapsed(0)
      recorder.ondataavailable = event => { if (event.data.size) chunksRef.current.push(event.data) }
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' })
        const finalSegments = [...segmentsRef.current]
        if (speechStartRef.current !== null) {
          finalSegments.push({ start: speechStartRef.current, end: Math.max(speechStartRef.current + MIN_SEGMENT_SECONDS, (Date.now() - startRef.current) / 1000) })
          speechStartRef.current = null
        }
        release()
        void transcribe(blob, finalSegments)
      }
      recorder.start(250)
      setRecording(true)
      setStatus('Écoute en cours : les pauses séparent automatiquement les segments.')
      const samples = new Uint8Array(analyser.fftSize)
      const detect = () => {
        analyser.getByteTimeDomainData(samples)
        let sum = 0
        for (let i = 0; i < samples.length; i += 1) { const value = (samples[i] - 128) / 128; sum += value * value }
        const rms = Math.sqrt(sum / samples.length)
        setLevel(Math.min(100, Math.round(rms * 300)))
        const now = (Date.now() - startRef.current) / 1000
        if (rms > VAD_THRESHOLD) {
          if (speechStartRef.current === null) speechStartRef.current = now
          lastVoiceRef.current = now
        } else if (speechStartRef.current !== null && now - lastVoiceRef.current >= SILENCE_SECONDS) {
          const segment = { start: speechStartRef.current, end: lastVoiceRef.current }
          if (segment.end - segment.start >= MIN_SEGMENT_SECONDS) {
            segmentsRef.current.push(segment)
            setSegments(segmentsRef.current.length)
          }
          speechStartRef.current = null
        }
        setElapsed(now)
        if (recorder.state === 'recording') frameRef.current = requestAnimationFrame(detect)
      }
      detect()
    } catch (error) {
      release()
      setRecording(false)
      setStatus('Accès au microphone impossible : ' + (error instanceof Error ? error.message : 'vérifie les autorisations'))
    }
  }

  function stop() {
    const recorder = recorderRef.current
    if (recorder && recorder.state !== 'inactive') {
      setRecording(false)
      setLevel(0)
      setStatus('Enregistrement terminé. Préparation de la transcription…')
      recorder.stop()
    }
  }

  useEffect(() => () => {
    cancelAnimationFrame(frameRef.current)
    if (recorderRef.current && recorderRef.current.state !== 'inactive') recorderRef.current.stop()
    release()
  }, [])

  return <div className="voice-dictation">
    <button className={recording ? 'voice-mic-button recording' : 'voice-mic-button'} type="button" onClick={() => recording ? stop() : void start()} disabled={working}>
      <span aria-hidden="true">{recording ? '■' : '🎙'}</span>{recording ? 'Arrêter la dictée' : 'Parler'}
    </button>
    <div className="voice-dictation-info">
      <div className="voice-dictation-status" role="status">{working && <span className="voice-spinner" />}{status}</div>
      <div className="voice-dictation-metrics"><span>{elapsed.toFixed(1)} s</span><span>{segments} segment(s)</span><span>Niveau {level}%</span></div>
      <div className="voice-level"><span style={{ width: level + '%' }} /></div>
    </div>
  </div>
}
