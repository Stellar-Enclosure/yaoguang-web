import {apiRequest} from './client'

export interface LakehouseDatasourceItem {
  readonly id: string
  readonly code: string
  readonly name: string
  readonly engineType: string
  readonly endpointSummary: string
  readonly catalogName: string
  readonly status: string
  readonly lastLatencyMs: number | null
  readonly lastCheckedAt: string | null
}

export interface CatalogColumnItem {
  readonly id: string
  readonly columnName: string
  readonly ordinalPos: number
  readonly dataType: string
  readonly nullable: boolean
  readonly sensitivityLevel: string
  readonly description: string
}

export interface CatalogTableItem {
  readonly id: string
  readonly catalogName: string
  readonly schemaName: string
  readonly tableName: string
  readonly layer: string
  readonly domainName: string
  readonly ownerName: string
  readonly description: string
  readonly storageFormat: string
  readonly sensitivityLevel: string
  readonly upstreamRefs: readonly string[]
  readonly dbtTestStatus: string
  readonly publicTable: boolean
  readonly lastSyncedAt: string | null
  readonly columns?: readonly CatalogColumnItem[]
}

export interface CatalogPreviewResult {
  readonly tableId: string
  readonly fqn: string
  readonly columns: readonly string[]
  readonly rows: readonly Record<string, unknown>[]
  readonly latencyMs: number
}

export interface SemanticDatasetItem {
  readonly id: string
  readonly code: string
  readonly name: string
  readonly domainName: string
  readonly catalogName: string
  readonly schemaName: string
  readonly tableName: string
  readonly timeColumn: string
  readonly tenantColumn: string
  readonly orgColumn: string
  readonly deptColumn: string
  readonly publicDataset: boolean
  readonly dimensions: readonly string[]
  readonly measures: readonly string[]
  readonly description: string
  readonly status: string
}

export interface SemanticMetricItem {
  readonly id: string
  readonly code: string
  readonly name: string
  readonly aliases: readonly string[]
  readonly domainName: string
  readonly datasetCode: string
  readonly metricType: 'ATOMIC' | 'DERIVED' | string
  readonly aggExpression: string
  readonly unit: string
  readonly valueFormat: string
  readonly dimensions: readonly string[]
  readonly description: string
  readonly status: 'DRAFT' | 'PUBLISHED' | string
  readonly publishedVersion: number
  readonly publishedAt: string | null
}

export interface MetricTrialResult {
  readonly metricCode: string
  readonly metricName: string
  readonly unit: string
  readonly timeRangeLabel: string
  readonly compiledSql: string
  readonly sqlFingerprint: string
  readonly dataScopeSummary: string
  readonly columns: readonly string[]
  readonly rows: readonly Record<string, unknown>[]
  readonly latencyMs: number
}

export interface BusinessTermItem {
  readonly id: string
  readonly term: string
  readonly synonyms: readonly string[]
  readonly domainName: string
  readonly mappedTarget: string
  readonly definition: string
}

export interface AskChartMetricMeta {
  readonly code: string
  readonly name: string
  readonly unit: string
  readonly description: string
  readonly version: number
}

export interface AskChartSpec {
  readonly chartType?: 'line' | 'bar' | 'kpi' | 'table' | 'empty' | 'none'
  readonly xField?: string
  readonly yFields?: readonly string[]
  readonly unit?: string
  readonly valueFormat?: string
  readonly metrics?: readonly AskChartMetricMeta[]
}

export interface AskClarifyOption {
  readonly metricCode: string
  readonly metricName: string
  readonly domainName: string
  readonly description: string
}

