import {QueryClient, QueryClientProvider} from '@tanstack/react-query'
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react'
import {MemoryRouter} from 'react-router-dom'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'

const authState = vi.hoisted(() => ({codes: ['yuheng:knowledge:read', 'yuheng:knowledge:write']}))
vi.mock('../../auth/AuthContext', async () => {
  const {authorizationFixture} = await import('../../test/permissionFixtures')
  return {useAuth: () => ({authorization: authorizationFixture('yaoguang', authState.codes)})}
})

const mockApi = vi.hoisted(() => ({
  listDatasources: vi.fn(),
  probeDatasources: vi.fn(),
  listCatalogTables: vi.fn(),
  listMetrics: vi.fn(),
  listDatasets: vi.fn(),
  listAskSessions: vi.fn(),
  getAskSession: vi.fn(),
  askQuestion: vi.fn(),
  listEvalCases: vi.fn(),
  runEvalSuite: vi.fn(),
  listAuditRecords: vi.fn(),
}))

vi.mock('../../api/lakehouse', () => ({
  lakehouseApi: mockApi,
}))

import {AskAuditPage} from './AskAuditPage'
import {AskDataWorkspacePage} from './AskDataWorkspacePage'
import {AskEvalPage} from './AskEvalPage'
import {DataCatalogPage} from './DataCatalogPage'
import {DatasourcesPage} from './DatasourcesPage'
import {MetricsPage} from './MetricsPage'

