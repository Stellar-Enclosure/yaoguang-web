import {PlusOutlined, ReloadOutlined} from '@ant-design/icons'
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query'
import {
  DEFAULT_WORKSPACE_PAGE_SIZE,
  DEFAULT_WORKSPACE_PAGE_SIZE_OPTIONS,
  WorkspaceList,
  WorkspaceTable,
  useEmbeddedWorkbench,
} from '@stellar-enclosure/stellar-enclosure-web-shared'
import {Alert, AutoComplete, Button, Form, Input, InputNumber, Modal, Select, Space, Switch, Tag, Typography} from 'antd'
import {useMemo, useState} from 'react'
import {useNavigate} from 'react-router-dom'
import {knowledgeEgressPolicyValues} from '../../api/knowledge'
import {
  workspaceApi,
  type ChunkStrategy,
  type KbScope,
  type KbVisibility,
  type WorkspaceKnowledgeBase,
} from '../../api/workspace'
import {GatewayApiError} from '../../api/client'
import {useCapability} from '../../app/capabilities'
import {useYaoguangPageI18n} from '../../i18n/tianshuI18n'
import {useWritableFields} from '../../permissions/FieldCatalog'
import {AclModal} from '../workspace/AclModal'

interface CreateKbForm {
  name: string
  description: string
  egressPolicy: string
  chatModel: string
  visionModel?: string
  embeddingModel: string
  visibility: KbVisibility
  officialPublic?: boolean
  chunkStrategy: ChunkStrategy
  chunkSize: number
  chunkOverlap: number
}

