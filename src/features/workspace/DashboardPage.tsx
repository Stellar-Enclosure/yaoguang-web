import {
  BookOutlined,
  CheckCircleOutlined,
  DatabaseOutlined,
  FileTextOutlined,
  FolderOpenOutlined,
  ReloadOutlined,
  RightOutlined,
  TagsOutlined,
} from '@ant-design/icons'
import { DashboardLoading, useEmbeddedWorkbench } from '@stellar-enclosure/stellar-enclosure-web-shared'
import { useQuery } from '@tanstack/react-query'
import {
  Alert,
  Button,
  Card,
  Col,
  Empty,
  Progress,
  Row,
  Segmented,
  Space,
  Statistic,
  Table,
  Tag,
  Typography,
} from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  workspaceApi,
  type GlobalJobItem,
  type WorkspaceKnowledgeBase,
} from '../../api/workspace'
import { useYaoguangPageI18n } from '../../i18n/tianshuI18n'

const DASHBOARD_FALLBACK = {
  'zh-CN': {
    scopeAll: '全部范围',
    scopePrivate: '租户私有',
    scopePublic: '平台公共',
    refresh: '刷新',
    retry: '重试',
    viewAll: '查看全部',
    noData: '暂无数据',
    loadFailed: '知识库总览报表加载失败',
    kpiKbs: '知识库',
    kpiKbsSub: '私有 / 公共',
    kpiDocs: '文档总数',
    kpiDocsSub: '平均每库',
    kpiChunks: '向量分片',
    kpiChunksSub: '平均每文档',
    kpiFolders: '目录 / 素材',
    kpiFoldersSub: '多模态素材',
    kpiCategories: '知识分类',
    kpiCategoriesSub: '已启用',
    kpiJobs: '索引成功率',
    kpiJobsSub: '失败任务',
    chartScaleTitle: '知识库资产规模 Top 8',
    metricDocs: '文档数',
    metricChunks: '分片数',
    metricFolders: '目录数',
    chartBreakdownTitle: '知识与索引结构分布',
    dimJobs: '索引任务',
    dimVisibility: '可见性',
    dimChunking: '分片策略',
    centerJobs: '采样任务',
    centerKbs: '知识库',
    categoryRankTitle: '知识分类文档覆盖 Top 8',
    recentJobsTitle: '近期索引任务状态',
    kbTableTitle: '知识库资产明细',
    colKbName: '知识库',
    colScope: '范围',
    colVisibility: '可见性',
    colDocs: '文档',
    colChunks: '分片',
    colModels: '对话 / 向量模型',
    colJobStatus: '状态',
    colJobStage: '阶段',
    colJobAttempt: '重试',
    statusSucceeded: '成功',
    statusRunning: '运行中',
    statusPending: '排队中',
    statusFailed: '失败',
    visPrivate: '仅成员',
    visTenant: '租户公开',
    visRestricted: '受限授权',
    modelsTag: '可用模型',
  },
  'en-US': {
    scopeAll: 'All Scopes',
    scopePrivate: 'Tenant Private',
    scopePublic: 'Platform Public',
    refresh: 'Refresh',
    retry: 'Retry',
    viewAll: 'View All',
    noData: 'No data',
    loadFailed: 'Failed to load knowledge overview report',
    kpiKbs: 'Knowledge Bases',
    kpiKbsSub: 'Private / Public',
    kpiDocs: 'Documents',
    kpiDocsSub: 'Avg / KB',
    kpiChunks: 'Vector Chunks',
    kpiChunksSub: 'Avg / Doc',
    kpiFolders: 'Folders / Assets',
    kpiFoldersSub: 'Media assets',
    kpiCategories: 'Categories',
    kpiCategoriesSub: 'Active',
    kpiJobs: 'Index Success Rate',
    kpiJobsSub: 'Failed jobs',
    chartScaleTitle: 'Top 8 Knowledge Bases by Scale',
    metricDocs: 'Docs',
    metricChunks: 'Chunks',
    metricFolders: 'Folders',
    chartBreakdownTitle: 'Knowledge & Indexing Breakdown',
    dimJobs: 'Index Jobs',
    dimVisibility: 'Visibility',
    dimChunking: 'Chunking',
    centerJobs: 'Sampled Jobs',
    centerKbs: 'KBs',
    categoryRankTitle: 'Top 8 Categories by Documents',
    recentJobsTitle: 'Recent Indexing Jobs',
    kbTableTitle: 'Knowledge Base Inventory',
    colKbName: 'Knowledge Base',
    colScope: 'Scope',
    colVisibility: 'Visibility',
    colDocs: 'Docs',
    colChunks: 'Chunks',
    colModels: 'Chat / Embedding Models',
    colJobStatus: 'Status',
    colJobStage: 'Stage',
    colJobAttempt: 'Attempt',
    statusSucceeded: 'Succeeded',
    statusRunning: 'Running',
    statusPending: 'Pending',
    statusFailed: 'Failed',
    visPrivate: 'Private',
    visTenant: 'Tenant Public',
    visRestricted: 'Restricted',
    modelsTag: 'Models',
  },
} as const