export interface AskRecordItem {
  readonly id: string
  readonly sessionId?: string
  readonly question: string
  readonly status: 'SUCCEEDED' | 'CLARIFY' | 'BLOCKED' | 'FAILED' | string
  readonly blockReason: string
  readonly resolvedTime?: Record<string, unknown>
  readonly queryDsl?: Record<string, unknown>
  readonly compiledSql: string
  readonly sqlFingerprint: string
  readonly dataScopeSummary: string
  readonly rowCount: number
  readonly latencyMs: number
  readonly chartSpec: AskChartSpec
  readonly rows: readonly Record<string, unknown>[]
  readonly answerSummary: string
  readonly clarifyOptions: readonly AskClarifyOption[]
  readonly feedback: string
  readonly createdAt: string
}

export interface AskSessionSummary {
  readonly id: string
  readonly title: string
  readonly domainFilter: string
  readonly lastAskedAt: string
}

export interface AskSessionDetail extends AskSessionSummary {
  readonly records: readonly AskRecordItem[]
}

export interface AskEvalCaseItem {
  readonly id: string
  readonly caseCode: string
  readonly domainName: string
  readonly question: string
  readonly expectedDataset: string
  readonly expectedMetric: string
  readonly expectedStatus: string
  readonly lastRunPassed: boolean | null
  readonly lastActualMetric: string
  readonly lastActualStatus: string
  readonly lastLatencyMs: number | null
  readonly lastRunAt: string | null
}

export interface AskEvalSuiteResponse {
  readonly items: readonly AskEvalCaseItem[]
  readonly total: number
  readonly ranCount: number
  readonly passedCount: number
  readonly accuracyPct: number
  readonly p95LatencyMs: number
}

export interface AskAuditRecordItem {
  readonly id: string
  readonly sessionId: string
  readonly actor: string
  readonly question: string
  readonly status: string
  readonly blockReason: string
  readonly compiledSql: string
  readonly sqlFingerprint: string
  readonly dataScopeSummary: string
  readonly rowCount: number
  readonly latencyMs: number
  readonly answerSummary: string
  readonly feedback: string
  readonly createdAt: string
}

export interface TenantOverviewResponse {
  readonly tenantId: number
  readonly tenantCode: string
  readonly startDate: string
  readonly endDate: string
  readonly kpis: Record<string, number | string>
  readonly dailySeries: readonly Record<string, unknown>[]
  readonly latencyMs: number
}

const BASE = '/api/v1/yuheng/admin/lakehouse'

const buildQuery = (params: Record<string, string | number | undefined>) => {
  const sp = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') {
      sp.set(k, String(v))
    }
  }
  const s = sp.toString()
  return s ? `?${s}` : ''
}

