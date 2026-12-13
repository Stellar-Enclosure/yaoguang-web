import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query'
import {useEmbeddedWorkbench} from '@stellar-enclosure/stellar-enclosure-web-shared'
import {Alert, Button, Card, Form, Input, InputNumber, Modal, Popconfirm, Select, Space, Table, Tag, Typography} from 'antd'
import {useMemo, useState} from 'react'
import {workspaceApi, type WorkspaceCategory} from '../../api/workspace'

interface CategoryTreeNode extends WorkspaceCategory {
  children?: CategoryTreeNode[]
}

const buildCategoryTree = (items: readonly WorkspaceCategory[]): CategoryTreeNode[] => {
  const byId = new Map<string, CategoryTreeNode>()
  for (const item of items) {
    byId.set(item.id, {...item})
  }
  const roots: CategoryTreeNode[] = []
  for (const node of byId.values()) {
    if (node.parentId && byId.has(node.parentId)) {
      const parent = byId.get(node.parentId)!
      parent.children = [...(parent.children ?? []), node]
    } else {
      roots.push(node)
    }
  }
  return roots
}

export const CategoriesPage = () => {
  const {embedded} = useEmbeddedWorkbench()
  const queryClient = useQueryClient()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<WorkspaceCategory | null>(null)
  const [defaultParentId, setDefaultParentId] = useState<string | null>(null)
  const [form] = Form.useForm<{name: string; code?: string; parentId?: string | null; description?: string; sortOrder?: number; status?: 'ACTIVE' | 'DISABLED'}>()

  const categoriesQuery = useQuery({
    queryKey: ['workspace', 'categories'],
    queryFn: ({signal}) => workspaceApi.listCategories(signal),
  })

  const treeData = useMemo(() => buildCategoryTree(categoriesQuery.data?.items ?? []), [categoriesQuery.data])

  const save = useMutation({
    mutationFn: (values: {name: string; code?: string; parentId?: string | null; description?: string; sortOrder?: number; status?: 'ACTIVE' | 'DISABLED'}) =>
      editing
        ? workspaceApi.updateCategory(editing.id, {
            name: values.name,
            description: values.description,
            sortOrder: values.sortOrder,
            status: values.status,
          })
        : workspaceApi.createCategory({
            name: values.name,
            code: values.code,
            parentId: values.parentId ?? null,
            description: values.description,
            sortOrder: values.sortOrder,
          }),
    onSuccess: async () => {
      setModalOpen(false)
      setEditing(null)
      form.resetFields()
      await queryClient.invalidateQueries({queryKey: ['workspace', 'categories']})
    },
  })

  const remove = useMutation({
    mutationFn: (id: string) => workspaceApi.deleteCategory(id),
    onSuccess: () => queryClient.invalidateQueries({queryKey: ['workspace', 'categories']}),
  })

  const openCreate = (parentId: string | null) => {
    setEditing(null)
    setDefaultParentId(parentId)
    form.setFieldsValue({name: '', code: '', parentId, description: '', sortOrder: 10, status: 'ACTIVE'})
    setModalOpen(true)
  }

  const openEdit = (cat: WorkspaceCategory) => {
    setEditing(cat)
    setDefaultParentId(cat.parentId)
    form.setFieldsValue({
      name: cat.name,
      code: cat.code,
      parentId: cat.parentId,
      description: cat.description,
      sortOrder: cat.sortOrder,
      status: cat.status,
    })
    setModalOpen(true)
  }

  return (
    <Space direction="vertical" size="middle" style={{width: '100%'}}>
      {!embedded && <Typography.Title level={4} style={{margin: 0}}>知识分类字典</Typography.Title>}
      <Card
        title="树状知识分类体系"
        extra={(
          <Space>
            <Button onClick={() => void categoriesQuery.refetch()}>刷新</Button>
            <Button type="primary" onClick={() => openCreate(null)}>新建根分类</Button>
          </Space>
        )}
      >
        <Alert
          type="info"
          showIcon
          style={{marginBottom: 16}}
          title="横向业务分类用于跨知识库归类、检索过滤与数据权限管控"
          description="支持无限级树状分类（如：企业制度、技术架构、产品手册、运维 SOP、客服 FAQ），新建的分类可直接在知识库文档上传、在线文本填写和 RAG 问答筛选中使用。"
        />
        {remove.isError && (
          <Alert type="error" showIcon style={{marginBottom: 12}} title={remove.error instanceof Error ? remove.error.message : '删除失败'} />
        )}
        <Table<CategoryTreeNode>
          rowKey="id"
          loading={categoriesQuery.isLoading}
          dataSource={treeData}
          pagination={false}
          expandable={{defaultExpandAllRows: true}}
          locale={{emptyText: '暂无知识分类，点击右上角「新建根分类」创建业务分类体系'}}
          columns={[
            {title: '分类名称', dataIndex: 'name'},
            {title: '分类编码', dataIndex: 'code', render: (v: string) => <Tag>{v}</Tag>},
            {title: '说明', dataIndex: 'description', render: (v: string) => v || '—'},
            {title: '排序', dataIndex: 'sortOrder', width: 80},
            {
              title: '关联文档数',
              dataIndex: 'documentCount',
              width: 110,
              render: (v: number) => <Tag color="blue">{v}</Tag>,
            },
            {
              title: '状态',
              dataIndex: 'status',
              width: 90,
              render: (v: string) => <Tag color={v === 'ACTIVE' ? 'green' : 'default'}>{v === 'ACTIVE' ? '启用' : '停用'}</Tag>,
            },
            {
              title: '操作',
              width: 240,
              render: (_, record) => (
                <Space>
                  <Button size="small" type="link" onClick={() => openCreate(record.id)}>新建子分类</Button>
                  <Button size="small" type="link" disabled={!record.canEdit} onClick={() => openEdit(record)}>编辑</Button>
                  <Popconfirm title="确认删除该分类？" onConfirm={() => remove.mutate(record.id)} disabled={!record.canEdit}>
                    <Button size="small" type="link" danger disabled={!record.canEdit}>删除</Button>
                  </Popconfirm>
                </Space>
              ),
            },
          ]}
        />
      </Card>

      <Modal
        open={modalOpen}
        title={editing ? `编辑分类 · ${editing.name}` : (defaultParentId ? '新建子分类' : '新建根分类')}
        onCancel={() => { setModalOpen(false); setEditing(null) }}
        onOk={() => form.submit()}
        confirmLoading={save.isPending}
        destroyOnHidden
      >
        {save.isError && (
          <Alert type="error" showIcon style={{marginBottom: 12}} title={save.error instanceof Error ? save.error.message : '保存失败'} />
        )}
        <Form form={form} layout="vertical" onFinish={(values) => save.mutate(values)}>
          <Form.Item name="name" label="分类名称" rules={[{required: true, message: '请输入分类名称'}]}>
            <Input placeholder="例如：研发架构规范、人力资源制度、客户 FAQ" maxLength={128} />
          </Form.Item>
          {!editing && (
            <>
              <Form.Item name="code" label="分类编码（可选，留空自动生成）">
                <Input placeholder="例如：RD_ARCH" maxLength={64} />
              </Form.Item>
              <Form.Item name="parentId" label="上级分类">
                <Select
                  allowClear
                  placeholder="留空为根分类"
                  options={(categoriesQuery.data?.items ?? []).map((c) => ({value: c.id, label: `${c.name} (${c.code})`}))}
                />
              </Form.Item>
            </>
          )}
          <Form.Item name="description" label="分类说明">
            <Input.TextArea rows={2} maxLength={500} />
          </Form.Item>
          <Form.Item name="sortOrder" label="排序值">
            <InputNumber min={0} max={9999} style={{width: '100%'}} />
          </Form.Item>
          {editing && (
            <Form.Item name="status" label="状态">
              <Select options={[{value: 'ACTIVE', label: '启用'}, {value: 'DISABLED', label: '停用'}]} />
            </Form.Item>
          )}
        </Form>
      </Modal>
    </Space>
  )
}
