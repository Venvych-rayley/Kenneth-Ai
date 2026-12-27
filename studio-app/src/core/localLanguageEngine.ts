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
      const { pipeline } = await import('@huggingface/transformers')
      const createPipeline = pipeline as unknown as (
        task: string,
        model: string,
        options: Record<string, unknown>,
      ) => Promise<TextGenerator>
      const hasWebGPU = typeof navigator !== 'undefined'
        && Boolean((navigator as Navigator & { gpu?: unknown }).gpu)
      const progress_callback = (progress: ModelProgress) => onProgress?.(progress)

      if (hasWebGPU) {
        try {
          return await createPipeline('text-generation', MODEL_ID, {
            device: 'webgpu',
            dtype: 'q4f16',
            progress_callback,
          })
        } catch {
          onProgress?.({ status: 'WebGPU indisponible, essai du moteur CPU…' })
        }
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
