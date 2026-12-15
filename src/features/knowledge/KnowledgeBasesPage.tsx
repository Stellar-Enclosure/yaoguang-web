import {PlusOutlined, ReloadOutlined} from '@ant-design/icons'
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query'
import {WorkspaceList, WorkspaceTable, useEmbeddedWorkbench} from '@stellar-enclosure/stellar-enclosure-web-shared'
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

const VISIBILITY_LABELS: Readonly<Record<KbVisibility, {label: string; color: string}>> = {
  PRIVATE: {label: '按组织/成员范围', color: 'blue'},
  PUBLIC_TENANT: {label: '全租户公开只读', color: 'green'},
  RESTRICTED: {label: '机密隔离', color: 'red'},
}

const VISIBILITY_OPTIONS = [
  {value: 'PRIVATE', label: '按组织/成员范围'},
  {value: 'PUBLIC_TENANT', label: '全租户公开只读'},
  {value: 'RESTRICTED', label: '机密隔离'},
] as const

const SCOPE_FILTER_OPTIONS = [
  {value: 'TENANT_PRIVATE', label: '本租户自有库'},
  {value: 'PLATFORM_PUBLIC', label: '官方公共向量库 (control)'},
] as const

const CHUNK_STRATEGY_OPTIONS: ReadonlyArray<{value: ChunkStrategy; label: string}> = [
  {value: 'AUTO', label: 'AUTO（按格式智能切分）'},
  {value: 'MARKDOWN_HEADING', label: 'MARKDOWN_HEADING（标题层级切分）'},
  {value: 'RECURSIVE', label: 'RECURSIVE（中英文语义递归切分）'},
  {value: 'EXCEL_TABLE', label: 'EXCEL_TABLE（表头保持表格切分）'},
  {value: 'QA_PAIR', label: 'QA_PAIR（问答对原子切分）'},
  {value: 'TOKEN', label: 'TOKEN（固定窗口切分）'},
]

