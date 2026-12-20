import {describe, expect, it} from 'vitest'
import {evaluateDocuments, parseEvaluationCases} from './ragEvaluation'

describe('document retrieval evaluation', () => {
  it('counts duplicate chunks once and uses the first relevant document rank', () => {
    const result = evaluateDocuments([{documentId: 'other'}, {documentId: 'a'}, {documentId: 'a'}], ['a', 'b'], 8)
    expect(result.recall).toBe(0.5)
    expect(result.precision).toBe(0.5)
    expect(result.reciprocalRank).toBe(0.5)
    expect(result.ndcg).toBeCloseTo((1 / Math.log2(3)) / (1 + 1 / Math.log2(3)))
  })
  it('returns zero metrics for no evidence and perfect metrics for complete evidence', () => {
    expect(evaluateDocuments([], ['a'], 8)).toEqual({recall: 0, precision: 0, reciprocalRank: 0, ndcg: 0})
    expect(evaluateDocuments([{documentId: 'a'}, {documentId: 'b'}], ['a', 'b'], 8)).toEqual({recall: 1, precision: 1, reciprocalRank: 1, ndcg: 1})
  })
  it('rejects malformed cases and preserves string document identifiers', () => {
    expect(parseEvaluationCases('[{"question":" q ","expectedDocumentIds":["9007199254740993"]}]')[0]).toEqual({question: 'q', expectedDocumentIds: ['9007199254740993']})
    expect(() => parseEvaluationCases('[{"question":"q","expectedDocumentIds":[9007199254740993]}]')).toThrow('INVALID_CASE')
    expect(() => parseEvaluationCases('[]')).toThrow('CASE_COUNT')
  })
  it('preserves the existing evaluation dataset annotations', () => {
    const row = {caseId: 'eval-01', question: 'What is RAG?', expectedDocumentIds: ['9223372036854775806'],
      reference: 'Retrieval augmented generation', category: 'knowledge'}
    expect(parseEvaluationCases(JSON.stringify([row]))).toEqual([row])
    expect(() => parseEvaluationCases(JSON.stringify([{...row, caseId: 123}]))).toThrow('INVALID_CASE')
  })
})
