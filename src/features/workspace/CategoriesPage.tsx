import {PlusOutlined, ReloadOutlined} from '@ant-design/icons'
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query'
import {WorkspaceList, WorkspaceTable, useEmbeddedWorkbench} from '@stellar-enclosure/stellar-enclosure-web-shared'
import {Alert, Button, Form, Input, InputNumber, Modal, Popconfirm, Select, Space, Tag, Typography} from 'antd'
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
  const [draftKeyword, setDraftKeyword] = useState('')
  const [keyword, setKeyword] = useState('')
  const [statusFilter, setStatusFilter] = useState<'ACTIVE' | 'DISABLED' | undefined>()
  const [pageNo, setPageNo] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<WorkspaceCategory | null>(null)
  const [defaultParentId, setDefaultParentId] = useState<string | null>(null)
  const [form] = Form.useForm<{name: string; code?: string; parentId?: string | null; description?: string; sortOrder?: number; status?: 'ACTIVE' | 'DISABLED'}>()

  const categoriesQuery = useQuery({
    queryKey: ['workspace', 'categories'],
    queryFn: ({signal}) => workspaceApi.listCategories(signal),
  })

  const filteredTree = useMemo(() => {
    const raw = categoriesQuery.data?.items ?? []
    const kw = keyword.trim().toLowerCase()
    if (!kw && !statusFilter) {
      return buildCategoryTree(raw)
    }
    const matched = raw.filter((item) => {
      const kwOk = !kw || item.name.toLowerCase().includes(kw) || item.code.toLowerCase().includes(kw)
      const statusOk = !statusFilter || item.status === statusFilter
      return kwOk && statusOk
    })
    return buildCategoryTree(matched)
  }, [categoriesQuery.data, keyword, statusFilter])

  const pagedTree = useMemo(() => {
    const start = (pageNo - 1) * pageSize
    return filteredTree.slice(start, start + pageSize)
  }, [filteredTree, pageNo, pageSize])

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

  const applyFilter = () => {
    setKeyword(draftKeyword.trim())
    setPageNo(1)
  }

  const resetFilter = () => {
    setDraftKeyword('')
    setKeyword('')
    setStatusFilter(undefined)
    setPageNo(1)
  }

  return (
    <div style={{flex: '1 1 0%', display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0}}>
      {!embedded && <Typography.Title level={4} style={{marginTop: 0, marginBottom: 12}}>知识分类字典</Typography.Title>}
      {remove.isError && (
        <Alert type="error" showIcon style={{marginBottom: 12}} title={remove.error instanceof Error ? remove.error.message : '删除失败'} />
      )}
      <WorkspaceList
        ariaLabel="知识分类字典"
        preserveTableOnEmpty
        search={{
          onSearch: applyFilter,
          onReset: resetFilter,
          loading: categoriesQuery.isFetching,
          items: [
            <Input
              key="keyword"
              allowClear
              placeholder="分类名称或编码"
              value={draftKeyword}
              onChange={(e) => {
                setDraftKeyword(e.target.value)
                if (!e.target.value) {
                  setKeyword('')
                  setPageNo(1)
                }
              }}
            />,
            <Select
              key="status"
              allowClear
              placeholder="状态"
              style={{width: '100%'}}
              value={statusFilter}
              onChange={(v) => {
                setStatusFilter(v)
                setPageNo(1)
              }}
              options={[
                {value: 'ACTIVE', label: '启用'},
                {value: 'DISABLED', label: '停用'},
              ]}
            />,
          ],
        }}
        actions={(
          <Space wrap>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => openCreate(null)}>
              新建分类
            </Button>
            <Button icon={<ReloadOutlined />} onClick={() => void categoriesQuery.refetch()}>
              刷新
            </Button>
          </Space>
        )}
        pageState={{
          loading: categoriesQuery.isLoading,
          error: categoriesQuery.isError ? categoriesQuery.error : null,
          empty: false,
          onRetry: () => void categoriesQuery.refetch(),
        }}
        pagination={{
          mode: 'page',
          current: pageNo,
          pageSize,
          total: filteredTree.length,
          showSizeChanger: true,
          pageSizeOptions: [10, 20, 50],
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
          <WorkspaceTable<CategoryTreeNode>
            rowKey="id"
            loading={categoriesQuery.isLoading}
            locale={{emptyText: '暂无知识分类'}}
            dataSource={pagedTree}
            expandable={{defaultExpandAllRows: true}}
            columns={[
              {title: '分类名称', dataIndex: 'name', fieldType: 'text', width: 220, strong: true},
              {title: '分类编码', dataIndex: 'code', fieldType: 'text', width: 160, code: true},
              {title: '说明', dataIndex: 'description', fieldType: 'text', width: 260},
              {title: '排序', dataIndex: 'sortOrder', fieldType: 'number', align: 'right', width: 95, mono: true},
              {
                title: '关联文档数',
                dataIndex: 'documentCount',
                fieldType: 'number',
                align: 'right',
                width: 120,
                mono: true,
              },
              {
                title: '状态',
                dataIndex: 'status',
                fieldType: 'enum',
                filterOptions: [
                  {value: 'ACTIVE', label: '启用'},
                  {value: 'DISABLED', label: '停用'},
                ],
                width: 100,
                render: (v: string) => <Tag color={v === 'ACTIVE' ? 'green' : 'default'} style={{margin: 0}}>{v === 'ACTIVE' ? '启用' : '停用'}</Tag>,
              },
              {
                title: '操作',
                key: 'actions',
                isAction: true,
                width: 210,
                render: (_, record) => (
                  <>
                    <Button size="small" type="link" onClick={() => openCreate(record.id)}>新建子分类</Button>
                    <Button size="small" type="link" disabled={!record.canEdit} onClick={() => openEdit(record)}>编辑</Button>
                    <Popconfirm title="确认删除该分类？" onConfirm={() => remove.mutate(record.id)} disabled={!record.canEdit}>
                      <Button size="small" type="link" danger disabled={!record.canEdit}>删除</Button>
                    </Popconfirm>
                  </>
                ),
              },
            ]}
          />
        )}
      />

      <Modal
        open={modalOpen}
        title={editing ? `编辑分类 · ${editing.name}` : (defaultParentId ? '新建子分类' : '新建分类')}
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
            <Input placeholder="请输入分类名称" maxLength={128} />
          </Form.Item>
          {!editing && (
            <>
              <Form.Item name="code" label="分类编码（留空自动生成）">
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
    </div>
  )
}
