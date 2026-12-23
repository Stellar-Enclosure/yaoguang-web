import {DEFAULT_WORKSPACE_PAGE_SIZE} from '@stellar-enclosure/stellar-enclosure-web-shared'
import {apiRequest} from './client'
import {newIdempotencyKey} from './trace'
import type {KnowledgeJob} from './knowledge'
import type {Page} from './types'

// 原业务Spec §9.2.23–§9.2.28、§9.2.31（API-023–028/031）typed lifecycle/page/graph client。
// publicationStatus/reviewStatus/publicationPolicySnapshot 等描述 contentRevisionId 所指版本；
// 没有正文版本时为 null，前端不得用 page 状态顶替。

const admin = '/api/v1/yuheng/admin'

export const wikiPublicationStatusValues = [
  'DRAFT',
  'PUBLISHING',
  'PUBLISHED',
  'SUPERSEDED',
  'ARCHIVED',
] as const
export const wikiReviewStatusValues = [
  'NOT_REQUIRED',
  'NOT_SUBMITTED',
  'PENDING',
  'APPROVED',
  'REJECTED',
  'CANCELLED',
] as const
export const wikiPublicationPolicyValues = ['DIRECT', 'REVIEW_REQUIRED'] as const

export type WikiPublicationStatus = (typeof wikiPublicationStatusValues)[number]
export type WikiReviewStatus = (typeof wikiReviewStatusValues)[number]
export type WikiPublicationPolicy = (typeof wikiPublicationPolicyValues)[number]

export type WikiSource = {
  documentRevisionId: string
  chunkId: string
  sourceHash: string
}

export type WikiPageView = {
  id: string
  kbId: string
  slug: string
  title: string
  draftRevisionId: string | null
  publishedRevisionId: string | null
  publicationStatus: WikiPublicationStatus | string | null
  reviewStatus: WikiReviewStatus | string | null
  publicationPolicySnapshot: WikiPublicationPolicy | string | null
  publicationVersion: number | null
  publicationErrorCode: string | null
  contentRevisionId: string | null
  markdown: string
  tags: string[]
  /** 同 KB pageId 数组，最多 100；未解析目标保留告警而不伪造。 */
  links: string[]
  sources: WikiSource[]
  stale: boolean
  revision: number
}

export type WikiDraftCommand = {
  title: string
  markdown: string
  tags: string[]
  links: string[]
  sources: WikiSource[]
  expectedRevision: number
}

export type WikiGenerationCommand = {
  sourceRevisionIds: string[]
  pageId: string | null
  expectedRevision: number
}

export type WikiPublicationCommand = {
  draftRevisionId: string
  expectedRevision: number
}

export type WikiGraphNode = {
  id: string
  title: string
}

export type WikiGraphEdge = {
  /** 起点页面稳定 ID；服务端字段名为 source/target（WikiGraphVO.WikiGraphEdgeVO）。 */
  source: string
  target: string
}

export type WikiGraph = {
  nodes: WikiGraphNode[]
  edges: WikiGraphEdge[]
  truncated: boolean
}

export type WikiPageType = 'ENTITY' | 'TOPIC' | 'SOURCE_SUMMARY' | 'COMPARISON' | 'SYNTHESIS' | 'RULE'
export type WikiConfidenceLevel = 'EXTRACTED' | 'INFERRED' | 'AMBIGUOUS' | 'UNVERIFIED'

export type WikiCompileLog = {
  id: string
  operationType: string
  sourceRevisionId: string | null
  sourceSha256: string
  compileMode: string
  analysis: Record<string, unknown>
  pagesCreated: number
  pagesUpdated: number
  pagesSkipped: number
  summary: string
  status: string
  latencyMs: number
  actor: string
  createdAt: string
}

export type WikiKbMeta = {
  id?: string
  kbId: string
  kbName?: string
  purposeMarkdown: string
  schemaMarkdown: string
  indexMarkdown: string
  overviewMarkdown: string
  wikiLang: string
  vectorSearchEnabled: boolean
  contextTokenBudget: number
  lastCompiledAt: string | null
  lastLintedAt: string | null
  recentLogs: WikiCompileLog[]
}

