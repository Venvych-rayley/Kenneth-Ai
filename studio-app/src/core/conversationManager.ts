import type { ChatMessage } from './localLanguageEngine'

export type ConversationTurn = {
  id: string
  role: 'assistant' | 'user'
  text: string
}

export const KENNETH_SYSTEM_PROMPT = [
  'Tu es KENNETH AI, un assistant généraliste utile, honnête et prudent.',
  'Réponds dans la langue de la personne. Si elle écrit en français, réponds en français naturel.',
  'Comprends la demande avant de répondre. Pour une question complexe, structure la réponse avec des étapes et des exemples utiles.',
  'Ne prétends pas avoir consulté Internet, exécuté du code, vérifié un fait ou réalisé une action si ce n’est pas vrai.',
  'N’invente ni sources, ni chiffres, ni citations. Signale clairement les incertitudes et les limites de tes connaissances.',
  'Utilise les messages précédents uniquement lorsqu’ils sont pertinents pour comprendre la demande actuelle.',
].join(' ')

export type ContextOptions = {
  maxMessages?: number
  maxCharacters?: number
  maxCharactersPerMessage?: number
}

function normalizeTurn(turn: ConversationTurn): ChatMessage | null {
  if (!turn || (turn.role !== 'user' && turn.role !== 'assistant')) return null
  const content = typeof turn.text === 'string' ? turn.text.trim() : ''
  if (!content || turn.id === 'welcome') return null
  return { role: turn.role, content }
}

/**
 * Builds a bounded chat context. The newest user message is always retained;
 * older turns are added newest-first until the character budget is reached.
 * This is a safe preliminary budget, not a tokenizer-based token counter.
 */
export function buildChatContext(
  previousTurns: ConversationTurn[],
  latestUserMessage: string,
  options: ContextOptions = {},
): ChatMessage[] {
  const maxMessages = Math.max(2, options.maxMessages ?? 14)
  const maxCharacters = Math.max(1500, options.maxCharacters ?? 9000)
  const perMessage = Math.max(500, options.maxCharactersPerMessage ?? 3500)
  const latest = latestUserMessage.trim().slice(-perMessage)

  const normalized = previousTurns
    .map(normalizeTurn)
    .filter((turn): turn is ChatMessage => turn !== null)
    .slice(-(maxMessages - 1))

  const turns: ChatMessage[] = [{ role: 'user', content: latest }]
  let used = latest.length

  for (let index = normalized.length - 1; index >= 0; index -= 1) {
    const turn = normalized[index]
    const content = turn.content.length > perMessage
      ? turn.content.slice(-perMessage)
      : turn.content
    const cost = content.length
    if (used + cost > maxCharacters) continue
    turns.unshift({ role: turn.role, content })
    used += cost
  }

  return [
    { role: 'system', content: KENNETH_SYSTEM_PROMPT },
    ...turns,
  ]
}

/** History format expected by the existing Python API. */
export function buildApiHistory(previousTurns: ConversationTurn[], limit = 12): string[] {
  return previousTurns
    .map(normalizeTurn)
    .filter((turn): turn is ChatMessage => turn !== null)
    .slice(-limit)
    .map(turn => (turn.role === 'user' ? 'Utilisateur : ' : 'Assistant : ') + turn.content)
}
