/**
 * Optional in-browser conversational model.
 *
 * The first load downloads model weights from Hugging Face and stores them
 * in the browser cache. No inference API key is required.
 */
export type ChatMessage = {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export type ModelProgress = {
  status?: string
  file?: string
  progress?: number
  loaded?: number
  total?: number
}

type GeneratedMessage = { role?: string; content?: string }
type GeneratedItem = {
  generated_text?: string | GeneratedMessage[]
}
type TextGenerator = (
  messages: ChatMessage[],
  options: Record<string, unknown>,
) => Promise<unknown>

const MODEL_ID = 'onnx-community/Qwen2.5-0.5B-Instruct'
let generator: TextGenerator | null = null
let loading: Promise<TextGenerator> | null = null

export function isLocalLanguageModelLoaded() {
  return generator !== null
}

export async function loadLocalLanguageModel(
  onProgress?: (progress: ModelProgress) => void,
): Promise<void> {
  if (generator) return
  if (!loading) {
    loading = (async () => {
      const { env, pipeline } = await import('@huggingface/transformers')
      // Keep model files in the browser Cache API between visits.
      env.useBrowserCache = true
      env.allowRemoteModels = true

      // Ask the browser not to evict the model cache automatically.
      if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
        try {
          const persisted = await navigator.storage.persist()
          onProgress?.({
            status: persisted
              ? 'Stockage persistant activé · vérification du cache…'
              : 'Cache navigateur activé · conservation selon les règles du navigateur…',
          })
        } catch {
          onProgress?.({ status: 'Cache navigateur activé · vérification des fichiers…' })
        }
      }

      const createPipeline = pipeline as unknown as (
        task: string,
        model: string,
        options: Record<string, unknown>,
      ) => Promise<TextGenerator>
      const memory = typeof navigator !== 'undefined'
        ? (navigator as Navigator & { deviceMemory?: number }).deviceMemory
        : undefined
      const isAndroid = typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent)
      const hasWebGPU = typeof navigator !== 'undefined'
        && Boolean((navigator as Navigator & { gpu?: unknown }).gpu)
      // On lower-memory Android phones, avoid unstable GPU initialization.
      const preferCpu = isAndroid && typeof memory === 'number' && memory <= 4
      const progress_callback = (progress: ModelProgress) => onProgress?.(progress)

      if (hasWebGPU && !preferCpu) {
        try {
          onProgress?.({ status: 'Initialisation WebGPU · les fichiers déjà en cache seront réutilisés…' })
          return await createPipeline('text-generation', MODEL_ID, {
            device: 'webgpu',
            dtype: 'q4f16',
            progress_callback,
          })
        } catch {
          onProgress?.({ status: 'WebGPU a échoué · bascule vers le moteur CPU…' })
        }
      } else if (preferCpu) {
        onProgress?.({ status: 'Mode CPU sélectionné pour limiter les plantages GPU sur ce téléphone…' })
      } else {
        onProgress?.({ status: 'WebGPU indisponible · initialisation du moteur CPU…' })
      }

      return await createPipeline('text-generation', MODEL_ID, {
        dtype: 'q4',
        progress_callback,
      })
    })().then(instance => {
      generator = instance
      return instance
    }).finally(() => {
      loading = null
    })
  }
  await loading
}

export async function generateLocalReply(
  history: ChatMessage[],
  onProgress?: (progress: ModelProgress) => void,
): Promise<string> {
  if (!generator) {
    throw new Error('Le modèle local doit être chargé avant la génération.')
  }
  const output = await generator(history, {
    max_new_tokens: 256,
    temperature: 0.7,
    top_k: 40,
    do_sample: true,
    return_full_text: false,
    progress_callback: onProgress,
  })
  const first = Array.isArray(output) ? output[0] as GeneratedItem : output as GeneratedItem
  const generated = first?.generated_text
  if (typeof generated === 'string') return generated.trim()
  if (Array.isArray(generated)) {
    const answer = [...generated].reverse().find(message => message.role === 'assistant' && message.content)
    if (answer?.content) return answer.content.trim()
  }
  throw new Error('Le modèle a renvoyé une réponse vide ou dans un format inattendu.')
}
