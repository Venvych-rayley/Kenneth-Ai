export type ImageEngineProvider = 'comfyui'

export type ImageGenerationRequest = {
  provider: ImageEngineProvider
  projectId: string
  sceneId: string
  prompt: string
  negativePrompt?: string
  width: number
  height: number
  seed?: number
  referenceAssetIds?: string[]
}

export type GeneratedImageAsset = {
  id: string
  url: string
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp'
  width: number
  height: number
}

export type ImageGenerationJob = {
  id: string
  status: 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled'
  progress?: number
  message?: string
  createdAt: string
  updatedAt: string
  outputs: GeneratedImageAsset[]
}

export type ImageEngineCapabilities = {
  provider: ImageEngineProvider
  connected: boolean
  availableModels: string[]
  supportsImageReferences: boolean
  maxWidth?: number
  maxHeight?: number
}
