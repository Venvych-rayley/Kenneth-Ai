import type {
  ImageEngineCapabilities,
  ImageGenerationJob,
  ImageGenerationRequest,
} from './types'

/**
 * Frontend contract for the future authenticated Studio API.
 *
 * The browser deliberately does not call ComfyUI directly: credentials,
 * workflow files and model paths must remain on the server side.
 */
const DEFAULT_API_BASE = import.meta.env.VITE_STUDIO_API_BASE || '/api/studio/v1'

type ApiError = { error?: string; message?: string }

async function request<T>(
  path: string,
  init: RequestInit = {},
  apiBase = DEFAULT_API_BASE,
): Promise<T> {
  const response = await fetch(apiBase + path, {
    ...init,
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...init.headers,
    },
  })

  if (!response.ok) {
    let detail = ''
    try {
      const body = (await response.json()) as ApiError
      detail = body.message || body.error || ''
    } catch {
      // The server may return a non-JSON error page.
    }
    throw new Error(detail || `Studio API error (${response.status})`)
  }

  return (await response.json()) as T
}

export function getImageEngineCapabilities(apiBase?: string) {
  return request<ImageEngineCapabilities>('/engines/image/capabilities', {}, apiBase)
}

export function createImageGenerationJob(
  payload: ImageGenerationRequest,
  apiBase?: string,
) {
  return request<ImageGenerationJob>(
    '/images/jobs',
    { method: 'POST', body: JSON.stringify(payload) },
    apiBase,
  )
}

export function getImageGenerationJob(jobId: string, apiBase?: string) {
  return request<ImageGenerationJob>(
    `/images/jobs/${encodeURIComponent(jobId)}`,
    {},
    apiBase,
  )
}

export function cancelImageGenerationJob(jobId: string, apiBase?: string) {
  return request<ImageGenerationJob>(
    `/images/jobs/${encodeURIComponent(jobId)}/cancel`,
    { method: 'POST', body: JSON.stringify({}) },
    apiBase,
  )
}