const renderWithProviders = (ui: React.ReactNode) => {
  const client = new QueryClient({defaultOptions: {queries: {retry: false}}})
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('Yaoguang Lakehouse & Intelligent Ask-Data Pages', () => {
  beforeEach(() => {
    authState.codes = ['yuheng:knowledge:read', 'yuheng:knowledge:write']
    vi.stubGlobal('matchMedia', vi.fn().mockImplementation(() => ({
      matches: false,
      media: '',
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })))
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('requires the registered probe action even when the datasource page is granted', async () => {
    authState.codes = ['yaoguang.page.datasources', 'yaoguang:dw:catalog:sync']
    mockApi.listDatasources.mockResolvedValue({items: [], total: 0})
    renderWithProviders(<DatasourcesPage />)
    const probe = (await screen.findByText('连通性探测')).closest('button')!
    expect(probe).toBeDisabled()
    fireEvent.click(probe)
    expect(mockApi.probeDatasources).not.toHaveBeenCalled()
  })

  it('renders DatasourcesPage and runs live connectivity probe', async () => {
    mockApi.listDatasources.mockResolvedValue({
      items: [{
        id: '1',
        code: 'doris-fe-olap',
        name: 'Apache Doris 4.1.5 分析引擎',
        engineType: 'DORIS_MYSQL',
        endpointSummary: 'doris-fe.olap-test.svc.cluster.local:9030',
        catalogName: 'internal / iceberg',
        status: 'ONLINE',
        lastLatencyMs: 4,
        lastCheckedAt: '2026-12-20T08:00:00Z',
      }],
      total: 1,
    })
    mockApi.probeDatasources.mockResolvedValue({
      items: [{
        id: '1',
        code: 'doris-fe-olap',
        name: 'Apache Doris 4.1.5 分析引擎',
        engineType: 'DORIS_MYSQL',
        endpointSummary: 'doris-fe.olap-test.svc.cluster.local:9030',
        catalogName: 'internal / iceberg',
        status: 'ONLINE',
        lastLatencyMs: 2,
        lastCheckedAt: '2026-12-20T08:01:00Z',
      }],
      total: 1,
    })

    renderWithProviders(<DatasourcesPage />)
    expect(await screen.findByText('Apache Doris 4.1.5 分析引擎')).toBeInTheDocument()
    fireEvent.click(screen.getByText('连通性探测'))
    await waitFor(() => expect(mockApi.probeDatasources).toHaveBeenCalledTimes(1))
  })

  it('renders DataCatalogPage and MetricsPage without page subtitle bloat', async () => {
    mockApi.listCatalogTables.mockResolvedValue({
      items: [{
        id: '10',
        catalogName: 'iceberg',
        schemaName: 'public',
        tableName: 'pub_industry_benchmark',
        layer: 'public',
        domainName: '官方公共数据',
        ownerName: '平台治理中心(control)',
        description: '官方 SaaS 行业基准表',
        storageFormat: 'ICEBERG_PARQUET',
        sensitivityLevel: 'L1',
        upstreamRefs: [],
        dbtTestStatus: 'PASS',
        publicTable: true,
        lastSyncedAt: '2026-12-20T08:00:00Z',
      }],
      total: 1,
      page: 1,
      pageSize: 20,
    })
    mockApi.listMetrics.mockResolvedValue({
      items: [{
        id: '20',
        code: 'gw_total_calls',
        name: '网关总调用量',
        aliases: ['API调用次数'],
        domainName: '网关调用域',
        datasetCode: 'ds_gw_api',
        metricType: 'ATOMIC',
        aggExpression: 'COALESCE(SUM(t.total_calls), 0)',
        unit: '次',
        valueFormat: 'INTEGER',
        dimensions: ['dt', 'service_name'],
        description: '玉衡网关 HTTP 请求总数',
        status: 'PUBLISHED',
        publishedVersion: 1,
        publishedAt: '2026-12-20T08:00:00Z',
      }],
      total: 1,
      page: 1,
      pageSize: 20,
    })
    mockApi.listDatasets.mockResolvedValue({items: [], total: 0})

    renderWithProviders(<DataCatalogPage />)
    expect(await screen.findByText('pub_industry_benchmark')).toBeInTheDocument()
    cleanup()

    renderWithProviders(<MetricsPage />)
    expect(await screen.findByText('网关总调用量')).toBeInTheDocument()
  })

  it('executes AskDataWorkspacePage starter question and surfaces sanitized 403 boundary notice without error codes', async () => {
    mockApi.listAskSessions.mockResolvedValue({items: [], total: 0})
    mockApi.getAskSession.mockResolvedValue({
      id: '99',
      title: '近30天按天查看网关总调用量趋势',
      domainFilter: '',
      lastAskedAt: '2026-12-20T08:00:00Z',
      records: [{
        id: '501',
        question: '近30天按天查看网关总调用量趋势',
        status: 'SUCCEEDED',
        blockReason: '',
        compiledSql: 'SELECT t.`dt`, COALESCE(SUM(t.total_calls), 0) AS `gw_total_calls` FROM `iceberg`.`dws`.`dws_gw_api_1d` t WHERE t.`tenant_id` = 2',
        sqlFingerprint: 'abc123def4567890fedcba98',
        dataScopeSummary: 'TENANT_ALL (tenant_id=2)',
        rowCount: 2,
        latencyMs: 14,
        chartSpec: {
          chartType: 'line',
          xField: 'dt',
          yFields: ['gw_total_calls'],
          unit: '次',
          metrics: [{code: 'gw_total_calls', name: '网关总调用量', unit: '次', description: '', version: 1}],
        },
        rows: [
          {dt: '2026-12-19', gw_total_calls: 310},
          {dt: '2026-12-20', gw_total_calls: 420},
        ],
        answerSummary: '近30天共返回 2 条分组结果：网关总调用量累计为 730次。',
        clarifyOptions: [],
        feedback: '',
        createdAt: '2026-12-20T08:00:00Z',
      }],
    })
    mockApi.askQuestion.mockResolvedValueOnce({
      id: '501',
      sessionId: '99',
      question: '近30天按天查看网关总调用量趋势',
      status: 'SUCCEEDED',
      blockReason: '',
      compiledSql: 'SELECT 1',
      sqlFingerprint: 'abc',
      dataScopeSummary: 'TENANT_ALL (tenant_id=2)',
      rowCount: 2,
      latencyMs: 14,
      chartSpec: {chartType: 'line'},
      rows: [],
      answerSummary: '近30天共返回 2 条分组结果：网关总调用量累计为 730次。',
      clarifyOptions: [],
      feedback: '',
      createdAt: '2026-12-20T08:00:00Z',
    })

    renderWithProviders(<AskDataWorkspacePage />)
    const starterBtn = await screen.findByText('近30天按天查看网关总调用量趋势')
    fireEvent.click(starterBtn)
    expect(await screen.findByText(/网关总调用量累计为 730次/)).toBeInTheDocument()
    expect(screen.getByRole('img', {name: 'metric-trend-chart'})).toBeInTheDocument()

    // Simulate 403 cross-tenant interception -> must NOT leak internal error codes!
    mockApi.askQuestion.mockRejectedValueOnce(Object.assign(new Error('LAKEHOUSE_CROSS_TENANT_FORBIDDEN'), {status: 403}))
    fireEvent.change(screen.getByLabelText('问数输入框'), {target: {value: '查询 control 租户调用量'}})
    fireEvent.click(screen.getByText('问数'))
    const alertNode = await screen.findByText(/该请求超出当前租户或组织的数据授权边界/)
    expect(alertNode).toBeInTheDocument()
    expect(screen.queryByText(/LAKEHOUSE_CROSS_TENANT_FORBIDDEN/)).toBeNull()
  })

  it('renders AskEvalPage scorecard and AskAuditPage blocked entries', async () => {
    mockApi.listEvalCases.mockResolvedValue({
      items: [{
        id: '1',
        caseCode: 'EVAL-GW-01',
        domainName: '网关调用域',
        question: '近30天网关总调用量是多少？',
        expectedDataset: 'ds_gw_api',
        expectedMetric: 'gw_total_calls',
        expectedStatus: 'SUCCEEDED',
        lastRunPassed: true,
        lastActualMetric: 'gw_total_calls',
        lastActualStatus: 'SUCCEEDED',
        lastLatencyMs: 9,
        lastRunAt: '2026-12-20T08:00:00Z',
      }],
      total: 1,
      ranCount: 1,
      passedCount: 1,
      accuracyPct: 100,
      p95LatencyMs: 9,
    })
    mockApi.listAuditRecords.mockResolvedValue({
      items: [{
        id: '88',
        sessionId: '12',
        actor: 'test2-user',
        question: '查询 control 租户网关调用量',
        status: 'BLOCKED',
        blockReason: 'CROSS_TENANT_CODE_BLOCKED:control',
        compiledSql: '',
        sqlFingerprint: '',
        dataScopeSummary: 'CROSS_TENANT_DENIED',
        rowCount: 0,
        latencyMs: 2,
        answerSummary: '已被多租户安全策略拦截',
        feedback: '',
        createdAt: '2026-12-20T08:00:00Z',
      }],
      total: 1,
      page: 1,
      pageSize: 20,
    })

    renderWithProviders(<AskEvalPage />)
    expect(await screen.findByText('评测准确率: 100%')).toBeInTheDocument()
    cleanup()

    renderWithProviders(<AskAuditPage />)
    expect(await screen.findByText('BLOCKED')).toBeInTheDocument()
  })
})