const KNOWLEDGE_BASES_FALLBACK = {
  'zh-CN': {
    pageTitle: '知识库工作区',
    visibilityPrivate: '按组织/成员范围',
    visibilityPublicTenant: '全租户公开只读',
    visibilityRestricted: '机密隔离',
    visibilityPlatformPublic: '全平台租户只读',
    scopeTenantPrivate: '本租户自有库',
    scopePlatformPublic: '官方公共向量库 (control)',
    tagOfficialPublic: '官方公共',
    tagTenantOwned: '本租户',
    chunkAuto: 'AUTO（按格式智能切分）',
    chunkMarkdownHeading: 'MARKDOWN_HEADING（标题层级切分）',
    chunkRecursive: 'RECURSIVE（中英文语义递归切分）',
    chunkExcelTable: 'EXCEL_TABLE（表头保持表格切分）',
    chunkQaPair: 'QA_PAIR（问答对原子切分）',
    chunkToken: 'TOKEN（固定窗口切分）',
    dimsSuffix: '{dims} 维',
    dimsCompact: '{dims}维',
    searchNamePlaceholder: '知识库名称',
    searchScopePlaceholder: '库归属范围',
    searchVisibilityPlaceholder: '数据可见策略',
    createBtn: '新建知识库',
    missingWriteCap: '当前账号缺少 yuheng:knowledge:write 能力',
    refreshBtn: '刷新',
    emptyText: '暂无知识库',
    colName: '知识库名称',
    colVisibility: '数据可见策略',
    colRole: '我的权限',
    colFolderCount: '目录数',
    colDocumentCount: '文档数',
    colChunksAssets: '分块 / 图片',
    colChunkStrategy: '切分策略',
    colEmbeddingModel: '向量模型',
    colChatVisionModel: '对话 / 视觉模型',
    colEgressPolicy: '出域策略',
    colActions: '操作',
    actionBrowseWorkspace: '浏览工作区',
    actionEnterWorkspace: '进入工作区',
    actionDataAcl: '数据权限',
    modalCreateTitle: '新建知识库',
    modalCreateOk: '创建',
    createFailed: '创建失败',
    createConflictDesc: '已有同名意图被拒绝，请调整名称后重试',
    fieldNameLabel: '知识库名称',
    fieldNameAria: '知识库名称字段',
    fieldNamePlaceholder: '请输入知识库名称',
    fieldNameRequired: '请填写名称',
    fieldNameTooLong: '名称过长',
    fieldDescLabel: '说明',
    fieldDescAria: '知识库说明',
    fieldOfficialPublicLabel: '设为官方公共能力向量库（仅 control 官方可维护，全平台所有租户只读可联合检索）',
    switchOfficialOn: '官方公共向量库',
    switchOfficialOff: 'control 自有私有库',
    fieldVisibilityLabel: '租户内数据可见策略',
    fieldEmbeddingLabel: '嵌入模型',
    fieldEmbeddingRequired: '请选择或填写嵌入模型',
    fieldEmbeddingPlaceholder: '选择或输入嵌入模型别名',
    fieldChatLabel: '对话模型',
    fieldChatRequired: '请选择或填写对话模型',
    fieldChatPlaceholder: '选择或输入对话模型别名',
    fieldVisionLabel: '多模态视觉模型（可选，留空时若对话模型支持 OpenAI Vision 则自动复用）',
    fieldVisionPlaceholder: '例如 gpt-4o / qwen-vl-max（可选）',
    fieldChunkStrategyLabel: '默认文档切分策略',
    fieldChunkSizeLabel: '分块大小（字符）',
    fieldChunkOverlapLabel: '重叠度',
    fieldEgressLabel: '出域策略',
    egressCloudAllowed: 'CLOUD_ALLOWED（允许云端）',
    egressLocalOnly: 'LOCAL_ONLY（仅本地）',
  },
  'en-US': {
    pageTitle: 'Knowledge Bases',
    visibilityPrivate: 'Org / Member Scope',
    visibilityPublicTenant: 'Tenant Public (Read-Only)',
    visibilityRestricted: 'Restricted Isolation',
    visibilityPlatformPublic: 'Platform-Wide Read-Only',
    scopeTenantPrivate: 'Tenant Private KB',
    scopePlatformPublic: 'Official Public KB (control)',
    tagOfficialPublic: 'Official Public',
    tagTenantOwned: 'Tenant',
    chunkAuto: 'AUTO (Smart Format-Aware)',
    chunkMarkdownHeading: 'MARKDOWN_HEADING (Heading Hierarchy)',
    chunkRecursive: 'RECURSIVE (Semantic Recursive)',
    chunkExcelTable: 'EXCEL_TABLE (Header-Preserved Table)',
    chunkQaPair: 'QA_PAIR (Atomic Q&A Pairs)',
    chunkToken: 'TOKEN (Fixed Window)',
    dimsSuffix: '{dims} dims',
    dimsCompact: '{dims}d',
    searchNamePlaceholder: 'Knowledge base name',
    searchScopePlaceholder: 'KB scope',
    searchVisibilityPlaceholder: 'Visibility policy',
    createBtn: 'New Knowledge Base',
    missingWriteCap: 'Current account lacks yuheng:knowledge:write capability',
    refreshBtn: 'Refresh',
    emptyText: 'No knowledge bases',
    colName: 'Knowledge Base',
    colVisibility: 'Visibility',
    colRole: 'My Role',
    colFolderCount: 'Folders',
    colDocumentCount: 'Documents',
    colChunksAssets: 'Chunks / Images',
    colChunkStrategy: 'Chunk Strategy',
    colEmbeddingModel: 'Embedding Model',
    colChatVisionModel: 'Chat / Vision Model',
    colEgressPolicy: 'Egress Policy',
    colActions: 'Actions',
    actionBrowseWorkspace: 'Browse',
    actionEnterWorkspace: 'Open',
    actionDataAcl: 'Permissions',
    modalCreateTitle: 'New Knowledge Base',
    modalCreateOk: 'Create',
    createFailed: 'Creation failed',
    createConflictDesc: 'A knowledge base with the same name already exists. Please use another name.',
    fieldNameLabel: 'Knowledge Base Name',
    fieldNameAria: 'Knowledge base name field',
    fieldNamePlaceholder: 'Enter knowledge base name',
    fieldNameRequired: 'Please enter a name',
    fieldNameTooLong: 'Name is too long',
    fieldDescLabel: 'Description',
    fieldDescAria: 'Knowledge base description',
    fieldOfficialPublicLabel: 'Set as Official Public Vector KB (maintained by control, read-only for federated retrieval across all tenants)',
    switchOfficialOn: 'Official Public KB',
    switchOfficialOff: 'control Private KB',
    fieldVisibilityLabel: 'Tenant Data Visibility Policy',
    fieldEmbeddingLabel: 'Embedding Model',
    fieldEmbeddingRequired: 'Please select or enter an embedding model',
    fieldEmbeddingPlaceholder: 'Select or enter embedding model alias',
    fieldChatLabel: 'Chat Model',
    fieldChatRequired: 'Please select or enter a chat model',
    fieldChatPlaceholder: 'Select or enter chat model alias',
    fieldVisionLabel: 'Multimodal Vision Model (optional; reuses chat model if OpenAI Vision is supported)',
    fieldVisionPlaceholder: 'e.g. gpt-4o / qwen-vl-max (optional)',
    fieldChunkStrategyLabel: 'Default Chunk Strategy',
    fieldChunkSizeLabel: 'Chunk Size (chars)',
    fieldChunkOverlapLabel: 'Overlap',
    fieldEgressLabel: 'Egress Policy',
    egressCloudAllowed: 'CLOUD_ALLOWED (Cloud Allowed)',
    egressLocalOnly: 'LOCAL_ONLY (Local Only)',
  },
} as const

