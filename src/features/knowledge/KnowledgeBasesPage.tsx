import {PlusOutlined, ReloadOutlined, SearchOutlined} from '@ant-design/icons'
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query'
import {WorkspaceList, useEmbeddedWorkbench} from '@stellar-enclosure/stellar-enclosure-web-shared'
import {Alert, AutoComplete, Button, Flex, Form, Input, Modal, Select, Space, Table, Tag, Typography} from 'antd'
import {useMemo, useState} from 'react'
import {useNavigate} from 'react-router-dom'
import {knowledgeEgressPolicyValues} from '../../api/knowledge'
import {workspaceApi, type KbVisibility, type WorkspaceKnowledgeBase} from '../../api/workspace'
import {GatewayApiError} from '../../api/client'
import {useCapability} from '../../app/capabilities'
import {useWritableFields} from '../../permissions/FieldCatalog'
import {AclModal} from '../workspace/AclModal'

interface CreateKbForm {
  name: string
  description: string
  egressPolicy: string
  chatModel: string
  embeddingModel: string
  visibility: KbVisibility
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

export const KnowledgeBasesPage = () => {
  const {embedded} = useEmbeddedWorkbench()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const createFields = useWritableFields('KnowledgeBaseCreateCommandDTO')
  const canCreate = useCapability('yaoguang.button.KnowledgeBasesPage.canCreate') && createFields

  const [draftSearch, setDraftSearch] = useState('')
  const [search, setSearch] = useState('')
  const [visibilityFilter, setVisibilityFilter] = useState<KbVisibility | undefined>()
  const [pageNo, setPageNo] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [open, setOpen] = useState(false)
  const [aclTarget, setAclTarget] = useState<WorkspaceKnowledgeBase | null>(null)
  const [form] = Form.useForm<CreateKbForm>()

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
    mutationFn: (command: CreateKbForm) => workspaceApi.createKnowledgeBase(command),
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
    if (!visibilityFilter) return list
    return list.filter((item) => item.visibility === visibilityFilter)
  }, [bases.data, visibilityFilter])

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
        filters={(
          <Flex justify="space-between" align="center" wrap gap={8}>
            <Space wrap>
              <Input
                allowClear
                placeholder="知识库名称"
                aria-label="知识库名称"
                style={{width: 220}}
                value={draftSearch}
                onChange={(e) => {
                  const v = e.target.value
                  setDraftSearch(v)
                  if (!v) {
                    setSearch('')
                    setPageNo(1)
                  }
                }}
                onPressEnter={applyFilter}
              />
              <Select
                allowClear
                placeholder="数据可见策略"
                style={{width: 160}}
                value={visibilityFilter}
                onChange={(v) => {
                  setVisibilityFilter(v)
                  setPageNo(1)
                }}
                options={[...VISIBILITY_OPTIONS]}
              />
              <Button type="primary" icon={<SearchOutlined />} onClick={applyFilter}>
                查询
              </Button>
              <Button onClick={resetFilter}>重置</Button>
            </Space>
            <Space>
              <Button icon={<ReloadOutlined />} onClick={() => void bases.refetch()}>
                刷新
              </Button>
              <Button
                type="primary"
                icon={<PlusOutlined />}
                disabled={!canCreate}
                title={canCreate ? undefined : '当前账号缺少 yuheng:knowledge:write 能力'}
                onClick={() => setOpen(true)}
              >
                新建知识库
              </Button>
            </Space>
          </Flex>
        )}
        pageState={{
          loading: bases.isLoading,
          error: bases.isError ? bases.error : null,
          empty: !bases.isLoading && !bases.isError && filteredItems.length === 0,
          emptyDescription: '暂无知识库',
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
        footer={(
          <Typography.Text type="secondary">{`共 ${filteredItems.length} 条`}</Typography.Text>
        )}
        table={(
          <Table<WorkspaceKnowledgeBase>
            rowKey="id"
            size="middle"
            dataSource={[...pagedItems]}
            pagination={false}
            columns={[
              {
                title: '知识库名称',
                dataIndex: 'name',
                width: 260,
                render: (_, record) => (
                  <Space orientation="vertical" size={0}>
                    <Typography.Link strong onClick={() => navigate(`/knowledge/${record.id}`)}>
                      {record.name}
                    </Typography.Link>
                    {record.description && (
                      <Typography.Text type="secondary" ellipsis style={{fontSize: 12, maxWidth: 240}}>
                        {record.description}
                      </Typography.Text>
                    )}
                  </Space>
                ),
              },
              {
                title: '数据可见策略',
                dataIndex: 'visibility',
                width: 150,
                render: (v: KbVisibility) => {
                  const cfg = VISIBILITY_LABELS[v] ?? VISIBILITY_LABELS.PRIVATE
                  return <Tag color={cfg.color}>{cfg.label}</Tag>
                },
              },
              {
                title: '我的权限',
                dataIndex: 'effectiveRole',
                width: 110,
                render: (v: string) => <Tag color={v === 'MANAGER' ? 'gold' : v === 'EDITOR' ? 'blue' : 'default'}>{v}</Tag>,
              },
              {
                title: '目录 / 文档 / 分块',
                width: 190,
                render: (_, r) => (
                  <Space size={4}>
                    <Tag>{`${r.folderCount} 目录`}</Tag>
                    <Tag color="blue">{`${r.documentCount} 篇`}</Tag>
                    <Tag color="cyan">{`${r.chunkCount} 块`}</Tag>
                  </Space>
                ),
              },
              {
                title: '模型配置',
                width: 240,
                render: (_, r) => (
                  <Space orientation="vertical" size={0}>
                    <Typography.Text style={{fontSize: 12}}>{`向量：${r.embeddingModel}${r.dimensions ? ` (${r.dimensions}维)` : ''}`}</Typography.Text>
                    <Typography.Text type="secondary" style={{fontSize: 12}}>{`对话：${r.chatModel} · ${r.egressPolicy}`}</Typography.Text>
                  </Space>
                ),
              },
              {
                title: '操作',
                key: 'actions',
                width: 160,
                fixed: 'right',
                render: (_, r) => (
                  <Space size={4}>
                    <Button size="small" type="link" onClick={() => navigate(`/knowledge/${r.id}`)}>
                      进入工作区
                    </Button>
                    <Button size="small" type="link" onClick={() => setAclTarget(r)}>
                      数据权限
                    </Button>
                  </Space>
                ),
              },
            ]}
          />
        )}
      />

      <Modal
        open={open}
        title="新建知识库"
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
          initialValues={{egressPolicy: 'CLOUD_ALLOWED', embeddingModel: 'bge-m3', visibility: 'PRIVATE', description: ''}}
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
          <Form.Item name="visibility" label="数据可见策略" rules={[{required: true}]}>
            <Select
              options={[
                {value: 'PRIVATE', label: '按组织/成员范围'},
                {value: 'PUBLIC_TENANT', label: '全租户公开只读'},
                {value: 'RESTRICTED', label: '机密隔离'},
              ]}
            />
          </Form.Item>
          <Form.Item
            name="embeddingModel"
            label="嵌入模型"
            rules={[{required: true, message: '请选择或填写嵌入模型'}]}
          >
            <AutoComplete options={embeddingOptions} placeholder="选择或输入嵌入模型别名" />
          </Form.Item>
          <Form.Item
            name="chatModel"
            label="对话模型"
            rules={[{required: true, message: '请选择或填写对话模型'}]}
          >
            <AutoComplete options={chatOptions} placeholder="选择或输入对话模型别名" />
          </Form.Item>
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
