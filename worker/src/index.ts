type Env = {
  COMFYUI_BASE_URL: string
  COMFYUI_API_KEY?: string
  COMFYUI_WORKFLOW_JSON: string
  COMFYUI_POSITIVE_NODE_ID?: string
  COMFYUI_NEGATIVE_NODE_ID?: string
  COMFYUI_LATENT_NODE_ID?: string
  COMFYUI_SAMPLER_NODE_ID?: string
  STUDIO_ALLOWED_ORIGIN?: string
  STUDIO_API_TOKEN?: string
  CF_ACCESS_TEAM_DOMAIN?: string
  CF_ACCESS_AUD?: string
}

type Json = Record<string, unknown>
type ComfyImage = { filename: string; subfolder?: string; type?: string }
type JobResult = {
  id: string
  status: 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled'
  progress?: number
  message?: string
  createdAt: string
  updatedAt: string
  outputs: Array<{ id: string; url: string; mimeType: string; width: number; height: number }>
}

const API_PREFIX = '/api/studio/v1'
const JSON_HEADERS = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }

function json(data: unknown, status = 200, headers: HeadersInit = {}) {
  return new Response(JSON.stringify(data), { status, headers: { ...JSON_HEADERS, ...headers } })
}

function getCorsHeaders(request: Request, env: Env): HeadersInit {
  const origin = request.headers.get('Origin')
  const allowed = (env.STUDIO_ALLOWED_ORIGIN ?? '').split(',').map(value => value.trim()).filter(Boolean)
  if (!origin || !allowed.includes(origin)) return { 'Vary': 'Origin' }
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type, Cf-Access-Jwt-Assertion',
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  }
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let result = 0
  for (let i = 0; i < a.length; i++) result |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return result === 0
}

function base64UrlToBytes(value: string): ArrayBuffer {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/')
  const binary = atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '='))
  return Uint8Array.from(binary, char => char.charCodeAt(0)).buffer as ArrayBuffer
}

