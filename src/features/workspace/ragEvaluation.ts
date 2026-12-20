import type {RetrievalHit} from '../../api/workspace'

export interface RagEvaluationCase {
  readonly caseId?: string
  readonly reference?: string
  readonly category?: string
  readonly question: string
  readonly expectedDocumentIds: readonly string[]
}

export const parseEvaluationCases = (source: string): readonly RagEvaluationCase[] => {
  const parsed: unknown = JSON.parse(source)
  if (!Array.isArray(parsed) || parsed.length === 0 || parsed.length > 100) throw new Error('CASE_COUNT')
  return parsed.map((item: unknown) => {
    if (typeof item !== 'object' || item === null || !('question' in item) || !('expectedDocumentIds' in item)
      || typeof item.question !== 'string' || !item.question.trim() || item.question.length > 2000
      || !Array.isArray(item.expectedDocumentIds) || item.expectedDocumentIds.length === 0
      || !item.expectedDocumentIds.every((id: unknown) => typeof id === 'string' && id.length > 0 && id.length <= 128)) {
      throw new Error('INVALID_CASE')
    }
    const annotations: {caseId?: string; reference?: string; category?: string} = {}
    for (const key of ['caseId', 'reference', 'category'] as const) {
      if (key in item) {
        const value: unknown = (item as Record<string, unknown>)[key]
        if (typeof value !== 'string') throw new Error('INVALID_CASE')
        annotations[key] = value
      }
    }
    return {...annotations, question: item.question.trim(), expectedDocumentIds: [...new Set(item.expectedDocumentIds as string[])]}
  })
}

export const evaluateDocuments = (hits: readonly Pick<RetrievalHit, 'documentId'>[], expectedDocumentIds: readonly string[], topK: number) => {
  const expected = new Set(expectedDocumentIds)
  // Evaluate document-level rank once per document, even when several chunks match.
  const documents = [...new Set(hits.map(hit => hit.documentId))].slice(0, topK)
  const relevant = documents.map(id => expected.has(id))
  const matches = relevant.filter(Boolean).length
  const first = relevant.indexOf(true)
  const dcg = relevant.reduce((sum, match, index) => sum + (match ? 1 / Math.log2(index + 2) : 0), 0)
  const ideal = Array.from({length: Math.min(topK, expected.size)}, (_, index) => 1 / Math.log2(index + 2)).reduce((sum, value) => sum + value, 0)
  return {
    recall: expected.size ? matches / expected.size : 0,
    precision: documents.length ? matches / documents.length : 0,
    reciprocalRank: first < 0 ? 0 : 1 / (first + 1),
    ndcg: ideal ? dcg / ideal : 0,
  }
}
