import {
  BookOutlined,
  CheckCircleOutlined,
  DeploymentUnitOutlined,
  DownloadOutlined,
  PlusOutlined,
  ReloadOutlined,
  RobotOutlined,
  SafetyCertificateOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons'
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query'
import {
  DEFAULT_WORKSPACE_PAGE_SIZE,
  DEFAULT_WORKSPACE_PAGE_SIZE_OPTIONS,
  WorkspaceList,
  WorkspaceTable,
  useEmbeddedWorkbench,
} from '@stellar-enclosure/stellar-enclosure-web-shared'
import {
  Alert,
  Badge,
  Button,
  Checkbox,
  Drawer,
  Form,
  Input,
  InputNumber,
  List,
  Modal,
  Select,
  Space,
  Switch,
  Tabs,
  Tag,
  Typography,
  message,
} from 'antd'
import {useMemo, useState} from 'react'
import {Link, useNavigate, useSearchParams} from 'react-router-dom'
import {wikiApi, type EnrichedWikiPageSummary, type WikiIngestResult} from '../../api/wiki'
import {workspaceApi} from '../../api/workspace'
import {useYaoguangPageI18n} from '../../i18n/tianshuI18n'

const PAGE_TYPE_COLORS: Record<string, string> = {
  RULE: 'red',
  ENTITY: 'blue',
  TOPIC: 'cyan',
  SOURCE_SUMMARY: 'geekblue',
  COMPARISON: 'purple',
  SYNTHESIS: 'gold',
}

const WIKI_CENTER_FALLBACK = {
  'zh-CN': {
    pageTitle: '企业 Wiki',
    selectKbPlaceholder: '选择知识库',
    searchPlaceholder: '标题或 slug',
    createBtn: '新建 Wiki',
    compileBtn: '智能编译',
    metaBtn: '元知识与日志',
    lintBtn: '健康巡检',
    exportBtn: 'Agent / 导出',
    refreshBtn: '刷新',
    openGraphBtn: '查看知识图谱',
    badgeOfficialPublic: '[官方公共] ',
    badgeTenant: '[本租户] ',
    emptyNoKb: '暂无可访问的知识库',
    emptyWiki: '暂无 Wiki 页面',
    colTitle: '标题',
    colSlug: '逻辑地址 (slug)',
    colPageType: '页面类型',
    colConfidence: '置信度',
    colLinks: '出链 / 反链',
    colPubStatus: '发布状态',
    colSourceStatus: '来源状态',
    tagSourceStale: '来源已变化',
    tagSourceValid: '来源有效',
    colActions: '操作',
    actionViewEdit: '查看/编辑',
    actionViewOnly: '查看',
    modalCreateTitle: '新建 Wiki 页面',
    createFailed: '新建失败',
    fieldTitleLabel: 'Wiki 标题',
    fieldTitleRequired: '请输入标题',
    fieldTitlePlaceholder: '请输入 Wiki 标题',
    fieldSlugLabel: '逻辑地址 slug（可选）',
    fieldSlugPlaceholder: '例如：release-standard',
    fieldCategoryLabel: '所属分类',
    fieldCategoryPlaceholder: '选择知识分类',
    fieldTagsLabel: '标签',
    fieldTagsPlaceholder: '输入标签按回车',
    fieldMarkdownLabel: 'Markdown 正文（支持 [[slug|标题]] 双向链接）',
    fieldMarkdownPlaceholder: '# 正文标题\n\n关联页面：[[example-slug|示例页]]',
  },
  'en-US': {
    pageTitle: 'Enterprise Wiki',
    selectKbPlaceholder: 'Select knowledge base',
    searchPlaceholder: 'Title or slug',
    createBtn: 'New Wiki',
    compileBtn: 'Smart Compile',
    metaBtn: 'Meta & Logs',
    lintBtn: 'Health Lint',
    exportBtn: 'Agent / Export',
    refreshBtn: 'Refresh',
    openGraphBtn: 'Knowledge Graph',
    badgeOfficialPublic: '[Official Public] ',
    badgeTenant: '[Tenant] ',
    emptyNoKb: 'No accessible knowledge bases',
    emptyWiki: 'No Wiki pages',
    colTitle: 'Title',
    colSlug: 'Slug',
    colPageType: 'Page Type',
    colConfidence: 'Confidence',
    colLinks: 'Out / Back',
    colPubStatus: 'Status',
    colSourceStatus: 'Source Status',
    tagSourceStale: 'Source Changed',
    tagSourceValid: 'Up to Date',
    colActions: 'Actions',
    actionViewEdit: 'View / Edit',
    actionViewOnly: 'View',
    modalCreateTitle: 'New Wiki Page',
    createFailed: 'Creation failed',
    fieldTitleLabel: 'Wiki Title',
    fieldTitleRequired: 'Please enter a title',
    fieldTitlePlaceholder: 'Enter Wiki title',
    fieldSlugLabel: 'Slug (optional)',
    fieldSlugPlaceholder: 'e.g. release-standard',
    fieldCategoryLabel: 'Category',
    fieldCategoryPlaceholder: 'Select category',
    fieldTagsLabel: 'Tags',
    fieldTagsPlaceholder: 'Type tag and press Enter',
    fieldMarkdownLabel: 'Markdown Content (supports [[slug|title]] wikilinks)',
    fieldMarkdownPlaceholder: '# Heading\n\nRelated: [[example-slug|Example]]',
  },
} as const

export const WikiCenterPage = () => {
  const {t, isEn} = useYaoguangPageI18n('wiki_center', WIKI_CENTER_FALLBACK)
  const {embedded} = useEmbeddedWorkbench()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()
  const [selectedKbId, setSelectedKbId] = useState<string | undefined>(searchParams.get('kbId') ?? undefined)
  const [draftSearch, setDraftSearch] = useState('')
  const [search, setSearch] = useState('')
  const [pageTypeFilter, setPageTypeFilter] = useState<string | undefined>()
  const [pageNo, setPageNo] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_WORKSPACE_PAGE_SIZE)

  // Modals & Drawers
  const [createOpen, setCreateOpen] = useState(false)
  const [compileOpen, setCompileOpen] = useState(false)
  const [privacyChecked, setPrivacyChecked] = useState(false)
  const [forceRecompile, setForceRecompile] = useState(false)
  const [focusTopic, setFocusTopic] = useState('')
  const [lastCompileResult, setLastCompileResult] = useState<WikiIngestResult | null>(null)
  const [metaDrawerOpen, setMetaDrawerOpen] = useState(false)
  const [lintDrawerOpen, setLintDrawerOpen] = useState(false)
  const [exportModalOpen, setExportModalOpen] = useState(false)

  const [form] = Form.useForm<{title: string; slug?: string; categoryId?: string; tags?: string[]; markdown?: string}>()
  const [metaForm] = Form.useForm<{
    purposeMarkdown: string
    schemaMarkdown: string
    wikiLang: string
    vectorSearchEnabled: boolean
    contextTokenBudget: number
  }>()

  const kbsQuery = useQuery({
    queryKey: ['workspace', 'kbs'],
    queryFn: ({signal}) => workspaceApi.listKnowledgeBases(undefined, signal),
  })
  const categoriesQuery = useQuery({
    queryKey: ['workspace', 'categories'],
    queryFn: ({signal}) => workspaceApi.listCategories(signal),
  })

  const kbItems = useMemo(() => kbsQuery.data?.items ?? [], [kbsQuery.data])
  const effectiveKb = useMemo(() => {
    if (selectedKbId) {
      const found = kbItems.find((k) => k.id === selectedKbId)
      if (found) return found
    }
    return kbItems[0]
  }, [kbItems, selectedKbId])
  const effectiveKbId = effectiveKb?.id
  const canEditKb = Boolean(
    effectiveKb
    && !effectiveKb.readOnly
    && (effectiveKb.myRole === 'OWNER' || effectiveKb.myRole === 'EDITOR' || effectiveKb.effectiveRole === 'MANAGER' || effectiveKb.effectiveRole === 'EDITOR'),
  )

  const pagesQuery = useQuery({
    queryKey: ['wiki', effectiveKbId, 'pages', {includeDraft: canEditKb, search}],
    queryFn: ({signal}) => wikiApi.pages(effectiveKbId!, {includeDraft: canEditKb, search: search || undefined}, signal),
    enabled: Boolean(effectiveKbId),
  })

  const enrichedQuery = useQuery({
    queryKey: ['wiki', effectiveKbId, 'pages-enriched', {includeDraft: canEditKb}],
    queryFn: ({signal}) => wikiApi.enrichedPages(effectiveKbId!, {includeDraft: canEditKb}, signal),
    enabled: Boolean(effectiveKbId),
    retry: false,
  })

  const metaQuery = useQuery({
    queryKey: ['wiki', effectiveKbId, 'meta'],
    queryFn: ({signal}) => wikiApi.getMeta(effectiveKbId!, signal),
    enabled: Boolean(effectiveKbId && metaDrawerOpen),
    retry: false,
  })

  const lintQuery = useQuery({
    queryKey: ['wiki', effectiveKbId, 'lint'],
    queryFn: ({signal}) => wikiApi.listLintIssues(effectiveKbId!, undefined, signal),
    enabled: Boolean(effectiveKbId && lintDrawerOpen),
    retry: false,
  })

  const bundleQuery = useQuery({
    queryKey: ['wiki', effectiveKbId, 'agent-bundle'],
    queryFn: ({signal}) => wikiApi.exportAgentBundle(effectiveKbId!, 25000, 200, signal),
    enabled: Boolean(effectiveKbId && exportModalOpen),
    retry: false,
  })

  const createWiki = useMutation({
    mutationFn: (values: {title: string; slug?: string; categoryId?: string; tags?: string[]; markdown?: string}) =>
      workspaceApi.createManualWikiPage(effectiveKbId!, values),
    onSuccess: async (created) => {
      setCreateOpen(false)
      form.resetFields()
      await queryClient.invalidateQueries({queryKey: ['wiki', effectiveKbId]})
      navigate(`/knowledge/${effectiveKbId}/wiki/${created.id}`)
    },
  })

  const compileMutation = useMutation({
    mutationFn: () => wikiApi.ingest(effectiveKbId!, {
      forceRecompile,
      focusTopic: focusTopic.trim() || undefined,
    }),
    onSuccess: async (res) => {
      setLastCompileResult(res)
      await queryClient.invalidateQueries({queryKey: ['wiki', effectiveKbId]})
      void message.success(
        res.status === 'SKIPPED_UP_TO_DATE'
          ? (isEn ? 'All sources matched SHA-256 cache (skipped)' : `SHA-256 增量缓存命中，跳过 ${res.pagesSkipped} 份未变化文档`)
          : (isEn ? `Compiled ${res.pagesCreated} created / ${res.pagesUpdated} updated` : `编译完成：新建 ${res.pagesCreated} 页，增量更新 ${res.pagesUpdated} 页`),
      )
    },
  })

  const saveMetaMutation = useMutation({
    mutationFn: (vals: {
      purposeMarkdown: string
      schemaMarkdown: string
      wikiLang: string
      vectorSearchEnabled: boolean
      contextTokenBudget: number
    }) => wikiApi.updateMeta(effectiveKbId!, vals),
    onSuccess: async () => {
      await queryClient.invalidateQueries({queryKey: ['wiki', effectiveKbId, 'meta']})
      void message.success(isEn ? 'Wiki meta saved' : '元知识配置已保存')
    },
  })

  const runLintMutation = useMutation({
    mutationFn: () => wikiApi.runLint(effectiveKbId!),
    onSuccess: async (res) => {
      await queryClient.invalidateQueries({queryKey: ['wiki', effectiveKbId, 'lint']})
      await queryClient.invalidateQueries({queryKey: ['wiki', effectiveKbId, 'meta']})
      void message.success(isEn ? `Checked ${res.checkedPages} pages, found ${res.issuesFound} issues` : `巡检完成：检查 ${res.checkedPages} 页，发现 ${res.issuesFound} 项问题`)
    },
  })

  const updateLintMutation = useMutation({
    mutationFn: ({issueId, status}: {issueId: string; status: 'RESOLVED' | 'IGNORED'}) =>
      wikiApi.updateLintIssue(effectiveKbId!, issueId, status),
    onSuccess: async () => {
      await queryClient.invalidateQueries({queryKey: ['wiki', effectiveKbId, 'lint']})
    },
  })

  const enrichedMap = useMemo(() => {
    const map = new Map<string, EnrichedWikiPageSummary>()
    for (const item of enrichedQuery.data?.items ?? []) {
      map.set(item.id, item)
    }
    return map
  }, [enrichedQuery.data])

  const mergedPages = useMemo(() => {
    const base = pagesQuery.data?.items ?? []
    const rows = base.map((p) => {
      const extra = enrichedMap.get(p.id)
      return {
        ...p,
        pageType: extra?.pageType ?? 'TOPIC',
        confidenceLevel: extra?.confidenceLevel ?? 'EXTRACTED',
        wikilinkCount: extra?.wikilinkCount ?? p.links.length,
        backlinkCount: extra?.backlinkCount ?? 0,
      }
    })
    if (!pageTypeFilter) return rows
    return rows.filter((r) => r.pageType === pageTypeFilter)
  }, [pagesQuery.data, enrichedMap, pageTypeFilter])

  const pagedPages = useMemo(() => {
    const start = (pageNo - 1) * pageSize
    return mergedPages.slice(start, start + pageSize)
  }, [mergedPages, pageNo, pageSize])

  const openLintCount = useMemo(
    () => (lintQuery.data?.items ?? []).filter((i) => i.status === 'OPEN').length,
    [lintQuery.data],
  )

  const applyFilter = () => {
    setSearch(draftSearch.trim())
    setPageNo(1)
  }

  const resetFilter = () => {
    setDraftSearch('')
    setSearch('')
    setPageTypeFilter(undefined)
    setPageNo(1)
  }

  const searchConfig = {
    onSearch: applyFilter,
    onReset: resetFilter,
    loading: pagesQuery.isFetching,
    fields: [
      {
        key: 'kb',
        label: isEn ? 'Knowledge Base' : '知识库',
        control: (
          <Select
            style={{width: '100%'}}
            placeholder={isEn ? 'Select' : '请选择'}
            aria-label={isEn ? 'Knowledge Base' : '知识库'}
            value={effectiveKbId}
            onChange={(v) => {
              setSelectedKbId(v)
              setPageNo(1)
              setSearchParams({kbId: v}, {replace: true})
            }}
            options={kbItems.map((kb) => {
              const prefix = kb.kbScope === 'PLATFORM_PUBLIC' || kb.officialPublic
                ? t('badgeOfficialPublic')
                : t('badgeTenant')
              return {value: kb.id, label: `${prefix}${kb.name}`}
            })}
          />
        ),
      },
      {
        key: 'pageType',
        label: t('colPageType'),
        control: (
          <Select
            allowClear
            style={{width: '100%'}}
            placeholder={isEn ? 'All types' : '全部类型'}
            value={pageTypeFilter}
            onChange={(v) => {
              setPageTypeFilter(v)
              setPageNo(1)
            }}
            options={[
              {value: 'RULE', label: 'RULE（规则规范）'},
              {value: 'ENTITY', label: 'ENTITY（实体页）'},
              {value: 'TOPIC', label: 'TOPIC（主题页）'},
              {value: 'SOURCE_SUMMARY', label: 'SOURCE_SUMMARY（资料摘要）'},
              {value: 'COMPARISON', label: 'COMPARISON（对比分析）'},
              {value: 'SYNTHESIS', label: 'SYNTHESIS（综合沉淀）'},
            ]}
          />
        ),
      },
      {
        key: 'search',
        label: isEn ? 'Keyword' : '关键词',
        control: (
          <Input
            allowClear
            placeholder={t('searchPlaceholder')}
            aria-label={isEn ? 'Keyword' : '关键词'}
            value={draftSearch}
            onChange={(e) => {
              setDraftSearch(e.target.value)
              if (!e.target.value) {
                setSearch('')
                setPageNo(1)
              }
            }}
          />
        ),
      },
    ],
  }

  const actionRow = (
    <Space wrap>
      <Button type="primary" icon={<PlusOutlined />} disabled={!effectiveKbId || !canEditKb} onClick={() => setCreateOpen(true)}>
        {t('createBtn')}
      </Button>
      <Button
        icon={<ThunderboltOutlined />}
        disabled={!effectiveKbId || !canEditKb}
        onClick={() => {
          setLastCompileResult(null)
          setCompileOpen(true)
        }}
      >
        {t('compileBtn')}
      </Button>
      <Button
        icon={<BookOutlined />}
        disabled={!effectiveKbId}
        onClick={() => setMetaDrawerOpen(true)}
      >
        {t('metaBtn')}
      </Button>
      <Badge count={openLintCount} size="small">
        <Button
          icon={<SafetyCertificateOutlined />}
          disabled={!effectiveKbId}
          onClick={() => setLintDrawerOpen(true)}
        >
          {t('lintBtn')}
        </Button>
      </Badge>
      <Button
        icon={<RobotOutlined />}
        disabled={!effectiveKbId}
        onClick={() => setExportModalOpen(true)}
      >
        {t('exportBtn')}
      </Button>
      <Button
        icon={<ReloadOutlined />}
        disabled={!effectiveKbId}
        onClick={() => {
          void pagesQuery.refetch()
          void enrichedQuery.refetch()
        }}
      >
        {t('refreshBtn')}
      </Button>
      <Button
        icon={<DeploymentUnitOutlined />}
        disabled={!effectiveKbId}
        onClick={() => navigate(effectiveKbId ? `/graph?kbId=${encodeURIComponent(effectiveKbId)}` : '/graph')}
      >
        {t('openGraphBtn')}
      </Button>
    </Space>
  )

  return (
    <div style={{flex: '1 1 0%', display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0, gap: 12}}>
      {!embedded && <Typography.Title level={4} style={{marginTop: 0, marginBottom: 0}}>{t('pageTitle')}</Typography.Title>}

      <WorkspaceList
        ariaLabel={t('pageTitle')}
        preserveTableOnEmpty
        search={searchConfig}
        actions={actionRow}
        pageState={{
          loading: kbsQuery.isLoading || (Boolean(effectiveKbId) && pagesQuery.isLoading),
          error: pagesQuery.isError ? pagesQuery.error : null,
          empty: false,
          onRetry: () => void pagesQuery.refetch(),
        }}
        pagination={{
          mode: 'page',
          current: pageNo,
          pageSize,
          total: mergedPages.length,
          showSizeChanger: true,
          pageSizeOptions: DEFAULT_WORKSPACE_PAGE_SIZE_OPTIONS,
          onChange: (p, s) => {
            if (s !== pageSize) {
              setPageSize(s)
              setPageNo(1)
            } else {
              setPageNo(p)
            }
          },
        }}
        table={(
          <WorkspaceTable
            rowKey="id"
            loading={kbsQuery.isLoading || (Boolean(effectiveKbId) && pagesQuery.isLoading)}
            locale={{emptyText: !effectiveKbId ? t('emptyNoKb') : t('emptyWiki')}}
            dataSource={[...pagedPages]}
            columns={[
              {
                title: t('colTitle'),
                dataIndex: 'title',
                fieldType: 'text',
                width: 260,
                render: (v: string, r) => <Link to={`/knowledge/${effectiveKbId}/wiki/${r.id}`}>{v}</Link>,
              },
              {title: t('colSlug'), dataIndex: 'slug', fieldType: 'text', width: 190, mono: true},
              {
                title: t('colPageType'),
                dataIndex: 'pageType',
                fieldType: 'enum',
                width: 135,
                render: (v: string) => <Tag color={PAGE_TYPE_COLORS[v] ?? 'default'} style={{margin: 0}}>{v}</Tag>,
              },
              {
                title: t('colConfidence'),
                dataIndex: 'confidenceLevel',
                fieldType: 'enum',
                width: 115,
                render: (v: string) => <Tag color={v === 'EXTRACTED' ? 'green' : v === 'INFERRED' ? 'blue' : 'orange'} style={{margin: 0}}>{v}</Tag>,
              },
              {
                title: t('colLinks'),
                key: 'links',
                width: 100,
                render: (_, r) => <Typography.Text type="secondary">{r.wikilinkCount} / {r.backlinkCount}</Typography.Text>,
              },
              {
                title: t('colPubStatus'),
                dataIndex: 'publicationStatus',
                fieldType: 'enum',
                filterOptions: [
                  {value: 'PUBLISHED', label: 'PUBLISHED'},
                  {value: 'DRAFT', label: 'DRAFT'},
                ],
                filterValue: (r) => r.publicationStatus ?? 'DRAFT',
                width: 120,
                render: (v: string | null) => <Tag color={v === 'PUBLISHED' ? 'green' : 'default'} style={{margin: 0}}>{v ?? 'DRAFT'}</Tag>,
              },
              {
                title: t('colSourceStatus'),
                dataIndex: 'stale',
                fieldType: 'enum',
                filterOptions: [
                  {value: 'true', label: t('tagSourceStale')},
                  {value: 'false', label: t('tagSourceValid')},
                ],
                filterValue: (r) => String(Boolean(r.stale)),
                width: 120,
                render: (v: boolean) => (v ? <Tag color="orange" style={{margin: 0}}>{t('tagSourceStale')}</Tag> : <Tag color="blue" style={{margin: 0}}>{t('tagSourceValid')}</Tag>),
              },
              {
                title: t('colActions'),
                key: 'actions',
                isAction: true,
                width: 110,
                render: (_, r) => (
                  <Button size="small" type="link" onClick={() => navigate(`/knowledge/${effectiveKbId}/wiki/${r.id}`)}>
                    {canEditKb ? t('actionViewEdit') : t('actionViewOnly')}
                  </Button>
                ),
              },
            ]}
          />
        )}
      />

      {/* 新建手动 Wiki */}
      <Modal
        open={createOpen}
        title={t('modalCreateTitle')}
        width={680}
        onCancel={() => setCreateOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={createWiki.isPending}
        destroyOnHidden
      >
        {createWiki.isError && (
          <Alert type="error" showIcon style={{marginBottom: 12}} title={createWiki.error instanceof Error ? createWiki.error.message : t('createFailed')} />
        )}
        <Form form={form} layout="vertical" onFinish={(values) => createWiki.mutate(values)}>
          <Form.Item name="title" label={t('fieldTitleLabel')} rules={[{required: true, message: t('fieldTitleRequired')}]}>
            <Input placeholder={t('fieldTitlePlaceholder')} maxLength={128} />
          </Form.Item>
          <Space style={{width: '100%'}} wrap>
            <Form.Item name="slug" label={t('fieldSlugLabel')} style={{minWidth: 240}}>
              <Input placeholder={t('fieldSlugPlaceholder')} maxLength={64} />
            </Form.Item>
            <Form.Item name="categoryId" label={t('fieldCategoryLabel')} style={{minWidth: 220}}>
              <Select
                allowClear
                placeholder={t('fieldCategoryPlaceholder')}
                options={(categoriesQuery.data?.items ?? []).map((c) => ({value: c.id, label: c.name}))}
              />
            </Form.Item>
          </Space>
          <Form.Item name="tags" label={t('fieldTagsLabel')}>
            <Select mode="tags" placeholder={t('fieldTagsPlaceholder')} />
          </Form.Item>
          <Form.Item name="markdown" label={t('fieldMarkdownLabel')}>
            <Input.TextArea rows={10} placeholder={t('fieldMarkdownPlaceholder')} />
          </Form.Item>
        </Form>
      </Modal>

      {/* 两步思维链增量编译 Modal（含隐私自查清单） */}
      <Modal
        open={compileOpen}
        title={isEn ? 'Two-Step Incremental Wiki Compilation' : '两步思维链增量编译 (Ingest)'}
        width={620}
        onCancel={() => setCompileOpen(false)}
        okText={isEn ? 'Start Compilation' : '开始编译'}
        okButtonProps={{disabled: !privacyChecked, loading: compileMutation.isPending}}
        onOk={() => compileMutation.mutate()}
      >
        <Space orientation="vertical" size="middle" style={{width: '100%'}}>
          <Alert
            type="warning"
            showIcon
            title={isEn ? 'Privacy Pre-Check Required' : '编译前隐私自查清单'}
            description={
              isEn
                ? 'Confirm source documents contain no phone numbers, ID cards, API keys (sk-...), or plaintext passwords.'
                : '请确认待编译的原始文档中不包含手机号、身份证号、API 密钥（sk-...）或明文密码。编译将先分析实体与论点，再增量合并页面并更新 index / overview / log。'
            }
          />
          <Checkbox checked={privacyChecked} onChange={(e) => setPrivacyChecked(e.target.checked)}>
            {isEn ? 'I confirm the sources have passed privacy self-check' : '已确认素材不含敏感凭据或个人隐私信息'}
          </Checkbox>
          <Input
            placeholder={isEn ? 'Optional focus topic (e.g. Architecture Rules)' : '可选：聚焦编译主题（例如：多租户安全规范）'}
            value={focusTopic}
            onChange={(e) => setFocusTopic(e.target.value)}
          />
          <Space>
            <Switch checked={forceRecompile} onChange={setForceRecompile} />
            <Typography.Text>{isEn ? 'Ignore SHA-256 cache and force recompile' : '忽略 SHA-256 增量缓存，强制重新编译'}</Typography.Text>
          </Space>
          {compileMutation.isError && (
            <Alert
              type="error"
              showIcon
              title={compileMutation.error instanceof Error ? compileMutation.error.message : '编译失败'}
            />
          )}
          {lastCompileResult && (
            <Alert
              type="success"
              showIcon
              title={`状态: ${lastCompileResult.status} · 模式: ${lastCompileResult.compileMode} (${lastCompileResult.latencyMs}ms)`}
              description={`新建 ${lastCompileResult.pagesCreated} 页 · 增量合并 ${lastCompileResult.pagesUpdated} 页 · 缓存跳过 ${lastCompileResult.pagesSkipped} 份`}
            />
          )}
        </Space>
      </Modal>

      {/* 元知识与操作日志 Drawer */}
      <Drawer
        open={metaDrawerOpen}
        onClose={() => setMetaDrawerOpen(false)}
        title={isEn ? 'Wiki Meta-Knowledge & Compile Logs' : '元知识配置 (Purpose / Schema / Index / Log)'}
        size="large"
      >
        {metaQuery.data && (
          <Tabs
            items={[
              {
                key: 'config',
                label: 'Purpose & Schema',
                children: (
                  <Form
                    form={metaForm}
                    layout="vertical"
                    initialValues={{
                      purposeMarkdown: metaQuery.data.purposeMarkdown,
                      schemaMarkdown: metaQuery.data.schemaMarkdown,
                      wikiLang: metaQuery.data.wikiLang,
                      vectorSearchEnabled: metaQuery.data.vectorSearchEnabled,
                      contextTokenBudget: metaQuery.data.contextTokenBudget,
                    }}
                    onFinish={(vals) => saveMetaMutation.mutate(vals)}
                  >
                    <Form.Item name="purposeMarkdown" label="purpose.md（知识库目标与核心问题）">
                      <Input.TextArea rows={5} disabled={!canEditKb} />
                    </Form.Item>
                    <Form.Item name="schemaMarkdown" label="schema.md（页面分类与编译规则）">
                      <Input.TextArea rows={6} disabled={!canEditKb} />
                    </Form.Item>
                    <Space wrap>
                      <Form.Item name="wikiLang" label="编译语言">
                        <Select
                          style={{width: 140}}
                          disabled={!canEditKb}
                          options={[{value: 'zh-CN', label: '中文 (zh-CN)'}, {value: 'en-US', label: 'English (en-US)'}]}
                        />
                      </Form.Item>
                      <Form.Item name="contextTokenBudget" label="检索 Token 预算">
                        <InputNumber min={4000} max={1000000} step={4000} disabled={!canEditKb} />
                      </Form.Item>
                      <Form.Item name="vectorSearchEnabled" label="开启向量语义召回" valuePropName="checked">
                        <Switch disabled={!canEditKb} />
                      </Form.Item>
                    </Space>
                    {canEditKb && (
                      <Button type="primary" htmlType="submit" loading={saveMetaMutation.isPending}>
                        保存元知识配置
                      </Button>
                    )}
                  </Form>
                ),
              },
              {
                key: 'index',
                label: 'Index & Overview',
                children: (
                  <Space orientation="vertical" size="middle" style={{width: '100%'}}>
                    <Typography.Title level={5} style={{margin: 0}}>overview.md</Typography.Title>
                    <Typography.Paragraph style={{whiteSpace: 'pre-wrap', background: '#f8fafc', padding: 12, borderRadius: 8}}>
                      {metaQuery.data.overviewMarkdown || '暂无概要'}
                    </Typography.Paragraph>
                    <Typography.Title level={5} style={{margin: 0}}>index.md</Typography.Title>
                    <Typography.Paragraph style={{whiteSpace: 'pre-wrap', background: '#f8fafc', padding: 12, borderRadius: 8}}>
                      {metaQuery.data.indexMarkdown || '暂无目录'}
                    </Typography.Paragraph>
                  </Space>
                ),
              },
              {
                key: 'logs',
                label: `Log (${metaQuery.data.recentLogs?.length ?? 0})`,
                children: (
                  <List
                    size="small"
                    dataSource={metaQuery.data.recentLogs ?? []}
                    renderItem={(item) => (
                      <List.Item>
                        <Space orientation="vertical" size={2} style={{width: '100%'}}>
                          <Space wrap>
                            <Tag color="blue">{item.operationType}</Tag>
                            <Tag>{item.compileMode}</Tag>
                            <Typography.Text type="secondary">{item.latencyMs}ms · {item.actor}</Typography.Text>
                          </Space>
                          <Typography.Text>{item.summary}</Typography.Text>
                        </Space>
                      </List.Item>
                    )}
                  />
                ),
              },
            ]}
          />
        )}
      </Drawer>

      {/* 健康巡检 Lint Drawer */}
      <Drawer
        open={lintDrawerOpen}
        onClose={() => setLintDrawerOpen(false)}
        title={isEn ? 'Wiki Health Lint' : 'Wiki 健康巡检 (Lint)'}
        size="large"
        extra={canEditKb && (
          <Button type="primary" icon={<CheckCircleOutlined />} loading={runLintMutation.isPending} onClick={() => runLintMutation.mutate()}>
            立即巡检
          </Button>
        )}
      >
        <List
          loading={lintQuery.isLoading}
          dataSource={lintQuery.data?.items ?? []}
          locale={{emptyText: '暂无健康问题，点击右上角「立即巡检」开始检测孤立页、断链、过期源与跨页矛盾'}}
          renderItem={(issue) => (
            <List.Item
              actions={issue.status === 'OPEN' && canEditKb ? [
                <Button key="resolve" size="small" type="link" onClick={() => updateLintMutation.mutate({issueId: issue.id, status: 'RESOLVED'})}>
                  标记已解决
                </Button>,
                <Button key="ignore" size="small" type="link" onClick={() => updateLintMutation.mutate({issueId: issue.id, status: 'IGNORED'})}>
                  忽略
                </Button>,
              ] : [<Tag key="st" color={issue.status === 'RESOLVED' ? 'green' : 'default'}>{issue.status}</Tag>]}
            >
              <List.Item.Meta
                title={
                  <Space wrap>
                    <Tag color={issue.severity === 'HIGH' ? 'red' : issue.severity === 'MEDIUM' ? 'orange' : 'blue'}>{issue.issueType}</Tag>
                    <Typography.Text strong>{issue.title}</Typography.Text>
                  </Space>
                }
                description={issue.detail}
              />
            </List.Item>
          )}
        />
      </Drawer>

      {/* Agent Context Bundle & Obsidian ZIP 导出 Modal */}
      <Modal
        open={exportModalOpen}
        title={isEn ? 'Agent Context Bundle & Obsidian Export' : 'Agent 上下文包 (AGENTS.md) 与 Obsidian 导出'}
        width={760}
        onCancel={() => setExportModalOpen(false)}
        footer={[
          <Button
            key="zip"
            icon={<DownloadOutlined />}
            onClick={() => {
              if (effectiveKbId) window.open(wikiApi.obsidianExportUrl(effectiveKbId), '_blank')
            }}
          >
            下载 Obsidian ZIP
          </Button>,
          <Button
            key="copy"
            type="primary"
            disabled={!bundleQuery.data?.markdown}
            onClick={() => {
              if (bundleQuery.data?.markdown && navigator.clipboard) {
                void navigator.clipboard.writeText(bundleQuery.data.markdown)
                void message.success('已复制 Agent 上下文包')
              }
            }}
          >
            复制 AGENTS.md 包
          </Button>,
        ]}
      >
        {bundleQuery.data && (
          <Space orientation="vertical" size="small" style={{width: '100%'}}>
            <Space wrap>
              <Tag color="blue">压缩阶段: {bundleQuery.data.compactionStage}</Tag>
              <Tag>体积: {bundleQuery.data.finalBytes} / 25000 B</Tag>
              <Tag>行数: {bundleQuery.data.lineCount} / 200 行</Tag>
              <Tag color="red">规则页: {bundleQuery.data.rulePageCount}</Tag>
              <Tag color="green">已发布页: {bundleQuery.data.publishedPageCount}</Tag>
            </Space>
            <Input.TextArea readOnly rows={14} value={bundleQuery.data.markdown} style={{fontFamily: 'monospace', fontSize: 12}} />
          </Space>
        )}
      </Modal>
    </div>
  )
}