export const KnowledgeBasesPage = () => {
  const {t, isEn} = useYaoguangPageI18n('knowledge_bases', KNOWLEDGE_BASES_FALLBACK)
  const {embedded} = useEmbeddedWorkbench()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const createFields = useWritableFields('KnowledgeBaseCreateCommandDTO')
  const canCreate = useCapability('yaoguang.button.KnowledgeBasesPage.canCreate') && createFields

  const [draftSearch, setDraftSearch] = useState('')
  const [search, setSearch] = useState('')
  const [scopeFilter, setScopeFilter] = useState<KbScope | undefined>()
  const [visibilityFilter, setVisibilityFilter] = useState<KbVisibility | undefined>()
  const [pageNo, setPageNo] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_WORKSPACE_PAGE_SIZE)
  const [open, setOpen] = useState(false)
  const [aclTarget, setAclTarget] = useState<WorkspaceKnowledgeBase | null>(null)
  const [form] = Form.useForm<CreateKbForm>()

  const visibilityLabels = useMemo<Readonly<Record<KbVisibility, {label: string; color: string}>>>(() => ({
    PRIVATE: {label: t('visibilityPrivate'), color: 'blue'},
    PUBLIC_TENANT: {label: t('visibilityPublicTenant'), color: 'green'},
    RESTRICTED: {label: t('visibilityRestricted'), color: 'red'},
  }), [t])

  const visibilityOptions = useMemo(() => [
    {value: 'PRIVATE' as const, label: t('visibilityPrivate')},
    {value: 'PUBLIC_TENANT' as const, label: t('visibilityPublicTenant')},
    {value: 'RESTRICTED' as const, label: t('visibilityRestricted')},
  ], [t])

  const scopeFilterOptions = useMemo(() => [
    {value: 'TENANT_PRIVATE' as const, label: t('scopeTenantPrivate')},
    {value: 'PLATFORM_PUBLIC' as const, label: t('scopePlatformPublic')},
  ], [t])

  const chunkStrategyOptions = useMemo<ReadonlyArray<{value: ChunkStrategy; label: string}>>(() => [
    {value: 'AUTO', label: t('chunkAuto')},
    {value: 'MARKDOWN_HEADING', label: t('chunkMarkdownHeading')},
    {value: 'RECURSIVE', label: t('chunkRecursive')},
    {value: 'EXCEL_TABLE', label: t('chunkExcelTable')},
    {value: 'QA_PAIR', label: t('chunkQaPair')},
    {value: 'TOKEN', label: t('chunkToken')},
  ], [t])

  const myScopeQuery = useQuery({
    queryKey: ['workspace', 'my-data-scope'],
    queryFn: ({signal}) => workspaceApi.myDataScope(signal),
    staleTime: 60_000,
  })
  const canMaintainPublic = Boolean(myScopeQuery.data?.canMaintainPlatformPublic)

  const bases = useQuery({
    queryKey: ['workspace', 'kbs', {search}],
    queryFn: ({signal}) => workspaceApi.listKnowledgeBases(search || undefined, signal),
  })
  const modelsQuery = useQuery({
    queryKey: ['workspace', 'models'],
    queryFn: ({signal}) => workspaceApi.models(signal),
    enabled: open,
    staleTime: 60_000,
  })

  const {embeddingOptions, chatOptions} = useMemo(() => {
    const items = modelsQuery.data?.items ?? []
    const embeds = items
      .filter((m) => (m.kind ?? '').toUpperCase() === 'EMBEDDING' || (m.id ?? m.modelKey ?? '').includes('bge') || (m.id ?? m.modelKey ?? '').includes('embed'))
      .map((m) => {
        const key = m.modelKey ?? m.id ?? ''
        return {value: key, label: m.dimensions ? `${key} (${t('dimsSuffix', {dims: m.dimensions})})` : key}
      })
      .filter((o) => Boolean(o.value))
    if (!embeds.some((e) => e.value === 'bge-m3')) {
      embeds.unshift({value: 'bge-m3', label: `bge-m3 (${t('dimsSuffix', {dims: 1024})})`})
    }
    const chats = items
      .filter((m) => (m.kind ?? '').toUpperCase() !== 'EMBEDDING' && !(m.id ?? m.modelKey ?? '').includes('bge'))
      .map((m) => {
        const key = m.modelKey ?? m.id ?? ''
        return {value: key, label: key}
      })
      .filter((o) => Boolean(o.value))
    return {embeddingOptions: embeds, chatOptions: chats}
  }, [modelsQuery.data, t])

  const create = useMutation({
    mutationFn: (command: CreateKbForm) => {
      const kbScope: KbScope = canMaintainPublic && command.officialPublic ? 'PLATFORM_PUBLIC' : 'TENANT_PRIVATE'
      return workspaceApi.createKnowledgeBase({
        name: command.name,
        description: command.description,
        egressPolicy: command.egressPolicy,
        chatModel: command.chatModel,
        visionModel: command.visionModel?.trim() || undefined,
        embeddingModel: command.embeddingModel,
        visibility: kbScope === 'PLATFORM_PUBLIC' ? 'PUBLIC_TENANT' : command.visibility,
        kbScope,
        chunkStrategy: command.chunkStrategy,
        chunkSize: command.chunkSize,
        chunkOverlap: command.chunkOverlap,
      })
    },
    retry: false,
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({queryKey: ['workspace', 'kbs']})
      setOpen(false)
      form.resetFields()
      navigate(`/knowledge/${created.id}`)
    },
  })

  const filteredItems = useMemo(() => {
    const list = bases.data?.items ?? []
    return list.filter((item) => {
      const effectiveScope: KbScope = item.kbScope ?? 'TENANT_PRIVATE'
      if (scopeFilter && effectiveScope !== scopeFilter) return false
      if (visibilityFilter && item.visibility !== visibilityFilter) return false
      return true
    })
  }, [bases.data, scopeFilter, visibilityFilter])

  const pagedItems = useMemo(() => {
    const start = (pageNo - 1) * pageSize
    return filteredItems.slice(start, start + pageSize)
  }, [filteredItems, pageNo, pageSize])

  const applyFilter = () => {
    setSearch(draftSearch.trim())
    setPageNo(1)
  }

  const resetFilter = () => {
    setDraftSearch('')
    setSearch('')
    setScopeFilter(undefined)
    setVisibilityFilter(undefined)
    setPageNo(1)
  }

  const onPageChange = (nextPage: number, nextSize: number) => {
    if (nextSize !== pageSize) {
      setPageSize(nextSize)
      setPageNo(1)
    } else {
      setPageNo(nextPage)
    }
  }

  const conflict = create.error instanceof GatewayApiError && create.error.status === 409

  return (
    <div style={{flex: '1 1 0%', display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0}}>
      {!embedded && <Typography.Title level={4} style={{marginTop: 0, marginBottom: 12}}>{t('pageTitle')}</Typography.Title>}
      <WorkspaceList
        ariaLabel={t('pageTitle')}
        preserveTableOnEmpty
        search={{
          onSearch: applyFilter,
          onReset: resetFilter,
          loading: bases.isFetching,
          fields: [
            {
              key: 'name',
              label: t('colName'),
              control: (
                <Input
                  allowClear
                  placeholder={isEn ? 'Enter' : '请输入'}
                  aria-label={t('searchNamePlaceholder')}
                  value={draftSearch}
                  onChange={(e) => {
                    const v = e.target.value
                    setDraftSearch(v)
                    if (!v) {
                      setSearch('')
                      setPageNo(1)
                    }
                  }}
                />
              ),
            },
            {
              key: 'kbScope',
              label: t('searchScopePlaceholder'),
              control: (
                <Select
                  allowClear
                  placeholder={isEn ? 'Select' : '请选择'}
                  aria-label={t('searchScopePlaceholder')}
                  style={{width: '100%'}}
                  value={scopeFilter}
                  onChange={(v) => {
                    setScopeFilter(v)
                    setPageNo(1)
                  }}
                  options={[...scopeFilterOptions]}
                />
              ),
            },
            {
              key: 'visibility',
              label: t('colVisibility'),
              control: (
                <Select
                  allowClear
                  placeholder={isEn ? 'Select' : '请选择'}
                  aria-label={t('searchVisibilityPlaceholder')}
                  style={{width: '100%'}}
                  value={visibilityFilter}
                  onChange={(v) => {
                    setVisibilityFilter(v)
                    setPageNo(1)
                  }}
                  options={[...visibilityOptions]}
                />
              ),
            },
          ],
        }}
        actions={(
          <Space wrap>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              disabled={!canCreate}
              title={canCreate ? undefined : t('missingWriteCap')}
              onClick={() => setOpen(true)}
            >
              {t('createBtn')}
            </Button>
            <Button icon={<ReloadOutlined />} onClick={() => void bases.refetch()}>
              {t('refreshBtn')}
            </Button>
          </Space>
        )}
        pageState={{
          loading: bases.isLoading,
          error: bases.isError ? bases.error : null,
          empty: false,
          onRetry: () => void bases.refetch(),
        }}
        pagination={{
          mode: 'page',
          current: pageNo,
          pageSize,
          total: filteredItems.length,
          showSizeChanger: true,
          pageSizeOptions: DEFAULT_WORKSPACE_PAGE_SIZE_OPTIONS,
          onChange: onPageChange,
        }}
        table={(
          <WorkspaceTable<WorkspaceKnowledgeBase>
            rowKey="id"
            loading={bases.isLoading}
            locale={{emptyText: t('emptyText')}}
            dataSource={[...pagedItems]}
            columns={[
              {
                title: t('colName'),
                dataIndex: 'name',
                fieldType: 'text',
                width: 280,
                render: (_, record) => {
                  const isOfficial = record.kbScope === 'PLATFORM_PUBLIC' || record.officialPublic
                  return (
                    <Space size={6} wrap>
                      <Typography.Link strong onClick={() => navigate(`/knowledge/${record.id}`)}>
                        {record.name}
                      </Typography.Link>
                      {isOfficial ? (
                        <Tag color="geekblue" style={{margin: 0}}>{t('tagOfficialPublic')}</Tag>
                      ) : (
                        <Tag style={{margin: 0}}>{t('tagTenantOwned')}</Tag>
                      )}
                    </Space>
                  )
                },
              },
              {
                title: t('colVisibility'),
                dataIndex: 'visibility',
                fieldType: 'enum',
                filterOptions: [...visibilityOptions],
                width: 155,
                render: (v: KbVisibility, r) => {
                  if (r.kbScope === 'PLATFORM_PUBLIC' || r.officialPublic) {
                    return <Tag color="cyan" style={{margin: 0}}>{t('visibilityPlatformPublic')}</Tag>
                  }
                  const cfg = visibilityLabels[v] ?? visibilityLabels.PRIVATE
                  return <Tag color={cfg.color} style={{margin: 0}}>{cfg.label}</Tag>
                },
              },
              {
                title: t('colRole'),
                dataIndex: 'effectiveRole',
                fieldType: 'enum',
                filterOptions: [
                  {value: 'MANAGER', label: 'MANAGER'},
                  {value: 'EDITOR', label: 'EDITOR'},
                  {value: 'READER', label: 'READER'},
                ],
                width: 115,
                render: (v: string) => (
                  <Tag color={v === 'MANAGER' ? 'gold' : v === 'EDITOR' ? 'blue' : 'default'} style={{margin: 0}}>
                    {v}
                  </Tag>
                ),
              },
              {
                title: t('colFolderCount'),
                dataIndex: 'folderCount',
                fieldType: 'number',
                align: 'right',
                width: 95,
                mono: true,
              },
              {
                title: t('colDocumentCount'),
                dataIndex: 'documentCount',
                fieldType: 'number',
                align: 'right',
                width: 95,
                mono: true,
              },
              {
                title: t('colChunksAssets'),
                dataIndex: 'chunkCount',
                fieldType: 'number',
                align: 'right',
                width: 125,
                mono: true,
                render: (_, r) => `${r.chunkCount} / ${r.assetCount ?? 0}`,
              },
              {
                title: t('colChunkStrategy'),
                dataIndex: 'chunkStrategy',
                fieldType: 'text',
                width: 140,
                mono: true,
                render: (_, r) => r.chunkStrategy ?? 'AUTO',
              },
              {
                title: t('colEmbeddingModel'),
                dataIndex: 'embeddingModel',
                fieldType: 'text',
                width: 160,
                mono: true,
                render: (_, r) => `${r.embeddingModel}${r.dimensions ? ` (${t('dimsCompact', {dims: r.dimensions})})` : ''}`,
              },
              {
                title: t('colChatVisionModel'),
                dataIndex: 'chatModel',
                fieldType: 'text',
                width: 170,
                mono: true,
                render: (_, r) => (r.visionModel ? `${r.chatModel} / ${r.visionModel}` : r.chatModel),
              },
              {
                title: t('colEgressPolicy'),
                dataIndex: 'egressPolicy',
                fieldType: 'enum',
                filterOptions: [
                  {value: 'CLOUD_ALLOWED', label: 'CLOUD_ALLOWED'},
                  {value: 'LOCAL_ONLY', label: 'LOCAL_ONLY'},
                ],
                width: 135,
              },
              {
                title: t('colActions'),
                key: 'actions',
                isAction: true,
                width: 165,
                render: (_, r) => {
                  const isForeignPublicReadOnly = Boolean(r.readOnly && (r.kbScope === 'PLATFORM_PUBLIC' || r.officialPublic))
                  return (
                    <>
                      <Button size="small" type="link" onClick={() => navigate(`/knowledge/${r.id}`)}>
                        {isForeignPublicReadOnly ? t('actionBrowseWorkspace') : t('actionEnterWorkspace')}
                      </Button>
                      {!isForeignPublicReadOnly && (
                        <Button size="small" type="link" onClick={() => setAclTarget(r)}>
                          {t('actionDataAcl')}
                        </Button>
                      )}
                    </>
                  )
                },
              },
            ]}
          />
        )}
      />

      <Modal
        open={open}
        title={t('modalCreateTitle')}
        width={620}
        okText={t('modalCreateOk')}
        onCancel={() => setOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={create.isPending}
        okButtonProps={{disabled: !canCreate}}
        destroyOnHidden
      >
        {create.isError && (
          <Alert
            type="error"
            showIcon
            style={{marginBottom: 12}}
            title={create.error instanceof Error ? create.error.message : t('createFailed')}
            description={conflict ? t('createConflictDesc') : undefined}
          />
        )}
        <Form<CreateKbForm>
          disabled={!canCreate}
          form={form}
          layout="vertical"
          onFinish={(values) => create.mutate(values)}
          initialValues={{
            egressPolicy: 'CLOUD_ALLOWED',
            embeddingModel: 'bge-m3',
            visibility: 'PRIVATE',
            officialPublic: false,
            chunkStrategy: 'AUTO',
            chunkSize: 800,
            chunkOverlap: 120,
            description: '',
          }}
        >
          <Form.Item
            name="name"
            label={t('fieldNameLabel')}
            rules={[{required: true, message: t('fieldNameRequired')}, {max: 128, message: t('fieldNameTooLong')}]}
          >
            <Input aria-label={t('fieldNameAria')} placeholder={t('fieldNamePlaceholder')} />
          </Form.Item>
          <Form.Item name="description" label={t('fieldDescLabel')}>
            <Input.TextArea aria-label={t('fieldDescAria')} rows={2} maxLength={2000} showCount />
          </Form.Item>

          {canMaintainPublic && (
            <Form.Item
              name="officialPublic"
              label={t('fieldOfficialPublicLabel')}
              valuePropName="checked"
            >
              <Switch checkedChildren={t('switchOfficialOn')} unCheckedChildren={t('switchOfficialOff')} />
            </Form.Item>
          )}

          <Form.Item name="visibility" label={t('fieldVisibilityLabel')} rules={[{required: true}]}>
            <Select options={[...visibilityOptions]} />
          </Form.Item>

          <Space wrap style={{width: '100%'}}>
            <Form.Item
              name="embeddingModel"
              label={t('fieldEmbeddingLabel')}
              style={{minWidth: 260, flex: 1}}
              rules={[{required: true, message: t('fieldEmbeddingRequired')}]}
            >
              <AutoComplete options={embeddingOptions} placeholder={t('fieldEmbeddingPlaceholder')} />
            </Form.Item>
            <Form.Item
              name="chatModel"
              label={t('fieldChatLabel')}
              style={{minWidth: 260, flex: 1}}
              rules={[{required: true, message: t('fieldChatRequired')}]}
            >
              <AutoComplete options={chatOptions} placeholder={t('fieldChatPlaceholder')} />
            </Form.Item>
          </Space>

          <Form.Item
            name="visionModel"
            label={t('fieldVisionLabel')}
          >
            <AutoComplete options={chatOptions} placeholder={t('fieldVisionPlaceholder')} />
          </Form.Item>

          <Space wrap style={{width: '100%'}}>
            <Form.Item name="chunkStrategy" label={t('fieldChunkStrategyLabel')} style={{minWidth: 250, flex: 1}}>
              <Select options={[...chunkStrategyOptions]} />
            </Form.Item>
            <Form.Item name="chunkSize" label={t('fieldChunkSizeLabel')}>
              <InputNumber min={128} max={4000} step={64} style={{width: 130}} />
            </Form.Item>
            <Form.Item name="chunkOverlap" label={t('fieldChunkOverlapLabel')}>
              <InputNumber min={0} max={1000} step={20} style={{width: 110}} />
            </Form.Item>
          </Space>

          <Form.Item name="egressPolicy" label={t('fieldEgressLabel')} rules={[{required: true}]}>
            <Select
              aria-label={t('fieldEgressLabel')}
              options={knowledgeEgressPolicyValues.map((value) => ({
                value,
                label: value === 'CLOUD_ALLOWED' ? t('egressCloudAllowed') : t('egressLocalOnly'),
              }))}
            />
          </Form.Item>
        </Form>
      </Modal>

      {aclTarget && (
        <AclModal
          open={Boolean(aclTarget)}
          kbId={aclTarget.id}
          resourceType="KB"
          resourceId={aclTarget.id}
          resourceName={aclTarget.name}
          onClose={() => setAclTarget(null)}
        />
      )}
    </div>
  )
}