export const lakehouseApi = {
  getOverview: (days = 30) =>
    apiRequest<TenantOverviewResponse>(`${BASE}/overview${buildQuery({days})}`),

  listDatasources: () =>
    apiRequest<{items: readonly LakehouseDatasourceItem[]; total: number}>(`${BASE}/datasources`),

  probeDatasources: () =>
    apiRequest<{items: readonly LakehouseDatasourceItem[]; total: number}>(`${BASE}/datasources/probe`, {
      method: 'POST',
    }),

  listCatalogTables: (params: {layer?: string; domain?: string; keyword?: string; page?: number; pageSize?: number} = {}) =>
    apiRequest<{items: readonly CatalogTableItem[]; total: number; page: number; pageSize: number}>(
      `${BASE}/catalog/tables${buildQuery(params)}`,
    ),

  syncCatalog: () =>
    apiRequest<{syncedTables: number; discoveredColumns: number}>(`${BASE}/catalog/sync`, {method: 'POST'}),

  getCatalogTable: (tableId: string) =>
    apiRequest<CatalogTableItem>(`${BASE}/catalog/tables/${encodeURIComponent(tableId)}`),

  updateCatalogTable: (tableId: string, body: {description: string; sensitivityLevel: string}) =>
    apiRequest<CatalogTableItem>(`${BASE}/catalog/tables/${encodeURIComponent(tableId)}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  previewCatalogTable: (tableId: string) =>
    apiRequest<CatalogPreviewResult>(`${BASE}/catalog/tables/${encodeURIComponent(tableId)}/preview`),

  listDatasets: (params: {domain?: string; keyword?: string} = {}) =>
    apiRequest<{items: readonly SemanticDatasetItem[]; total: number}>(`${BASE}/datasets${buildQuery(params)}`),

  createDataset: (body: Record<string, unknown>) =>
    apiRequest<{id: string; code: string; status: string}>(`${BASE}/datasets`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateDataset: (datasetId: string, body: Record<string, unknown>) =>
    apiRequest<{id: string; code: string; status: string}>(`${BASE}/datasets/${encodeURIComponent(datasetId)}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  listMetrics: (params: {domain?: string; status?: string; keyword?: string; page?: number; pageSize?: number} = {}) =>
    apiRequest<{items: readonly SemanticMetricItem[]; total: number; page: number; pageSize: number}>(
      `${BASE}/metrics${buildQuery(params)}`,
    ),

  createMetric: (body: Record<string, unknown>) =>
    apiRequest<{id: string; code: string; status: string}>(`${BASE}/metrics`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateMetric: (metricId: string, body: Record<string, unknown>) =>
    apiRequest<{id: string; code: string; status: string}>(`${BASE}/metrics/${encodeURIComponent(metricId)}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  publishMetric: (metricId: string) =>
    apiRequest<{id: string; code: string; status: string; publishedVersion: number}>(
      `${BASE}/metrics/${encodeURIComponent(metricId)}/publish`,
      {method: 'POST'},
    ),

  trialMetric: (metricId: string, body: {timeRange?: string; timeGrain?: string; dimensions?: readonly string[]} = {}) =>
    apiRequest<MetricTrialResult>(`${BASE}/metrics/${encodeURIComponent(metricId)}/trial`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  listTerms: (params: {domain?: string; keyword?: string; page?: number; pageSize?: number} = {}) =>
    apiRequest<{items: readonly BusinessTermItem[]; total: number; page: number; pageSize: number}>(
      `${BASE}/terms${buildQuery(params)}`,
    ),

  createTerm: (body: Record<string, unknown>) =>
    apiRequest<{id: string; term: string}>(`${BASE}/terms`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateTerm: (termId: string, body: Record<string, unknown>) =>
    apiRequest<{id: string; term: string}>(`${BASE}/terms/${encodeURIComponent(termId)}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  deleteTerm: (termId: string) =>
    apiRequest<{deleted: boolean}>(`${BASE}/terms/${encodeURIComponent(termId)}`, {method: 'DELETE'}),

  listAskSessions: () =>
    apiRequest<{items: readonly AskSessionSummary[]; total: number}>(`${BASE}/ask/sessions`),

  getAskSession: (sessionId: string) =>
    apiRequest<AskSessionDetail>(`${BASE}/ask/sessions/${encodeURIComponent(sessionId)}`),

  askQuestion: (body: {
    question: string
    sessionId?: string | null
    domainFilter?: string
    selectedMetricCode?: string
    queryDsl?: Record<string, unknown>
  }) =>
    apiRequest<AskRecordItem>(`${BASE}/ask/query`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  submitAskFeedback: (recordId: string, feedback: 'UP' | 'DOWN' | 'NONE') =>
    apiRequest<{id: string; feedback: string}>(`${BASE}/ask/records/${encodeURIComponent(recordId)}/feedback`, {
      method: 'POST',
      body: JSON.stringify({feedback}),
    }),

  listEvalCases: () =>
    apiRequest<AskEvalSuiteResponse>(`${BASE}/ask/eval/cases`),

  runEvalSuite: () =>
    apiRequest<AskEvalSuiteResponse>(`${BASE}/ask/eval/run`, {method: 'POST'}),

  listAuditRecords: (params: {status?: string; keyword?: string; page?: number; pageSize?: number} = {}) =>
    apiRequest<{items: readonly AskAuditRecordItem[]; total: number; page: number; pageSize: number}>(
      `${BASE}/ask/audit${buildQuery(params)}`,
    ),
}
