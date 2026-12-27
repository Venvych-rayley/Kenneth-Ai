export interface Env {
  AI?: { run(model: string, input: Record<string, unknown>): Promise<unknown> }
  GEMINI_API_KEY?: string
  GROQ_API_KEY?: string
  ALLOWED_ORIGIN?: string
  CF_MODEL?: string
  GEMINI_MODEL?: string
  GROQ_MODEL?: string
  ROUTER_SHARED_SECRET?: string
}

type ChatMessage = { role: "system" | "user" | "assistant"; content: string }
type ChatRequest = { model?: string; messages?: ChatMessage[]; max_tokens?: number; temperature?: number }

const json = (body: unknown, status = 200, origin = "*") => new Response(JSON.stringify(body), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "access-control-allow-origin": origin, "access-control-allow-methods": "GET,POST,OPTIONS", "access-control-allow-headers": "Content-Type, Authorization" },
})
const textOf = (value: any): string => {
  if (typeof value === "string") return value
  if (typeof value?.response === "string") return value.response
  if (typeof value?.result?.response === "string") return value.result.response
  if (Array.isArray(value?.content)) return value.content.map((part: any) => part?.text || "").join("")
  return ""
}
const retryable = (status: number) => status === 429 || status === 408 || status >= 500

async function cloudflare(env: Env, messages: ChatMessage[], maxTokens: number, temperature: number) {
  if (!env.AI) throw new Error("Cloudflare Workers AI non configuré")
  const model = env.CF_MODEL || "@cf/meta/llama-3.1-8b-instruct"
  const result: any = await env.AI.run(model, { messages, max_tokens: maxTokens, temperature })
  const content = textOf(result)
  if (!content) throw new Error("Cloudflare AI a renvoyé une réponse vide")
  return { provider: "cloudflare", model, content }
}
async function gemini(env: Env, messages: ChatMessage[], maxTokens: number, temperature: number) {
  if (!env.GEMINI_API_KEY) throw new Error("Gemini non configuré")
  const model = env.GEMINI_MODEL || "gemini-2.5-flash"
  const system = messages.filter(m => m.role === "system").map(m => m.content).join("\n\n")
  const contents = messages.filter(m => m.role !== "system").map(m => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] }))
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}), contents, generationConfig: { maxOutputTokens: maxTokens, temperature } }),
  })
  if (!response.ok) {
    const error = new Error("Gemini HTTP " + response.status) as Error & { status?: number }
    error.status = response.status
    throw error
  }
  const data: any = await response.json()
  const content = data.candidates?.[0]?.content?.parts?.map((p: any) => p.text || "").join("") || ""
  if (!content) throw new Error("Gemini a renvoyé une réponse vide")
  return { provider: "gemini", model, content }
}
async function groq(env: Env, messages: ChatMessage[], maxTokens: number, temperature: number) {
  if (!env.GROQ_API_KEY) throw new Error("Groq non configuré")
  const model = env.GROQ_MODEL || "openai/gpt-oss-20b"
  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + env.GROQ_API_KEY },
    body: JSON.stringify({ model, messages, max_tokens: maxTokens, temperature }),
  })
  if (!response.ok) {
    const error = new Error("Groq HTTP " + response.status) as Error & { status?: number }
    error.status = response.status
    throw error
  }
  const data: any = await response.json()
  const content = data.choices?.[0]?.message?.content || ""
  if (!content) throw new Error("Groq a renvoyé une réponse vide")
  return { provider: "groq", model, content }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = env.ALLOWED_ORIGIN || "*"
    if (request.method === "OPTIONS") return new Response(null, { headers: { "access-control-allow-origin": origin, "access-control-allow-methods": "GET,POST,OPTIONS", "access-control-allow-headers": "Content-Type, Authorization" } })
    const url = new URL(request.url)
    if (url.pathname === "/health" && request.method === "GET") {
      return json({ status: "ok", router: "kenneth-ai-free-fallback", providers: { cloudflare: !!env.AI, gemini: !!env.GEMINI_API_KEY, groq: !!env.GROQ_API_KEY }, note: "Le statut de configuration ne garantit pas qu'un quota fournisseur soit encore disponible." }, 200, origin)
    }
    if (url.pathname !== "/v1/chat/completions" || request.method !== "POST") return json({ error: "Not found" }, 404, origin)
    if (env.ROUTER_SHARED_SECRET) {
      const supplied = request.headers.get("authorization") || ""
      if (supplied !== "Bearer " + env.ROUTER_SHARED_SECRET) return json({ error: "Unauthorized" }, 401, origin)
    }
    let body: ChatRequest
    try { body = await request.json() as ChatRequest } catch { return json({ error: "Invalid JSON" }, 400, origin) }
    const messages = Array.isArray(body.messages) ? body.messages.filter(m => m && ["system", "user", "assistant"].includes(m.role) && typeof m.content === "string").slice(-24) : []
    if (!messages.length || !messages.some(m => m.role === "user")) return json({ error: "messages must include a user message" }, 400, origin)
    const maxTokens = Math.max(32, Math.min(Number(body.max_tokens) || 700, 1800))
    const temperature = Math.max(0, Math.min(Number(body.temperature) || 0.7, 1.2))
    const providers = [
      { name: "cloudflare", run: () => cloudflare(env, messages, maxTokens, temperature) },
      { name: "gemini", run: () => gemini(env, messages, maxTokens, temperature) },
      { name: "groq", run: () => groq(env, messages, maxTokens, temperature) },
    ]
    const attempted: string[] = []
    const failures: string[] = []
    for (const provider of providers) {
      try {
        const result = await provider.run()
        return json({ id: crypto.randomUUID(), object: "chat.completion", provider: result.provider, model: result.model, choices: [{ index: 0, message: { role: "assistant", content: result.content }, finish_reason: "stop" }], fallback_used: attempted.length > 0, attempted }, 200, origin)
      } catch (error) {
        const status = (error as Error & { status?: number }).status
        const message = error instanceof Error ? error.message : "Erreur inconnue"
        if (message.includes("non configuré")) continue
        attempted.push(provider.name)
        failures.push(provider.name + ": " + message)
        if (status && !retryable(status)) continue
      }
    }
    return json({ error: "Tous les fournisseurs IA gratuits configurés sont indisponibles ou ont atteint leurs limites.", providers_attempted: attempted, details: failures, retry_after: "Réessayer plus tard ou vérifier les quotas et clés dans les consoles fournisseurs." }, 503, origin)
  },
}