export const KnowledgeBasesPage = () => {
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
  const [pageSize, setPageSize] = useState(10)
  const [open, setOpen] = useState(false)
  const [aclTarget, setAclTarget] = useState<WorkspaceKnowledgeBase | null>(null)
  const [form] = Form.useForm<CreateKbForm>()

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
        return {value: key, label: m.dimensions ? `${key} (${m.dimensions} 维)` : key}
      })
      .filter((o) => Boolean(o.value))
    if (!embeds.some((e) => e.value === 'bge-m3')) {
      embeds.unshift({value: 'bge-m3', label: 'bge-m3 (1024 维)'})
    }
    const chats = items
      .filter((m) => (m.kind ?? '').toUpperCase() !== 'EMBEDDING' && !(m.id ?? m.modelKey ?? '').includes('bge'))
      .map((m) => {
        const key = m.modelKey ?? m.id ?? ''
        return {value: key, label: key}
      })
      .filter((o) => Boolean(o.value))
    return {embeddingOptions: embeds, chatOptions: chats}
  }, [modelsQuery.data])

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
      {!embedded && <Typography.Title level={4} style={{marginTop: 0, marginBottom: 12}}>知识库工作区</Typography.Title>}
      <WorkspaceList
        ariaLabel="知识库工作区"
        preserveTableOnEmpty
        search={{
          onSearch: applyFilter,
          onReset: resetFilter,
          loading: bases.isFetching,
          items: [
            <Input
              key="name"
              allowClear
              placeholder="知识库名称"
              aria-label="知识库名称"
              value={draftSearch}
              onChange={(e) => {
                const v = e.target.value
                setDraftSearch(v)
                if (!v) {
                  setSearch('')
                  setPageNo(1)
                }
              }}
            />,
            <Select
              key="kbScope"
              allowClear
              placeholder="库归属范围"
              style={{width: '100%'}}
              value={scopeFilter}
              onChange={(v) => {
                setScopeFilter(v)
                setPageNo(1)
              }}
              options={[...SCOPE_FILTER_OPTIONS]}
            />,
            <Select
              key="visibility"
              allowClear
              placeholder="数据可见策略"
              style={{width: '100%'}}
              value={visibilityFilter}
              onChange={(v) => {
                setVisibilityFilter(v)
                setPageNo(1)
              }}
              options={[...VISIBILITY_OPTIONS]}
            />,
          ],
        }}
        actions={(
          <Space wrap>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              disabled={!canCreate}
              title={canCreate ? undefined : '当前账号缺少 yuheng:knowledge:write 能力'}
              onClick={() => setOpen(true)}
            >
              新建知识库
            </Button>
            <Button icon={<ReloadOutlined />} onClick={() => void bases.refetch()}>
              刷新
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
          pageSizeOptions: [10, 20, 50],
          onChange: onPageChange,
        }}
        table={(
          <WorkspaceTable<WorkspaceKnowledgeBase>
            rowKey="id"
            loading={bases.isLoading}
            locale={{emptyText: '暂无知识库'}}
            dataSource={[...pagedItems]}
            columns={[
              {
                title: '知识库名称',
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
                        <Tag color="geekblue" style={{margin: 0}}>官方公共</Tag>
                      ) : (
                        <Tag style={{margin: 0}}>本租户</Tag>
                      )}
                    </Space>
                  )
                },
              },
              {
                title: '数据可见策略',
                dataIndex: 'visibility',
                fieldType: 'enum',
                filterOptions: [...VISIBILITY_OPTIONS],
                width: 155,
                render: (v: KbVisibility, r) => {
                  if (r.kbScope === 'PLATFORM_PUBLIC' || r.officialPublic) {
                    return <Tag color="cyan" style={{margin: 0}}>全平台租户只读</Tag>
                  }
                  const cfg = VISIBILITY_LABELS[v] ?? VISIBILITY_LABELS.PRIVATE
                  return <Tag color={cfg.color} style={{margin: 0}}>{cfg.label}</Tag>
                },
              },
              {
                title: '我的权限',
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
                title: '目录数',
                dataIndex: 'folderCount',
                fieldType: 'number',
                align: 'right',
                width: 95,
                mono: true,
              },
              {
                title: '文档数',
                dataIndex: 'documentCount',
                fieldType: 'number',
                align: 'right',
                width: 95,
                mono: true,
              },
              {
                title: '分块 / 图片',
                dataIndex: 'chunkCount',
                fieldType: 'number',
                align: 'right',
                width: 125,
                mono: true,
                render: (_, r) => `${r.chunkCount} / ${r.assetCount ?? 0}`,
              },
              {
                title: '切分策略',
                dataIndex: 'chunkStrategy',
                fieldType: 'text',
                width: 140,
                mono: true,
                render: (_, r) => r.chunkStrategy ?? 'AUTO',
              },
              {
                title: '向量模型',
                dataIndex: 'embeddingModel',
                fieldType: 'text',
                width: 160,
                mono: true,
                render: (_, r) => `${r.embeddingModel}${r.dimensions ? ` (${r.dimensions}维)` : ''}`,
              },
              {
                title: '对话 / 视觉模型',
                dataIndex: 'chatModel',
                fieldType: 'text',
                width: 170,
                mono: true,
                render: (_, r) => (r.visionModel ? `${r.chatModel} / ${r.visionModel}` : r.chatModel),
              },
              {
                title: '出域策略',
                dataIndex: 'egressPolicy',
                fieldType: 'enum',
                filterOptions: [
                  {value: 'CLOUD_ALLOWED', label: 'CLOUD_ALLOWED'},
                  {value: 'LOCAL_ONLY', label: 'LOCAL_ONLY'},
                ],
                width: 135,
              },
              {
                title: '操作',
                key: 'actions',
                isAction: true,
                width: 165,
                render: (_, r) => {
                  const isForeignPublicReadOnly = Boolean(r.readOnly && (r.kbScope === 'PLATFORM_PUBLIC' || r.officialPublic))
                  return (
                    <>
                      <Button size="small" type="link" onClick={() => navigate(`/knowledge/${r.id}`)}>
                        {isForeignPublicReadOnly ? '浏览工作区' : '进入工作区'}
                      </Button>
                      {!isForeignPublicReadOnly && (
                        <Button size="small" type="link" onClick={() => setAclTarget(r)}>
                          数据权限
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
        title="新建知识库"
        width={620}
        okText="创建"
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
            title={create.error instanceof Error ? create.error.message : '创建失败'}
            description={conflict ? '已有同名意图被拒绝，请调整名称后重试' : undefined}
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
            label="知识库名称"
            rules={[{required: true, message: '请填写名称'}, {max: 128, message: '名称过长'}]}
          >
            <Input aria-label="知识库名称字段" placeholder="请输入知识库名称" />
          </Form.Item>
          <Form.Item name="description" label="说明">
            <Input.TextArea aria-label="知识库说明" rows={2} maxLength={2000} showCount />
          </Form.Item>

          {canMaintainPublic && (
            <Form.Item
              name="officialPublic"
              label="设为官方公共能力向量库（仅 control 官方可维护，全平台所有租户只读可联合检索）"
              valuePropName="checked"
            >
              <Switch checkedChildren="官方公共向量库" unCheckedChildren="control 自有私有库" />
            </Form.Item>
          )}

          <Form.Item name="visibility" label="租户内数据可见策略" rules={[{required: true}]}>
            <Select options={[...VISIBILITY_OPTIONS]} />
          </Form.Item>

          <Space wrap style={{width: '100%'}}>
            <Form.Item
              name="embeddingModel"
              label="嵌入模型"
              style={{minWidth: 260, flex: 1}}
              rules={[{required: true, message: '请选择或填写嵌入模型'}]}
            >
              <AutoComplete options={embeddingOptions} placeholder="选择或输入嵌入模型别名" />
            </Form.Item>
            <Form.Item
              name="chatModel"
              label="对话模型"
              style={{minWidth: 260, flex: 1}}
              rules={[{required: true, message: '请选择或填写对话模型'}]}
            >
              <AutoComplete options={chatOptions} placeholder="选择或输入对话模型别名" />
            </Form.Item>
          </Space>

          <Form.Item
            name="visionModel"
            label="多模态视觉模型（可选，留空时若对话模型支持 OpenAI Vision 则自动复用）"
          >
            <AutoComplete options={chatOptions} placeholder="例如 gpt-4o / qwen-vl-max（可选）" />
          </Form.Item>

          <Space wrap style={{width: '100%'}}>
            <Form.Item name="chunkStrategy" label="默认文档切分策略" style={{minWidth: 250, flex: 1}}>
              <Select options={[...CHUNK_STRATEGY_OPTIONS]} />
            </Form.Item>
            <Form.Item name="chunkSize" label="分块大小（字符）">
              <InputNumber min={128} max={4000} step={64} style={{width: 130}} />
            </Form.Item>
            <Form.Item name="chunkOverlap" label="重叠度">
              <InputNumber min={0} max={1000} step={20} style={{width: 110}} />
            </Form.Item>
          </Space>

          <Form.Item name="egressPolicy" label="出域策略" rules={[{required: true}]}>
            <Select
              aria-label="出域策略"
              options={knowledgeEgressPolicyValues.map((value) => ({
                value,
                label: value === 'CLOUD_ALLOWED' ? 'CLOUD_ALLOWED（允许云端）' : 'LOCAL_ONLY（仅本地）',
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