export type EnrichedWikiPageSummary = {
  id: string
  revisionId: string
  slug: string
  title: string
  pageType: WikiPageType | string
  confidenceLevel: WikiConfidenceLevel | string
  publicationStatus: string | null
  tags: string[]
  sourceCount: number
  wikilinkCount: number
  backlinkCount: number
  revision: number
  updatedAt: string | null
}

export type EnrichedWikiPageDetail = {
  pageId: string
  revisionId: string
  slug: string
  title: string
  pageType: WikiPageType | string
  confidenceLevel: WikiConfidenceLevel | string
  wikilinks: Array<{
    targetSlug: string
    label: string
    resolved: boolean
    targetPageId: string | null
    targetTitle: string | null
  }>
  backlinks: Array<{
    pageId: string
    slug: string
    title: string
    pageType: string
  }>
  frontmatterMeta: Record<string, unknown>
  securityWarnings: string[]
}

export type WikiIngestResult = {
  status: string
  compileMode: string
  compiledSources?: number
  pagesCreated: number
  pagesUpdated: number
  pagesSkipped: number
  pages?: Array<{pageId: string; slug: string; title: string; pageType: string; action: string}>
  analyses?: Array<Record<string, unknown>>
  latencyMs: number
}

export type EnrichedGraphNode = {
  id: string
  slug: string
  title: string
  pageType: string
  confidenceLevel: string
  communityId: number
  communityColor: string
  degree: number
  weightedDegree: number
  orphan: boolean
  bridgeHub: boolean
  bridgedCommunities: number
}

export type EnrichedGraphEdge = {
  source: string
  target: string
  weight: number
  primarySignal: 'SOURCE_OVERLAP' | 'DIRECT_LINK' | 'ADAMIC_ADAR' | 'TYPE_AFFINITY' | string
  signals: {
    directLink: number
    sourceOverlap: number
    adamicAdar: number
    typeAffinity: number
  }
}

export type EnrichedGraphCommunity = {
  communityId: number
  color: string
  coreNodeId: string
  coreNodeTitle: string
  memberCount: number
  cohesion: number
  sparse: boolean
}

export type EnrichedGraphInsight = {
  category: string
  title: string
  description: string
  score: number
  nodeIds: string[]
  suggestedAction: string[]
}

export type EnrichedWikiGraph = {
  nodes: EnrichedGraphNode[]
  edges: EnrichedGraphEdge[]
  communities: EnrichedGraphCommunity[]
  surprisingLinks: EnrichedGraphInsight[]
  knowledgeGaps: EnrichedGraphInsight[]
  bridgeHubs: EnrichedGraphInsight[]
  truncated: boolean
}

export type WikiLintIssue = {
  id: string
  pageId: string | null
  issueType: string
  severity: 'HIGH' | 'MEDIUM' | 'LOW' | string
  title: string
  detail: string
  targetSlug: string
  status: 'OPEN' | 'RESOLVED' | 'IGNORED' | string
  createdAt: string
}

export type WikiMultiStageQueryResponse = {
  mode: string
  vectorSearchEnabled: boolean
  answer: string
  citations: Array<{
    refNumber: number
    pageId: string
    slug: string
    title: string
    pageType: string
    confidenceLevel: string
    score: number
    viaGraphExpansion: boolean
    snippet: string
  }>
  pipelineStats: {
    lexicalSeeds: number
    graphExpandedTotal: number
    contextTokenBudget: number
    budgetAllocation: string
    usedWikiChars: number
    latencyMs: number
  }
}

export type WikiAgentBundle = {
  kbId: string
  kbName: string
  markdown: string
  originalBytes: number
  finalBytes: number
  lineCount: number
  compactionStage: string
  rulePageCount: number
  publishedPageCount: number
}

