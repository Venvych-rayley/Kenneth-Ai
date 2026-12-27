import type { ConversationTurn } from './conversationManager'

const MAX_SUMMARY_CHARS = 1800
const MAX_ITEMS = 8

function cleanLine(value: string): string {
  return value.replace(/\s+/g, ' ').trim()
}

/**
 * Deterministic extractive summary. It does not invent facts or call a model:
 * it keeps representative user statements and useful assistant decisions.
 */
export function createExtractiveSummary(turns: ConversationTurn[]): string {
  const usable = turns.filter(turn =>
    turn && (turn.role === 'user' || turn.role === 'assistant') &&
    turn.id !== 'welcome' && typeof turn.text === 'string'
  )
  if (usable.length < 6) return ''

  const candidates = usable.map((turn, index) => {
    const text = cleanLine(turn.text)
    const user = turn.role === 'user'
    const hasIntent = /\b(je veux|mon objectif|mon projet|je préfère|j'aime|je travaille|je développe|nous avons|on a décidé|il faut|priorité|choisis|choisi|décidé|important)\b/i.test(text)
    const score = (user ? 4 : 1) + (hasIntent ? 3 : 0) + Math.min(text.length / 180, 2) + index / usable.length
    return { role: user ? 'Utilisateur' : 'Assistant', text, score, index }
  }).filter(item => item.text.length >= 24 && item.text.length <= 900)

  const selected = candidates
    .sort((a, b) => b.score - a.score || b.index - a.index)
    .slice(0, MAX_ITEMS)
    .sort((a, b) => a.index - b.index)

  const lines: string[] = []
  let used = 0
  for (const item of selected) {
    const line = `- ${item.role} : ${item.text}`
    if (used + line.length > MAX_SUMMARY_CHARS) continue
    lines.push(line)
    used += line.length
  }
  return lines.join('\n')
}
