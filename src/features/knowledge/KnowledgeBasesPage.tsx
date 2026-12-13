import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query'
import {WorkspaceList, useEmbeddedWorkbench} from '@stellar-enclosure/stellar-enclosure-web-shared'
import {Alert, AutoComplete, Button, Form, Input, Modal, Select, Space, Table, Tag, Typography} from 'antd'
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

export const KnowledgeBasesPage = () => {
  const {embedded} = useEmbeddedWorkbench()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const createFields = useWritableFields('KnowledgeBaseCreateCommandDTO')
  const canCreate = useCapability('yaoguang.button.KnowledgeBasesPage.canCreate') && createFields
  const [search, setSearch] = useState('')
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
  const scopeQuery = useQuery({
    queryKey: ['workspace', 'my-data-scope'],
    queryFn: ({signal}) => workspaceApi.myDataScope(signal),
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
      embeds.unshift({value: 'bge-m3', label: 'bge-m3 (1024 维 · 集群本地 CPU)'})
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

  const items = bases.data?.items ?? []
  const conflict = create.error instanceof GatewayApiError && create.error.status === 409
  const scope = scopeQuery.data

  return (
    <>
      {!embedded && <Typography.Title level={4} style={{marginTop: 0}}>知识库工作区</Typography.Title>}
      {scope && (
        <Alert
          type="info"
          showIcon
          style={{marginBottom: 12}}
          title={`数据权限生效中：${scope.realName} (${scope.username}) · 范围 ${scope.superAdmin ? 'ALL (全租户)' : (scope.menuScopes['yaoguang.page.knowledge']?.scope ?? 'SELF')}`}
          description="点击知识库名称进入「树状分组 + 文件上传 + 在线文本填写 + 分块预览 + 三层数据权限」双栏工作台。"
        />
      )}
      <WorkspaceList
        ariaLabel="知识库工作区"
        filters={(
          <Input.Search
            allowClear
            placeholder="按知识库名称检索"
            aria-label="知识库名称"
            onChange={(event) => setSearch(event.target.value)}
            onSearch={(value) => setSearch(value)}
          />
        )}
        toolbar={(
          <Space>
            <Button onClick={() => void bases.refetch()}>刷新</Button>
            <Button
              type="primary"
              disabled={!canCreate}
              title={canCreate ? undefined : '当前账号缺少 yuheng:knowledge:write 能力'}
              onClick={() => setOpen(true)}
            >
              新建知识库
            </Button>
          </Space>
        )}
        pageState={{
          loading: bases.isLoading,
          error: bases.isError ? bases.error : null,
          empty: !bases.isLoading && !bases.isError && items.length === 0,
          emptyDescription: '暂无可访问的知识库，点击右上角「新建知识库」或联系管理员授予数据权限',
          onRetry: () => void bases.refetch(),
        }}
        table={(
          <Table<WorkspaceKnowledgeBase>
            rowKey="id"
            dataSource={[...items]}
            pagination={false}
            columns={[
              {
                title: '知识库名称',
                dataIndex: 'name',
                render: (_, record) => (
                  <Space direction="vertical" size={0}>
                    <Typography.Link strong onClick={() => navigate(`/knowledge/${record.id}`)}>
                      {record.name}
                    </Typography.Link>
                    {record.description && <Typography.Text type="secondary" style={{fontSize: 12}}>{record.description}</Typography.Text>}
                  </Space>
                ),
              },
              {
                title: '数据可见策略',
                dataIndex: 'visibility',
                render: (v: KbVisibility) => {
                  const cfg = VISIBILITY_LABELS[v] ?? VISIBILITY_LABELS.PRIVATE
                  return <Tag color={cfg.color}>{cfg.label}</Tag>
                },
              },
              {
                title: '我的权限',
                dataIndex: 'effectiveRole',
                render: (v: string) => <Tag color={v === 'MANAGER' ? 'gold' : v === 'EDITOR' ? 'blue' : 'default'}>{v}</Tag>,
              },
              {
                title: '目录 / 文档 / 分块',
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
                render: (_, r) => (
                  <Space direction="vertical" size={0}>
                    <Typography.Text style={{fontSize: 12}}>{`向量：${r.embeddingModel}${r.dimensions ? ` (${r.dimensions}维)` : ''}`}</Typography.Text>
                    <Typography.Text type="secondary" style={{fontSize: 12}}>{`对话：${r.chatModel} · ${r.egressPolicy}`}</Typography.Text>
                  </Space>
                ),
              },
              {
                title: '操作',
                width: 190,
                render: (_, r) => (
                  <Space>
                    <Button size="small" type="primary" ghost onClick={() => navigate(`/knowledge/${r.id}`)}>
                      进入工作区
                    </Button>
                    <Button size="small" onClick={() => setAclTarget(r)}>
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
        okText="创建并进入"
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
            <Input aria-label="知识库名称字段" placeholder="例如：星垣平台研发知识库" />
          </Form.Item>
          <Form.Item name="description" label="说明">
            <Input.TextArea aria-label="知识库说明" rows={2} maxLength={2000} showCount />
          </Form.Item>
          <Form.Item name="visibility" label="初始数据可见策略" rules={[{required: true}]}>
            <Select
              options={[
                {value: 'PRIVATE', label: '按组织 RBAC3 数据范围 + 显式共享名单（推荐）'},
                {value: 'PUBLIC_TENANT', label: '全租户公开只读（全员可查与问 AI）'},
                {value: 'RESTRICTED', label: '机密隔离（仅显式授权名单可见）'},
              ]}
            />
          </Form.Item>
          <Form.Item
            name="embeddingModel"
            label="嵌入模型 alias（本地 CPU bge-m3）"
            extra="嵌入始终走玉衡 LOCAL 本地渠道，不回落云端。"
            rules={[{required: true, message: '请选择或填写嵌入模型'}]}
          >
            <AutoComplete
              options={embeddingOptions}
              placeholder="选择或输入嵌入模型别名，如 bge-m3"
            />
          </Form.Item>
          <Form.Item
            name="chatModel"
            label="对话模型 alias（玉衡 OpenAI 规范接入）"
            rules={[{required: true, message: '请选择或填写对话模型'}]}
          >
            <AutoComplete
              options={chatOptions}
              placeholder="选择或输入玉衡已发布的 Chat 模型别名"
            />
          </Form.Item>
          <Form.Item name="egressPolicy" label="生成上下文出域策略" rules={[{required: true}]}>
            <Select
              aria-label="出域策略"
              options={knowledgeEgressPolicyValues.map((value) => ({
                value,
                label: value === 'CLOUD_ALLOWED' ? 'CLOUD_ALLOWED（允许路由至玉衡云端 OpenAI 模型）' : 'LOCAL_ONLY（仅限本地模型）',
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
    </>
  )
}
