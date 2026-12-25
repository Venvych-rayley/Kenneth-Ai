const API_BASE = (import.meta.env.VITE_KENNETH_AI_API_URL || 'http://127.0.0.1:7861').replace(/\/$/, '')
async function postFile(path: string, field: string, file: File, language = '') {
  const body = new FormData()
  body.append(field, file)
  if (language) body.append('language', language)
  const response = await fetch(API_BASE + path, { method: 'POST', body })
  if (!response.ok) throw new Error(await response.text())
  return response
}
export async function analyzeKennethImage(file: File, language = 'eng+fra') {
  return (await postFile('/api/images/analyze', 'image', file, language)).json() as Promise<{text:string;caption:string;ocr_status:string;caption_status:string}>
}
export async function transcribeKennethAudio(file: File, language = '') {
  return (await postFile('/api/audio/transcribe', 'audio', file, language)).json() as Promise<{text:string;language:string;language_probability:number;segments:{start:number;end:number;text:string}[]}>
}
export async function analyzeKennethVideo(file: File, language = '') {
  return (await postFile('/api/videos/analyze', 'video', file, language)).json() as Promise<{duration_seconds:number;transcription:{text:string;language?:string};frames:{time:number;caption:string;text:string}[]}>
}
export async function synthesizeKennethSpeech(text: string, rate = 170) {
  const body = new FormData()
  body.append('text', text)
  body.append('rate', String(rate))
  const response = await fetch(API_BASE + '/api/audio/speech', { method: 'POST', body })
  if (!response.ok) throw new Error(await response.text())
  return URL.createObjectURL(await response.blob())
}
export async function generateKennethVideo(prompt: string, seconds = 6) {
  const response = await fetch(API_BASE + '/api/videos/generate', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, seconds })
  })
  if (!response.ok) throw new Error(await response.text())
  return URL.createObjectURL(await response.blob())
}
