/** Typed client for the self-hosted KENNETH AI media engine.
 * Set VITE_KENNETH_AI_API_URL in the frontend environment.
 * This client never embeds model-provider credentials.
 */
const API_BASE = (import.meta.env.VITE_KENNETH_AI_API_URL || 'http://127.0.0.1:7861').replace(/\/$/, '')

export type ChatMessage = { role: 'user' | 'assistant'; content: string }

export async function askKennethAI(message: string, history: ChatMessage[] = []) {
  const response = await fetch(`${API_BASE}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, history }),
  })
  if (!response.ok) throw new Error(await response.text())
  return (await response.json()) as { answer: string }
}

export async function generateKennethImage(input: {
  prompt: string
  style?: string
  negative_prompt?: string
  seed?: number
  steps?: number
}) {
  const response = await fetch(`${API_BASE}/api/images/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
  if (!response.ok) throw new Error(await response.text())
  return URL.createObjectURL(await response.blob())
}

export async function animateKennethImage(file: File, seconds = 4) {
  const body = new FormData()
  body.append('image', file)
  body.append('seconds', String(seconds))
  const response = await fetch(`${API_BASE}/api/videos/animate`, {
    method: 'POST',
    body,
  })
  if (!response.ok) throw new Error(await response.text())
  return URL.createObjectURL(await response.blob())
}