async function validateAccessJwt(token: string, env: Env): Promise<boolean> {
  if (!env.CF_ACCESS_TEAM_DOMAIN || !env.CF_ACCESS_AUD) return false
  try {
    const teamDomain = env.CF_ACCESS_TEAM_DOMAIN.replace('https://', '').replace('http://', '')
    const issuer = 'https://' + (teamDomain.endsWith('/') ? teamDomain.slice(0, -1) : teamDomain)
    const [headerPart, payloadPart, signaturePart] = token.split('.')
    if (!headerPart || !payloadPart || !signaturePart) return false
    const header = JSON.parse(new TextDecoder().decode(base64UrlToBytes(headerPart))) as { alg?: string; kid?: string }
    const payload = JSON.parse(new TextDecoder().decode(base64UrlToBytes(payloadPart))) as { iss?: string; aud?: string | string[]; exp?: number }
    if (header.alg !== 'RS256' || payload.iss !== issuer || !payload.exp || payload.exp <= Date.now() / 1000) return false
    const audiences = Array.isArray(payload.aud) ? payload.aud : [payload.aud]
    if (!audiences.includes(env.CF_ACCESS_AUD)) return false
    const keysResponse = await fetch(issuer + '/cdn-cgi/access/certs')
    if (!keysResponse.ok) return false
    const keys = (await keysResponse.json()) as { keys?: Json[] }
    const jwk = keys.keys?.find(key => key.kid === header.kid)
    if (!jwk) return false
    const publicKey = await crypto.subtle.importKey('jwk', jwk as JsonWebKey, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify'])
    const signed = new TextEncoder().encode(headerPart + '.' + payloadPart).buffer as ArrayBuffer
    return crypto.subtle.verify('RSASSA-PKCS1-v1_5', publicKey, base64UrlToBytes(signaturePart), signed)
  } catch {
    return false
  }
}

async function isAuthorized(request: Request, env: Env): Promise<boolean> {
  if (env.STUDIO_API_TOKEN) {
    const authorization = request.headers.get('Authorization') ?? ''
    const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : ''
    return safeEqual(token, env.STUDIO_API_TOKEN)
  }
  const assertion = request.headers.get('Cf-Access-Jwt-Assertion')
  return assertion ? validateAccessJwt(assertion, env) : false
}

function comfyHeaders(env: Env): HeadersInit {
  return {
    Accept: 'application/json',
    ...(env.COMFYUI_API_KEY ? { Authorization: 'Bearer ' + env.COMFYUI_API_KEY } : {}),
  }
}

function comfyUrl(env: Env, path: string): string {
  const base = env.COMFYUI_BASE_URL
  return (base.endsWith('/') ? base.slice(0, -1) : base) + path
}

function validateDimensions(width: unknown, height: unknown): width is number {
  return Number.isInteger(width) && Number.isInteger(height) &&
    Number(width) >= 512 && Number(width) <= 1024 &&
    Number(height) >= 512 && Number(height) <= 1024 &&
    Number(width) % 64 === 0 && Number(height) % 64 === 0
}

function workflowForRequest(body: Json, env: Env): Json {
  const workflow = JSON.parse(env.COMFYUI_WORKFLOW_JSON) as Json
  const prompt = structuredClone(workflow) as unknown as Record<string, { inputs?: Record<string, unknown> }>
  const width = Number(body.width)
  const height = Number(body.height)
  if (!validateDimensions(width, height)) throw new Error('Dimensions invalides : utilise des multiples de 64 entre 512 et 1024.')
  const positiveId = env.COMFYUI_POSITIVE_NODE_ID ?? '6'
  const negativeId = env.COMFYUI_NEGATIVE_NODE_ID ?? '7'
  const latentId = env.COMFYUI_LATENT_NODE_ID ?? '5'
  const samplerId = env.COMFYUI_SAMPLER_NODE_ID ?? '3'
  const positiveNode = prompt[positiveId]
  const latentNode = prompt[latentId]
  if (!positiveNode?.inputs || !latentNode?.inputs) throw new Error('Le workflow ComfyUI ne contient pas les nœuds positifs ou latents configurés.')
  positiveNode.inputs.text = String(body.prompt)
  const negativeNode = prompt[negativeId]
  if (negativeNode?.inputs) negativeNode.inputs.text = String(body.negativePrompt ?? '')
  latentNode.inputs.width = width
  latentNode.inputs.height = height
  const samplerNode = prompt[samplerId]
  if (samplerNode?.inputs && Number.isInteger(body.seed)) samplerNode.inputs.seed = Number(body.seed)
  return prompt
}

function parseJob(promptId: string, history: Json, baseUrl: string): JobResult {
  const record = history[promptId] as Json | undefined
  const now = new Date().toISOString()
  if (!record) {
    return { id: promptId, status: 'queued', message: 'Travail accepté par ComfyUI.', createdAt: now, updatedAt: now, outputs: [] }
  }
  const statusData = record.status as { status_str?: string; completed?: boolean; messages?: unknown[] } | undefined
  const statusText = String(statusData?.status_str ?? '').toLowerCase()
  const failed = statusText.includes('error') || statusText.includes('fail')
  const outputs: JobResult['outputs'] = []
  const outputNodes = record.outputs as Record<string, { images?: ComfyImage[] }> | undefined
  for (const [nodeId, node] of Object.entries(outputNodes ?? {})) {
    for (const [index, item] of (node.images ?? []).entries()) {
      outputs.push({
        id: nodeId + ':' + index,
        url: baseUrl + API_PREFIX + '/images/jobs/' + encodeURIComponent(promptId) + '/outputs/' + encodeURIComponent(nodeId) + '/' + index,
        mimeType: item.filename.toLowerCase().endsWith('.jpg') || item.filename.toLowerCase().endsWith('.jpeg') ? 'image/jpeg' : item.filename.toLowerCase().endsWith('.webp') ? 'image/webp' : 'image/png',
        width: 0,
        height: 0,
      })
    }
  }
  const completed = statusData?.completed === true || statusText === 'success'
  return {
    id: promptId,
    status: failed ? 'failed' : completed || outputs.length > 0 ? 'succeeded' : 'running',
    message: failed ? 'ComfyUI a signalé une erreur pendant la génération.' : undefined,
    createdAt: now,
    updatedAt: now,
    outputs,
  }
}

async function getHistory(promptId: string, env: Env): Promise<Json> {
  const response = await fetch(comfyUrl(env, '/history/' + encodeURIComponent(promptId)), { headers: comfyHeaders(env) })
  if (!response.ok) throw new Error('Impossible de lire l’historique ComfyUI.')
  return await response.json() as Json
}

async function handleApi(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url)
  const path = url.pathname.slice(API_PREFIX.length)
  if (request.method === 'GET' && path === '/health') {
    return json({ service: 'kenneth-ai-studio-worker', status: 'ok', configured: Boolean(env.COMFYUI_BASE_URL && env.COMFYUI_WORKFLOW_JSON) })
  }
  if (!await isAuthorized(request, env)) return json({ error: 'unauthorized', message: 'Authentification requise.' }, 401)
  if (!env.COMFYUI_BASE_URL || !env.COMFYUI_WORKFLOW_JSON) {
    return json({ error: 'engine_not_configured', message: 'Le moteur ComfyUI ou son workflow n’est pas encore configuré.' }, 503)
  }

  if (request.method === 'GET' && path === '/engines/image/capabilities') {
    try {
      const response = await fetch(comfyUrl(env, '/object_info'), { headers: comfyHeaders(env) })
      if (!response.ok) throw new Error('ComfyUI indisponible.')
      return json({
        provider: 'comfyui',
        connected: true,
        availableModels: [],
        supportsImageReferences: false,
        maxWidth: 1024,
        maxHeight: 1024,
      })
    } catch {
      return json({ provider: 'comfyui', connected: false, availableModels: [], supportsImageReferences: false }, 503)
    }
  }

  if (request.method === 'POST' && path === '/images/jobs') {
    let body: Json
    try { body = await request.json() as Json } catch { return json({ error: 'invalid_json', message: 'Corps JSON invalide.' }, 400) }
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : ''
    if (!prompt || prompt.length > 10000) return json({ error: 'invalid_prompt', message: 'Le prompt doit contenir entre 1 et 10 000 caractères.' }, 400)
    if (typeof body.projectId !== 'string' || body.projectId.length > 128 || typeof body.sceneId !== 'string' || body.sceneId.length > 128) {
      return json({ error: 'invalid_context', message: 'Identifiants du projet ou de la scène invalides.' }, 400)
    }
    let workflow: Json
    try { workflow = workflowForRequest({ ...body, prompt }, env) }
    catch (error) { return json({ error: 'invalid_workflow', message: error instanceof Error ? error.message : 'Workflow invalide.' }, 400) }
    try {
      const clientId = crypto.randomUUID()
      const response = await fetch(comfyUrl(env, '/prompt'), {
        method: 'POST',
        headers: { ...comfyHeaders(env), 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: workflow, client_id: clientId }),
      })
      const result = await response.json() as { prompt_id?: string; error?: unknown; node_errors?: unknown }
      if (!response.ok || !result.prompt_id) return json({ error: 'comfy_rejected', message: 'ComfyUI a refusé le workflow. Vérifie le modèle et les nœuds installés.', details: result.node_errors ?? result.error }, 502)
      const now = new Date().toISOString()
      return json({
        id: result.prompt_id,
        status: 'queued',
        message: 'Génération ajoutée à la file ComfyUI.',
        createdAt: now,
        updatedAt: now,
        outputs: [],
      } satisfies JobResult, 202)
    } catch {
      return json({ error: 'engine_unavailable', message: 'Impossible de joindre le moteur ComfyUI.' }, 502)
    }
  }

  const jobMatch = path.match(/^\/images\/jobs\/([a-f0-9-]+)$/i)
  if (request.method === 'GET' && jobMatch) {
    try {
      const history = await getHistory(jobMatch[1], env)
      if (history[jobMatch[1]]) return json(parseJob(jobMatch[1], history, url.origin))
      const queueResponse = await fetch(comfyUrl(env, '/queue'), { headers: comfyHeaders(env) })
      if (!queueResponse.ok) throw new Error('Queue ComfyUI indisponible.')
      const queue = await queueResponse.json() as { queue_running?: unknown[][]; queue_pending?: unknown[][] }
      const id = jobMatch[1]
      const running = (queue.queue_running ?? []).some(item => String(item[1]) === id)
      const pending = (queue.queue_pending ?? []).some(item => String(item[1]) === id)
      const now = new Date().toISOString()
      if (running || pending) return json({
        id, status: running ? 'running' : 'queued',
        message: running ? 'Génération en cours sur ComfyUI.' : 'Génération en attente dans la file.',
        createdAt: now, updatedAt: now, outputs: [],
      } satisfies JobResult)
      return json({
        id, status: 'failed',
        message: 'La tâche est absente de la file et de l’historique ComfyUI.',
        createdAt: now, updatedAt: now, outputs: [],
      } satisfies JobResult)
    } catch {
      return json({ error: 'job_lookup_failed', message: 'Impossible de consulter cette génération.' }, 502)
    }
  }

  const outputMatch = path.match(/^\/images\/jobs\/([a-f0-9-]+)\/outputs\/([a-zA-Z0-9_-]+)\/(\d+)$/)
  if (request.method === 'GET' && outputMatch) {
    try {
      const history = await getHistory(outputMatch[1], env)
      const record = history[outputMatch[1]] as Json | undefined
      const outputs = record?.outputs as Record<string, { images?: ComfyImage[] }> | undefined
      const image = outputs?.[outputMatch[2]]?.images?.[Number(outputMatch[3])]
      if (!image || !/^[a-zA-Z0-9_.-]+$/.test(image.filename) || (image.subfolder && (!/^[a-zA-Z0-9_./-]+$/.test(image.subfolder) || image.subfolder.split('/').includes('..')))) {
        return json({ error: 'output_not_found', message: 'Image introuvable.' }, 404)
      }
      const params = new URLSearchParams({ filename: image.filename, subfolder: image.subfolder ?? '', type: image.type ?? 'output' })
      const response = await fetch(comfyUrl(env, '/view?' + params.toString()), { headers: comfyHeaders(env) })
      if (!response.ok) return json({ error: 'output_unavailable', message: 'Image non disponible sur le moteur.' }, 502)
      return new Response(response.body, { headers: { 'Content-Type': response.headers.get('Content-Type') ?? 'image/png', 'Cache-Control': 'private, max-age=300', 'X-Content-Type-Options': 'nosniff' } })
    } catch {
      return json({ error: 'output_unavailable', message: 'Impossible de récupérer cette image.' }, 502)
    }
  }

  const cancelMatch = path.match(/^\/images\/jobs\/([a-f0-9-]+)\/cancel$/i)
  if (request.method === 'POST' && cancelMatch) {
    try {
      const queueResponse = await fetch(comfyUrl(env, '/queue'), { headers: comfyHeaders(env) })
      if (!queueResponse.ok) return json({ error: 'queue_unavailable', message: 'Impossible de consulter la file ComfyUI.' }, 502)
      const queue = await queueResponse.json() as { queue_running?: unknown[][]; queue_pending?: unknown[][] }
      const id = cancelMatch[1]
      const running = (queue.queue_running ?? []).some(item => String(item[1]) === id)
      const pending = (queue.queue_pending ?? []).some(item => String(item[1]) === id)
      if (running) return json({ error: 'already_running', message: 'Cette génération est déjà en cours. L’interrompre globalement pourrait arrêter le travail d’un autre utilisateur.' }, 409)
      if (!pending) return json({ error: 'job_not_pending', message: 'Cette génération n’est plus dans la file d’attente.' }, 409)
      const response = await fetch(comfyUrl(env, '/queue'), {
        method: 'POST',
        headers: { ...comfyHeaders(env), 'Content-Type': 'application/json' },
        body: JSON.stringify({ delete: [id] }),
      })
      if (!response.ok) return json({ error: 'cancel_failed', message: 'ComfyUI n’a pas pu retirer cette tâche.' }, 502)
      const now = new Date().toISOString()
      return json({ id, status: 'cancelled', createdAt: now, updatedAt: now, outputs: [] } satisfies JobResult)
    } catch {
      return json({ error: 'cancel_failed', message: 'Impossible de contacter ComfyUI pour annuler la tâche.' }, 502)
    }
  }

  return json({ error: 'not_found', message: 'Route API inconnue.' }, 404)
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const cors = getCorsHeaders(request, env)
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
    const url = new URL(request.url)
    if (!url.pathname.startsWith(API_PREFIX)) return json({ error: 'not_found' }, 404, cors)
    try {
      const response = await handleApi(request, env)
      const headers = new Headers(response.headers)
      new Headers(cors).forEach((value, key) => headers.set(key, value))
      return new Response(response.body, { status: response.status, headers })
    } catch {
      return json({ error: 'internal_error', message: 'Erreur interne du service Studio.' }, 500, cors)
    }
  },
}
