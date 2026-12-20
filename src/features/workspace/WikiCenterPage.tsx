import {DeploymentUnitOutlined, PlusOutlined, ReloadOutlined} from '@ant-design/icons'
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query'
import {
  DEFAULT_WORKSPACE_PAGE_SIZE,
  DEFAULT_WORKSPACE_PAGE_SIZE_OPTIONS,
  WorkspaceList,
  WorkspaceTable,
  useEmbeddedWorkbench,
} from '@stellar-enclosure/stellar-enclosure-web-shared'
import {Alert, Button, Form, Input, Modal, Select, Space, Tag, Typography} from 'antd'
import {useMemo, useState} from 'react'
import {Link, useNavigate, useSearchParams} from 'react-router-dom'
import {wikiApi} from '../../api/wiki'
import {workspaceApi} from '../../api/workspace'
import {useYaoguangPageI18n} from '../../i18n/tianshuI18n'

const WIKI_CENTER_FALLBACK = {
  'zh-CN': {
    pageTitle: '企业 Wiki',
    selectKbPlaceholder: '选择知识库',
    searchPlaceholder: '标题或 slug',
    createBtn: '新建 Wiki',
    refreshBtn: '刷新',
    openGraphBtn: '查看知识图谱',
    badgeOfficialPublic: '[官方公共] ',
    badgeTenant: '[本租户] ',
    emptyNoKb: '暂无可访问的知识库',
    emptyWiki: '暂无 Wiki 页面',
    colTitle: '标题',
    colSlug: '逻辑地址 (slug)',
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
    fieldMarkdownLabel: 'Markdown 正文',
    fieldMarkdownPlaceholder: '# 正文标题',
  },
  'en-US': {
    pageTitle: 'Enterprise Wiki',
    selectKbPlaceholder: 'Select knowledge base',
    searchPlaceholder: 'Title or slug',
    createBtn: 'New Wiki',
    refreshBtn: 'Refresh',
    openGraphBtn: 'Knowledge Graph',
    badgeOfficialPublic: '[Official Public] ',
    badgeTenant: '[Tenant] ',
    emptyNoKb: 'No accessible knowledge bases',
    emptyWiki: 'No Wiki pages',
    colTitle: 'Title',
    colSlug: 'Slug',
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
    fieldMarkdownLabel: 'Markdown Content',
    fieldMarkdownPlaceholder: '# Heading',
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
  const [pageNo, setPageNo] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_WORKSPACE_PAGE_SIZE)
  const [createOpen, setCreateOpen] = useState(false)
  const [form] = Form.useForm<{title: string; slug?: string; categoryId?: string; tags?: string[]; markdown?: string}>()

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

  const allPages = useMemo(() => pagesQuery.data?.items ?? [], [pagesQuery.data])
  const pagedPages = useMemo(() => {
    const start = (pageNo - 1) * pageSize
    return allPages.slice(start, start + pageSize)
  }, [allPages, pageNo, pageSize])

  const applyFilter = () => {
    setSearch(draftSearch.trim())
    setPageNo(1)
  }

  const resetFilter = () => {
    setDraftSearch('')
    setSearch('')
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
      <Button icon={<ReloadOutlined />} disabled={!effectiveKbId} onClick={() => void pagesQuery.refetch()}>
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
          total: allPages.length,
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
                width: 280,
                render: (v: string, r) => <Link to={`/knowledge/${effectiveKbId}/wiki/${r.id}`}>{v}</Link>,
              },
              {title: t('colSlug'), dataIndex: 'slug', fieldType: 'text', width: 220, mono: true},
              {
                title: t('colPubStatus'),
                dataIndex: 'publicationStatus',
                fieldType: 'enum',
                filterOptions: [
                  {value: 'PUBLISHED', label: 'PUBLISHED'},
                  {value: 'DRAFT', label: 'DRAFT'},
                ],
                filterValue: (r) => r.publicationStatus ?? 'DRAFT',
                width: 130,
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
                width: 130,
                render: (v: boolean) => (v ? <Tag color="orange" style={{margin: 0}}>{t('tagSourceStale')}</Tag> : <Tag color="blue" style={{margin: 0}}>{t('tagSourceValid')}</Tag>),
              },
              {
                title: t('colActions'),
                key: 'actions',
                isAction: true,
                width: 120,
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
    </div>
  )
}