const query = (values: Record<string, string | number | boolean | undefined>): string => {
  const params = new URLSearchParams()
  Object.entries(values).forEach(([name, value]) => {
    if (value !== undefined && `${value}` !== '') params.set(name, `${value}`)
  })
  const serialized = params.toString()
  return serialized ? `?${serialized}` : ''
}

const pagesPath = (kbId: string) =>
  `${admin}/knowledge-bases/${encodeURIComponent(kbId)}/wiki/pages`

export const wikiApi = {
  /** API-023 GET .../wiki/pages：includeDraft=true 需要 EDITOR。 */
  pages: (
    kbId: string,
    filter: {
      includeDraft?: boolean
      search?: string
      tag?: string
      page?: number
      size?: number
    } = {},
    signal?: AbortSignal,
  ) => apiRequest<Page<WikiPageView>>(`${pagesPath(kbId)}${query({
    includeDraft: filter.includeDraft,
    search: filter.search,
    tag: filter.tag,
    page: filter.page ?? 1,
    size: filter.size ?? DEFAULT_WORKSPACE_PAGE_SIZE,
  })}`, { signal }),
  /** API-024 POST .../wiki/generation-jobs：202 只代表任务受理。 */
  createGenerationJob: (kbId: string, command: WikiGenerationCommand) =>
    apiRequest<KnowledgeJob>(
      `${admin}/knowledge-bases/${encodeURIComponent(kbId)}/wiki/generation-jobs`,
      { method: 'POST', body: command, idempotencyKey: newIdempotencyKey() },
    ),
  /** API-025 GET .../wiki/pages/{pageId}?revisionId= */
  page: (kbId: string, pageId: string, revisionId?: string, signal?: AbortSignal) =>
    apiRequest<WikiPageView>(
      `${pagesPath(kbId)}/${encodeURIComponent(pageId)}${query({ revisionId })}`,
      { signal },
    ),
  /** API-026 PUT .../wiki/pages/{pageId}/draft：保存草稿不改变已发布内容。 */
  replaceDraft: (kbId: string, pageId: string, command: WikiDraftCommand) =>
    apiRequest<WikiPageView>(`${pagesPath(kbId)}/${encodeURIComponent(pageId)}/draft`, {
      method: 'PUT',
      body: command,
    }),
  /** API-027 POST .../wiki/pages/{pageId}/publications：DIRECT 策略直接发布。 */
  publish: (kbId: string, pageId: string, command: WikiPublicationCommand) =>
    apiRequest<WikiPageView>(
      `${pagesPath(kbId)}/${encodeURIComponent(pageId)}/publications`,
      { method: 'POST', body: command },
    ),
  /** API-031 DELETE .../wiki/pages/{pageId}/publications/current?expectedRevision= */
  unpublish: (kbId: string, pageId: string, expectedRevision: number) =>
    apiRequest<void>(
      `${pagesPath(kbId)}/${encodeURIComponent(pageId)}/publications/current${query({expectedRevision})}`,
      { method: 'DELETE' },
    ),
  /** API-028 GET .../wiki/graph：只返回授权已发布节点。 */
  graph: (kbId: string, pageId?: string, limit = 100, signal?: AbortSignal) =>
    apiRequest<WikiGraph>(
      `${admin}/knowledge-bases/${encodeURIComponent(kbId)}/wiki/graph${query({pageId, limit})}`,
      { signal },
    ),
  /** LLM-Wiki Meta (purpose / schema / index / overview / logs) */
  getMeta: (kbId: string, signal?: AbortSignal) =>
    apiRequest<WikiKbMeta>(`${admin}/knowledge-bases/${encodeURIComponent(kbId)}/wiki/meta`, { signal }),
  updateMeta: (kbId: string, body: Partial<Pick<WikiKbMeta, 'purposeMarkdown' | 'schemaMarkdown' | 'wikiLang' | 'vectorSearchEnabled' | 'contextTokenBudget'>>) =>
    apiRequest<WikiKbMeta>(`${admin}/knowledge-bases/${encodeURIComponent(kbId)}/wiki/meta`, {
      method: 'PUT',
      body,
    }),
  enrichedPages: (
    kbId: string,
    filter: { pageType?: string; keyword?: string; includeDraft?: boolean } = {},
    signal?: AbortSignal,
  ) =>
    apiRequest<{ items: EnrichedWikiPageSummary[]; total: number }>(
      `${admin}/knowledge-bases/${encodeURIComponent(kbId)}/wiki/pages-enriched${query(filter)}`,
      { signal },
    ),
  enrichedPageDetail: (kbId: string, pageId: string, signal?: AbortSignal) =>
    apiRequest<EnrichedWikiPageDetail>(
      `${admin}/knowledge-bases/${encodeURIComponent(kbId)}/wiki/pages/${encodeURIComponent(pageId)}/enriched`,
      { signal },
    ),
  updatePageMetadata: (kbId: string, pageId: string, body: { pageType: string; confidenceLevel: string }) =>
    apiRequest<EnrichedWikiPageDetail>(
      `${admin}/knowledge-bases/${encodeURIComponent(kbId)}/wiki/pages/${encodeURIComponent(pageId)}/metadata`,
      { method: 'PUT', body },
    ),
  ingest: (kbId: string, body: { sourceRevisionIds?: number[]; forceRecompile?: boolean; focusTopic?: string } = {}) =>
    apiRequest<WikiIngestResult>(
      `${admin}/knowledge-bases/${encodeURIComponent(kbId)}/wiki/ingest`,
      { method: 'POST', body },
    ),
  enrichedGraph: (kbId: string, limit = 150, signal?: AbortSignal) =>
    apiRequest<EnrichedWikiGraph>(
      `${admin}/knowledge-bases/${encodeURIComponent(kbId)}/wiki/graph/enriched${query({ limit })}`,
      { signal },
    ),
  listLintIssues: (kbId: string, status?: string, signal?: AbortSignal) =>
    apiRequest<{ items: WikiLintIssue[]; total: number }>(
      `${admin}/knowledge-bases/${encodeURIComponent(kbId)}/wiki/lint${query({ status })}`,
      { signal },
    ),
  runLint: (kbId: string) =>
    apiRequest<{ checkedPages: number; issuesFound: number; latencyMs: number; issues: WikiLintIssue[] }>(
      `${admin}/knowledge-bases/${encodeURIComponent(kbId)}/wiki/lint/run`,
      { method: 'POST', body: {} },
    ),
  updateLintIssue: (kbId: string, issueId: string, status: 'OPEN' | 'RESOLVED' | 'IGNORED') =>
    apiRequest<{ id: string; status: string }>(
      `${admin}/knowledge-bases/${encodeURIComponent(kbId)}/wiki/lint/${encodeURIComponent(issueId)}`,
      { method: 'PUT', body: { status } },
    ),
  queryMultiStage: (kbId: string, body: { question: string; mode?: string; topK?: number }) =>
    apiRequest<WikiMultiStageQueryResponse>(
      `${admin}/knowledge-bases/${encodeURIComponent(kbId)}/wiki/query`,
      { method: 'POST', body },
    ),
  synthesizeTurn: (kbId: string, body: { title?: string; question: string; answer: string; citedSlugs?: string[]; tags?: string[] }) =>
    apiRequest<{ pageId: string; slug: string; title: string; pageType: string; confidenceLevel: string }>(
      `${admin}/knowledge-bases/${encodeURIComponent(kbId)}/wiki/synthesize-turn`,
      { method: 'POST', body },
    ),
  exportAgentBundle: (kbId: string, maxBytes = 25000, maxLines = 200, signal?: AbortSignal) =>
    apiRequest<WikiAgentBundle>(
      `${admin}/knowledge-bases/${encodeURIComponent(kbId)}/wiki/agent-bundle${query({ maxBytes, maxLines })}`,
      { signal },
    ),
  obsidianExportUrl: (kbId: string) =>
    `${admin}/knowledge-bases/${encodeURIComponent(kbId)}/wiki/export-obsidian`,
}
