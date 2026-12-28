/**
 * KENNETH SEARCH — moteur de recherche local indépendant.
 * Index inversé + BM25, pondération du titre, correspondance exacte,
 * préfixes et extraits contextualisés. Aucune API ni requête réseau.
 */
export type SearchDocument = {
  id: string
  title: string
  content: string
}
export type SearchHit<T extends SearchDocument = SearchDocument> = {
  document: T
  score: number
  excerpt: string
  matchedTerms: string[]
}
type Posting = { tf: number; positions: number[] }
type IndexedDocument<T extends SearchDocument> = {
  document: T
  length: number
  titleTerms: Set<string>
  postings: Map<string, Posting>
}
const STOP_WORDS = new Set([
  'a','au','aux','avec','ce','ces','dans','de','des','du','elle','en','et','eux','il','ils',
  'je','la','le','les','leur','lui','ma','mais','me','mes','moi','mon','ne','nos','notre',
  'nous','on','ou','par','pas','pour','que','qui','sa','se','ses','son','sur','ta','te',
  'tes','toi','ton','tu','un','une','vos','votre','vous','the','a','an','and','are','as',
  'at','be','by','for','from','in','into','is','it','of','on','or','that','this','to','was',
  'were','with'
])
export function tokenizeSearchText(value: string): string[] {
  return value.toLocaleLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .match(/[\p{L}\p{N}]{2,}/gu) ?? []
}
function buildIndex<T extends SearchDocument>(documents: T[]): IndexedDocument<T>[] {
  return documents.map(document => {
    const titleTokens = tokenizeSearchText(document.title)
    const bodyTokens = tokenizeSearchText(document.content)
    const postings = new Map<string, Posting>()
    bodyTokens.forEach((term, position) => {
      const posting = postings.get(term) ?? { tf: 0, positions: [] }
      posting.tf += 1
      posting.positions.push(position)
      postings.set(term, posting)
    })
    return {
      document,
      length: Math.max(1, bodyTokens.length),
      titleTerms: new Set(titleTokens),
      postings,
    }
  })
}
function makeExcerpt(content: string, positions: number[]): string {
  const words = content.split(/\s+/)
  const target = positions.length
    ? Math.min(words.length - 1, Math.max(0, Math.floor(positions[0] * words.length / Math.max(1, tokenizeSearchText(content).length))))
    : 0
  const start = Math.max(0, target - 28)
  const end = Math.min(words.length, start + 78)
  const excerpt = words.slice(start, end).join(' ')
  const hasBefore = start > 0
  const hasAfter = end < words.length
  const safe = excerpt.replace(/\s+/g, ' ').trim()
  return (hasBefore ? '…' : '') + safe + (hasAfter ? '…' : '')
}
export function searchLocalDocuments<T extends SearchDocument>(
  documents: T[],
  query: string,
  limit = 15,
): SearchHit<T>[] {
  const queryTokens = tokenizeSearchText(query).filter(term => !STOP_WORDS.has(term))
  const uniqueTerms = [...new Set(queryTokens)]
  if (!uniqueTerms.length || !documents.length) return []
  const index = buildIndex(documents)
  const averageLength = index.reduce((sum, item) => sum + item.length, 0) / index.length || 1
  const phrase = tokenizeSearchText(query).join(' ')
  const k1 = 1.35
  const b = 0.72
  const hits: SearchHit<T>[] = []
  for (const item of index) {
    let score = 0
    const positions: number[] = []
    const matchedTerms: string[] = []
    for (const term of uniqueTerms) {
      let posting = item.postings.get(term)
      let matched = term
      if (!posting) {
        const prefix = [...item.postings.entries()].find(([candidate]) => candidate.startsWith(term) && term.length >= 4)
        if (prefix) { matched = prefix[0]; posting = prefix[1] }
      }
      if (!posting) {
        if (item.titleTerms.has(term)) { score += 2.8; matchedTerms.push(term) }
        continue
      }
      matchedTerms.push(term)
      positions.push(...posting.positions)
      const df = index.filter(candidate => candidate.postings.has(matched)).length
      const idf = Math.log(1 + (index.length - df + 0.5) / (df + 0.5))
      const norm = posting.tf + k1 * (1 - b + b * item.length / averageLength)
      score += idf * (posting.tf * (k1 + 1) / norm)
      if (item.titleTerms.has(term) || item.titleTerms.has(matched)) score += 2.8
    }
    if (!matchedTerms.length) continue
    const normalizedContent = tokenizeSearchText(item.document.content).join(' ')
    if (phrase.length > 3 && normalizedContent.includes(phrase)) score += 5
    if (uniqueTerms.every(term => item.titleTerms.has(term))) score += 3
    hits.push({
      document: item.document,
      score,
      excerpt: makeExcerpt(item.document.content, positions.sort((a,b)=>a-b)),
      matchedTerms,
    })
  }
  return hits.sort((a,b) => b.score - a.score || a.document.title.localeCompare(b.document.title)).slice(0, Math.max(1, limit))
}