interface DonutSlice {
  readonly key: string
  readonly label: string
  readonly value: number
  readonly color: string
}

const PALETTE = ['#1677ff', '#722ed1', '#13c2c2', '#52c41a', '#fa8c16', '#eb2f96'] as const

function SvgDonutChart({
  ariaLabel,
  centerLabel,
  centerValue,
  slices,
  emptyLabel,
}: {
  ariaLabel: string
  centerLabel: string
  centerValue: number
  slices: readonly DonutSlice[]
  emptyLabel: string
}) {
  const nonZero = slices.filter((s) => s.value > 0)
  const total = nonZero.reduce((sum, item) => sum + item.value, 0)
  if (total === 0) {
    return (
      <div style={{ height: 184, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={emptyLabel} />
      </div>
    )
  }
  const radius = 50
  const circumference = 2 * Math.PI * radius
  const segments = nonZero.reduce<
    Array<{ readonly slice: DonutSlice; readonly dash: number; readonly offset: number; readonly nextCum: number }>
  >((acc, slice) => {
    const prevCum = acc.length > 0 ? acc[acc.length - 1]!.nextCum : 0
    const fraction = slice.value / total
    acc.push({
      slice,
      dash: fraction * circumference,
      offset: -prevCum * circumference,
      nextCum: prevCum + fraction,
    })
    return acc
  }, [])

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap', minHeight: 184 }}>
      <svg width={136} height={136} viewBox="0 0 136 136" role="img" aria-label={ariaLabel}>
        <circle cx={68} cy={68} r={radius} fill="none" stroke="#f0f0f0" strokeWidth={18} />
        {segments.map(({ slice, dash, offset }) => (
          <circle
            key={slice.key}
            cx={68}
            cy={68}
            r={radius}
            fill="none"
            stroke={slice.color}
            strokeWidth={18}
            strokeDasharray={`${dash} ${circumference - dash}`}
            strokeDashoffset={offset}
            transform="rotate(-90 68 68)"
          >
            <title>{`${slice.label}: ${slice.value}`}</title>
          </circle>
        ))}
        <text x={68} y={64} textAnchor="middle" style={{ fontSize: 22, fontWeight: 700, fill: '#1f2937' }}>
          {centerValue}
        </text>
        <text x={68} y={83} textAnchor="middle" style={{ fontSize: 11, fill: '#6b7280' }}>
          {centerLabel}
        </text>
      </svg>

      <div style={{ flex: 1, minWidth: 150 }}>
        {slices.map((slice) => {
          const pct = total > 0 ? Math.round((slice.value * 100) / total) : 0
          return (
            <div
              key={slice.key}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 8,
                fontSize: 13,
              }}
            >
              <Space size={8}>
                <span
                  style={{
                    display: 'inline-block',
                    width: 10,
                    height: 10,
                    borderRadius: '50%',
                    background: slice.color,
                  }}
                />
                <Typography.Text>{slice.label}</Typography.Text>
              </Space>
              <Space size={6}>
                <Typography.Text strong>{slice.value}</Typography.Text>
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                  {`(${pct}%)`}
                </Typography.Text>
              </Space>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function DashboardPage() {
  const { t } = useYaoguangPageI18n('dashboard', DASHBOARD_FALLBACK)
  const { embedded, requestNavigation } = useEmbeddedWorkbench()
  const navigate = useNavigate()
  const openRoute = (target: string) => {
    const qIndex = target.indexOf('?')
    const path = qIndex >= 0 ? target.slice(0, qIndex) : target
    const search = qIndex >= 0 ? target.slice(qIndex) : ''
    if (embedded) {
      requestNavigation('push', { path, search })
      return
    }
    navigate(target)
  }
  const [scopeFilter, setScopeFilter] = useState<'ALL' | 'TENANT_PRIVATE' | 'PLATFORM_PUBLIC'>('ALL')
  const [scaleMetric, setScaleMetric] = useState<'docs' | 'chunks' | 'folders'>('docs')
  const [breakdownDim, setBreakdownDim] = useState<'jobs' | 'visibility' | 'chunking'>('jobs')

  const kbsQ = useQuery({
    queryKey: ['yaoguang', 'dashboard', 'kbs'],
    queryFn: ({ signal }) => workspaceApi.listKnowledgeBases(undefined, signal),
  })

  const categoriesQ = useQuery({
    queryKey: ['yaoguang', 'dashboard', 'categories'],
    queryFn: ({ signal }) => workspaceApi.listCategories(signal),
    retry: false,
  })

  const jobsQ = useQuery({
    queryKey: ['yaoguang', 'dashboard', 'jobs'],
    queryFn: ({ signal }) => workspaceApi.listGlobalJobs({ page: 1, size: 100 }, signal),
    retry: false,
  })

  const modelsQ = useQuery({
    queryKey: ['yaoguang', 'dashboard', 'models'],
    queryFn: ({ signal }) => workspaceApi.models(signal),
    retry: false,
  })

  const allKbs = useMemo(() => kbsQ.data?.items ?? [], [kbsQ.data?.items])
  const kbs = useMemo(
    () =>
      scopeFilter === 'ALL'
        ? allKbs
        : allKbs.filter((kb) =>
            scopeFilter === 'PLATFORM_PUBLIC'
              ? kb.kbScope === 'PLATFORM_PUBLIC' || kb.officialPublic
              : kb.kbScope !== 'PLATFORM_PUBLIC' && !kb.officialPublic,
          ),
    [allKbs, scopeFilter],
  )
  const categories = useMemo(() => categoriesQ.data?.items ?? [], [categoriesQ.data?.items])
  const jobs = useMemo(() => jobsQ.data?.items ?? [], [jobsQ.data?.items])
  const models = useMemo(() => modelsQ.data?.items ?? [], [modelsQ.data?.items])

  const privateKbsCount = useMemo(
    () => allKbs.filter((kb) => kb.kbScope !== 'PLATFORM_PUBLIC' && !kb.officialPublic).length,
    [allKbs],
  )
  const publicKbsCount = allKbs.length - privateKbsCount

  const totalDocs = useMemo(() => kbs.reduce((sum, kb) => sum + (kb.documentCount ?? 0), 0), [kbs])
  const totalChunks = useMemo(() => kbs.reduce((sum, kb) => sum + (kb.chunkCount ?? 0), 0), [kbs])
  const totalFolders = useMemo(() => kbs.reduce((sum, kb) => sum + (kb.folderCount ?? 0), 0), [kbs])
  const totalAssets = useMemo(() => kbs.reduce((sum, kb) => sum + (kb.assetCount ?? 0), 0), [kbs])
  const activeCategories = useMemo(
    () => categories.filter((c) => c.status === 'ACTIVE').length,
    [categories],
  )

  const jobCounts = useMemo(() => {
    let succeeded = 0
    let running = 0
    let pending = 0
    let failed = 0
    for (const job of jobs) {
      const st = (job.status || '').toUpperCase()
      if (st === 'SUCCEEDED' || st === 'COMPLETED' || st === 'DONE') succeeded += 1
      else if (st === 'FAILED' || st === 'ERROR' || st === 'DEAD') failed += 1
      else if (st === 'RUNNING' || st === 'PROCESSING' || st === 'IN_PROGRESS') running += 1
      else pending += 1
    }
    return { succeeded, running, pending, failed }
  }, [jobs])

  const finishedJobs = jobCounts.succeeded + jobCounts.failed
  const jobSuccessRate =
    finishedJobs > 0 ? Math.round((jobCounts.succeeded * 1000) / finishedJobs) / 10 : 100

  const topKbs = useMemo(() => {
    const valueOf = (kb: WorkspaceKnowledgeBase) =>
      scaleMetric === 'docs'
        ? kb.documentCount ?? 0
        : scaleMetric === 'chunks'
          ? kb.chunkCount ?? 0
          : kb.folderCount ?? 0
    return [...kbs]
      .sort((a, b) => valueOf(b) - valueOf(a))
      .slice(0, 8)
      .map((kb) => ({ kb, value: valueOf(kb) }))
  }, [kbs, scaleMetric])

  const maxKbScale = useMemo(() => Math.max(1, ...topKbs.map((item) => item.value)), [topKbs])

  const breakdownConfig = useMemo<{
    readonly centerLabel: string
    readonly centerValue: number
    readonly slices: readonly DonutSlice[]
  }>(() => {
    if (breakdownDim === 'jobs') {
      return {
        centerLabel: t('centerJobs'),
        centerValue: jobs.length,
        slices: [
          { key: 'ok', label: t('statusSucceeded'), value: jobCounts.succeeded, color: '#52c41a' },
          { key: 'run', label: t('statusRunning'), value: jobCounts.running, color: '#1677ff' },
          { key: 'pend', label: t('statusPending'), value: jobCounts.pending, color: '#fa8c16' },
          { key: 'fail', label: t('statusFailed'), value: jobCounts.failed, color: '#ff4d4f' },
        ],
      }
    }
    if (breakdownDim === 'visibility') {
      const visPrivate = kbs.filter((kb) => kb.visibility === 'PRIVATE').length
      const visTenant = kbs.filter((kb) => kb.visibility === 'PUBLIC_TENANT').length
      const visRestricted = kbs.filter((kb) => kb.visibility === 'RESTRICTED').length
      return {
        centerLabel: t('centerKbs'),
        centerValue: kbs.length,
        slices: [
          { key: 'tenant', label: t('visTenant'), value: visTenant, color: '#1677ff' },
          { key: 'restricted', label: t('visRestricted'), value: visRestricted, color: '#722ed1' },
          { key: 'private', label: t('visPrivate'), value: visPrivate, color: '#13c2c2' },
        ],
      }
    }
    const strategyMap = new Map<string, number>()
    for (const kb of kbs) {
      const key = kb.chunkStrategy || 'AUTO'
      strategyMap.set(key, (strategyMap.get(key) ?? 0) + 1)
    }
    const slices: DonutSlice[] = Array.from(strategyMap.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([strategy, count], idx) => ({
        key: strategy,
        label: strategy,
        value: count,
        color: PALETTE[idx % PALETTE.length],
      }))
    return {
      centerLabel: t('centerKbs'),
      centerValue: kbs.length,
      slices,
    }
  }, [breakdownDim, jobCounts, jobs.length, kbs, t])

  const topCategories = useMemo(
    () => [...categories].sort((a, b) => (b.documentCount ?? 0) - (a.documentCount ?? 0)).slice(0, 8),
    [categories],
  )
  const maxCatDocs = useMemo(
    () => Math.max(1, ...topCategories.map((c) => c.documentCount ?? 0)),
    [topCategories],
  )

  const handleRefresh = () => {
    void Promise.all([
      kbsQ.refetch(),
      categoriesQ.refetch(),
      jobsQ.refetch(),
      modelsQ.refetch(),
    ])
  }

  const isFetching = kbsQ.isFetching || categoriesQ.isFetching || jobsQ.isFetching || modelsQ.isFetching

  const jobColumns: ColumnsType<GlobalJobItem> = [
    {
      title: t('colKbName'),
      dataIndex: 'kbName',
      key: 'kbName',
      ellipsis: true,
      render: (val: string, row) => {
        const target = `/knowledge/${encodeURIComponent(row.kbId)}`
        return (
          <Link
            to={target}
            onClick={(e) => {
              if (embedded) {
                e.preventDefault()
                openRoute(target)
              }
            }}
          >
            {val || row.kbId}
          </Link>
        )
      },
    },
    {
      title: t('colJobStage'),
      dataIndex: 'stage',
      key: 'stage',
      width: 110,
      render: (stage: string, row) => <Tag color="geekblue">{stage || row.type}</Tag>,
    },
    {
      title: t('colJobStatus'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status: string) => {
        const up = (status || '').toUpperCase()
        const color =
          up === 'SUCCEEDED' || up === 'COMPLETED'
            ? 'success'
            : up === 'FAILED' || up === 'ERROR'
              ? 'error'
              : 'processing'
        return <Tag color={color}>{status}</Tag>
      },
    },
    {
      title: t('colJobAttempt'),
      dataIndex: 'attempt',
      key: 'attempt',
      width: 66,
      align: 'right',
    },
  ]

  const kbColumns: ColumnsType<WorkspaceKnowledgeBase> = [
    {
      title: t('colKbName'),
      dataIndex: 'name',
      key: 'name',
      width: 220,
      render: (name: string, kb) => {
        const target = `/knowledge/${encodeURIComponent(kb.id)}`
        return (
          <Link
            to={target}
            onClick={(e) => {
              if (embedded) {
                e.preventDefault()
                openRoute(target)
              }
            }}
          >
            <Typography.Text strong style={{ color: '#1677ff' }}>
              {name}
            </Typography.Text>
          </Link>
        )
      },
    },
    {
      title: t('colScope'),
      key: 'scope',
      width: 115,
      render: (_, kb) =>
        kb.kbScope === 'PLATFORM_PUBLIC' || kb.officialPublic ? (
          <Tag color="purple">{t('scopePublic')}</Tag>
        ) : (
          <Tag color="blue">{t('scopePrivate')}</Tag>
        ),
    },
    {
      title: t('colVisibility'),
      dataIndex: 'visibility',
      key: 'visibility',
      width: 115,
      render: (vis: string) => (
        <Tag color={vis === 'PUBLIC_TENANT' ? 'green' : vis === 'RESTRICTED' ? 'gold' : 'default'}>
          {vis === 'PUBLIC_TENANT'
            ? t('visTenant')
            : vis === 'RESTRICTED'
              ? t('visRestricted')
              : t('visPrivate')}
        </Tag>
      ),
    },
    {
      title: t('colDocs'),
      dataIndex: 'documentCount',
      key: 'documentCount',
      width: 84,
      align: 'right',
      render: (v: number) => <Typography.Text strong>{(v ?? 0).toLocaleString()}</Typography.Text>,
    },
    {
      title: t('colChunks'),
      dataIndex: 'chunkCount',
      key: 'chunkCount',
      width: 96,
      align: 'right',
      render: (v: number) => (v ?? 0).toLocaleString(),
    },
    {
      title: t('colModels'),
      key: 'models',
      ellipsis: true,
      render: (_, kb) => (
        <Space size={4} wrap>
          {kb.chatModel && <Tag style={{ margin: 0 }}>{kb.chatModel}</Tag>}
          {kb.embeddingModel && <Tag color="cyan" style={{ margin: 0 }}>{kb.embeddingModel}</Tag>}
        </Space>
      ),
    },
  ]

  return (
    <section
      data-testid="yaoguang-dashboard-page"
      style={{
        flex: '1 1 0%',
        width: '100%',
        height: '100%',
        minHeight: 0,
        overflowY: 'auto',
        paddingBottom: 16,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 10,
          marginBottom: 12,
        }}
      >
        <Space wrap size={8}>
          <Segmented<'ALL' | 'TENANT_PRIVATE' | 'PLATFORM_PUBLIC'>
            value={scopeFilter}
            onChange={setScopeFilter}
            options={[
              { value: 'ALL', label: t('scopeAll') },
              { value: 'TENANT_PRIVATE', label: t('scopePrivate') },
              { value: 'PLATFORM_PUBLIC', label: t('scopePublic') },
            ]}
          />
          <Tag color="geekblue">
            {t('modelsTag')}: {models.length}
          </Tag>
        </Space>
        <Button icon={<ReloadOutlined />} loading={isFetching} onClick={handleRefresh}>
          {t('refresh')}
        </Button>
      </div>

      {kbsQ.error && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 12 }}
          title={t('loadFailed')}
          description={kbsQ.error instanceof Error ? kbsQ.error.message : String(kbsQ.error)}
          action={
            <Button size="small" onClick={handleRefresh}>
              {t('retry')}
            </Button>
          }
        />
      )}

      <DashboardLoading
        loading={kbsQ.isLoading && !kbsQ.data}
        refreshing={isFetching && Boolean(kbsQ.data)}
        kpiCount={6}
        chartColumns={[14, 10]}
        tableColumns={[12, 12]}
      >
        <>
          <Row gutter={[12, 12]} style={{ marginBottom: 12 }}>
            <Col xs={12} sm={8} lg={4}>
              <Card
                size="small"
                extra={
                  <Button type="link" size="small" style={{ padding: 0 }} onClick={() => openRoute('/knowledge')}>
                    <RightOutlined />
                  </Button>
                }
                title={
                  <Space size={6}>
                    <BookOutlined style={{ color: '#1677ff' }} />
                    <span>{t('kpiKbs')}</span>
                  </Space>
                }
              >
                <Statistic value={kbs.length} />
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                  {t('kpiKbsSub')}: {privateKbsCount}/{publicKbsCount}
                </Typography.Text>
              </Card>
            </Col>

            <Col xs={12} sm={8} lg={4}>
              <Card
                size="small"
                extra={
                  <Button type="link" size="small" style={{ padding: 0 }} onClick={() => openRoute('/knowledge')}>
                    <RightOutlined />
                  </Button>
                }
                title={
                  <Space size={6}>
                    <FileTextOutlined style={{ color: '#4f46e5' }} />
                    <span>{t('kpiDocs')}</span>
                  </Space>
                }
              >
                <Statistic value={totalDocs} />
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                  {t('kpiDocsSub')}: {kbs.length > 0 ? Math.round(totalDocs / kbs.length) : 0}
                </Typography.Text>
              </Card>
            </Col>

            <Col xs={12} sm={8} lg={4}>
              <Card
                size="small"
                extra={
                  <Button type="link" size="small" style={{ padding: 0 }} onClick={() => openRoute('/retrieval')}>
                    <RightOutlined />
                  </Button>
                }
                title={
                  <Space size={6}>
                    <DatabaseOutlined style={{ color: '#722ed1' }} />
                    <span>{t('kpiChunks')}</span>
                  </Space>
                }
              >
                <Statistic value={totalChunks} />
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                  {t('kpiChunksSub')}: {totalDocs > 0 ? Math.round(totalChunks / totalDocs) : 0}
                </Typography.Text>
              </Card>
            </Col>

            <Col xs={12} sm={8} lg={4}>
              <Card
                size="small"
                extra={
                  <Button type="link" size="small" style={{ padding: 0 }} onClick={() => openRoute('/wiki')}>
                    <RightOutlined />
                  </Button>
                }
                title={
                  <Space size={6}>
                    <FolderOpenOutlined style={{ color: '#13c2c2' }} />
                    <span>{t('kpiFolders')}</span>
                  </Space>
                }
              >
                <Statistic value={totalFolders} suffix={`/ ${totalAssets}`} />
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                  {t('kpiFoldersSub')}: {totalAssets}
                </Typography.Text>
              </Card>
            </Col>

            <Col xs={12} sm={8} lg={4}>
              <Card
                size="small"
                extra={
                  <Button type="link" size="small" style={{ padding: 0 }} onClick={() => openRoute('/categories')}>
                    <RightOutlined />
                  </Button>
                }
                title={
                  <Space size={6}>
                    <TagsOutlined style={{ color: '#fa8c16' }} />
                    <span>{t('kpiCategories')}</span>
                  </Space>
                }
              >
                <Statistic value={categories.length} />
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                  {t('kpiCategoriesSub')}: {activeCategories}
                </Typography.Text>
              </Card>
            </Col>

            <Col xs={12} sm={8} lg={4}>
              <Card
                size="small"
                extra={
                  <Button type="link" size="small" style={{ padding: 0 }} onClick={() => openRoute('/jobs')}>
                    <RightOutlined />
                  </Button>
                }
                title={
                  <Space size={6}>
                    <CheckCircleOutlined style={{ color: jobCounts.failed > 0 ? '#fa8c16' : '#52c41a' }} />
                    <span>{t('kpiJobs')}</span>
                  </Space>
                }
              >
                <Statistic value={jobSuccessRate} suffix="%" />
                <Typography.Text type={jobCounts.failed > 0 ? 'danger' : 'secondary'} style={{ fontSize: 12 }}>
                  {t('kpiJobsSub')}: {jobCounts.failed}
                </Typography.Text>
              </Card>
            </Col>
          </Row>

          <Row gutter={[12, 12]} style={{ marginBottom: 12 }}>
            <Col xs={24} lg={13}>
              <Card
                size="small"
                style={{ height: '100%' }}
                title={t('chartScaleTitle')}
                extra={
                  <Segmented<'docs' | 'chunks' | 'folders'>
                    size="small"
                    value={scaleMetric}
                    onChange={setScaleMetric}
                    options={[
                      { value: 'docs', label: t('metricDocs') },
                      { value: 'chunks', label: t('metricChunks') },
                      { value: 'folders', label: t('metricFolders') },
                    ]}
                  />
                }
              >
                {topKbs.length === 0 ? (
                  <div style={{ height: 184, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('noData')} />
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {topKbs.map(({ kb, value }, idx) => (
                      <div key={kb.id}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 2, gap: 8 }}>
                          <Link
                            to={`/knowledge/${encodeURIComponent(kb.id)}`}
                            onClick={(e) => {
                              if (embedded) {
                                e.preventDefault()
                                openRoute(`/knowledge/${encodeURIComponent(kb.id)}`)
                              }
                            }}
                            style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                          >
                            {kb.name}
                          </Link>
                          <Typography.Text strong>{value.toLocaleString()}</Typography.Text>
                        </div>
                        <Progress
                          percent={Math.round((value * 100) / maxKbScale)}
                          size="small"
                          showInfo={false}
                          strokeColor={PALETTE[idx % PALETTE.length]}
                          style={{ margin: 0 }}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </Col>

            <Col xs={24} lg={11}>
              <Card
                size="small"
                style={{ height: '100%' }}
                title={t('chartBreakdownTitle')}
                extra={
                  <Segmented<'jobs' | 'visibility' | 'chunking'>
                    size="small"
                    value={breakdownDim}
                    onChange={setBreakdownDim}
                    options={[
                      { value: 'jobs', label: t('dimJobs') },
                      { value: 'visibility', label: t('dimVisibility') },
                      { value: 'chunking', label: t('dimChunking') },
                    ]}
                  />
                }
              >
                <SvgDonutChart
                  ariaLabel={t('chartBreakdownTitle')}
                  centerLabel={breakdownConfig.centerLabel}
                  centerValue={breakdownConfig.centerValue}
                  slices={breakdownConfig.slices}
                  emptyLabel={t('noData')}
                />
              </Card>
            </Col>
          </Row>

          <Row gutter={[12, 12]} style={{ marginBottom: 12 }}>
            <Col xs={24} lg={11}>
              <Card
                size="small"
                style={{ height: '100%' }}
                title={t('categoryRankTitle')}
                extra={
                  <Button type="link" size="small" style={{ padding: 0 }} onClick={() => openRoute('/categories')}>
                    {t('viewAll')}
                  </Button>
                }
              >
                {topCategories.length === 0 ? (
                  <div style={{ height: 180, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('noData')} />
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {topCategories.map((cat, idx) => (
                      <div key={cat.id}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 2 }}>
                          <Space size={6}>
                            <Typography.Text>{cat.name}</Typography.Text>
                            <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                              {cat.code}
                            </Typography.Text>
                          </Space>
                          <Typography.Text strong>{(cat.documentCount ?? 0).toLocaleString()}</Typography.Text>
                        </div>
                        <Progress
                          percent={Math.round(((cat.documentCount ?? 0) * 100) / maxCatDocs)}
                          size="small"
                          showInfo={false}
                          strokeColor={PALETTE[(idx + 2) % PALETTE.length]}
                          style={{ margin: 0 }}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </Col>

            <Col xs={24} lg={13}>
              <Card
                size="small"
                style={{ height: '100%' }}
                title={t('recentJobsTitle')}
                extra={
                  <Button type="link" size="small" style={{ padding: 0 }} onClick={() => openRoute('/jobs')}>
                    {t('viewAll')}
                  </Button>
                }
              >
                <Table<GlobalJobItem>
                  rowKey="id"
                  size="small"
                  pagination={false}
                  loading={jobsQ.isLoading}
                  columns={jobColumns}
                  dataSource={jobs.slice(0, 6)}
                  locale={{ emptyText: t('noData') }}
                  scroll={{ x: 'max-content' }}
                />
              </Card>
            </Col>
          </Row>

          <Card
            size="small"
            title={t('kbTableTitle')}
            extra={
              <Button type="link" size="small" style={{ padding: 0 }} onClick={() => openRoute('/knowledge')}>
                {t('viewAll')}
              </Button>
            }
          >
            <Table<WorkspaceKnowledgeBase>
              rowKey="id"
              size="small"
              pagination={{ pageSize: 8, hideOnSinglePage: true }}
              loading={kbsQ.isLoading}
              columns={kbColumns}
              dataSource={kbs}
              locale={{ emptyText: t('noData') }}
              scroll={{ x: 'max-content' }}
            />
          </Card>
        </>
      </DashboardLoading>
    </section>
  )
}
