import {PlusOutlined, ReloadOutlined} from '@ant-design/icons'
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query'
import {
  DEFAULT_WORKSPACE_PAGE_SIZE,
  DEFAULT_WORKSPACE_PAGE_SIZE_OPTIONS,
  WorkspaceList,
  WorkspaceTable,
  useEmbeddedWorkbench,
} from '@stellar-enclosure/stellar-enclosure-web-shared'
import {Alert, Button, Form, Input, InputNumber, Modal, Popconfirm, Select, Space, Tag, Typography} from 'antd'
import {useMemo, useState} from 'react'
import {workspaceApi, type WorkspaceCategory} from '../../api/workspace'
import {useYaoguangPageI18n} from '../../i18n/tianshuI18n'

interface CategoryTreeNode extends WorkspaceCategory {
  children?: CategoryTreeNode[]
}

const CATEGORIES_FALLBACK = {
  'zh-CN': {
    pageTitle: '知识分类字典',
    deleteFailed: '删除失败',
    searchPlaceholder: '分类名称或编码',
    statusPlaceholder: '状态',
    statusActive: '启用',
    statusDisabled: '停用',
    createBtn: '新建分类',
    refreshBtn: '刷新',
    emptyText: '暂无知识分类',
    colName: '分类名称',
    colCode: '分类编码',
    colDesc: '说明',
    colSortOrder: '排序',
    colDocCount: '关联文档数',
    colStatus: '状态',
    colActions: '操作',
    actionAddChild: '新建子分类',
    actionEdit: '编辑',
    confirmDelete: '确认删除该分类？',
    actionDelete: '删除',
    modalEditTitle: '编辑分类 · {name}',
    modalNewChildTitle: '新建子分类',
    modalNewTitle: '新建分类',
    saveFailed: '保存失败',
    fieldNameLabel: '分类名称',
    fieldNameRequired: '请输入分类名称',
    fieldNamePlaceholder: '请输入分类名称',
    fieldCodeLabel: '分类编码（留空自动生成）',
    fieldCodePlaceholder: '例如：RD_ARCH',
    fieldParentLabel: '上级分类',
    fieldParentPlaceholder: '留空为根分类',
    fieldDescLabel: '分类说明',
    fieldSortOrderLabel: '排序值',
    fieldStatusLabel: '状态',
  },
  'en-US': {
    pageTitle: 'Categories',
    deleteFailed: 'Delete failed',
    searchPlaceholder: 'Category name or code',
    statusPlaceholder: 'Status',
    statusActive: 'Active',
    statusDisabled: 'Disabled',
    createBtn: 'New Category',
    refreshBtn: 'Refresh',
    emptyText: 'No categories',
    colName: 'Category Name',
    colCode: 'Code',
    colDesc: 'Description',
    colSortOrder: 'Sort Order',
    colDocCount: 'Documents',
    colStatus: 'Status',
    colActions: 'Actions',
    actionAddChild: 'Add Subcategory',
    actionEdit: 'Edit',
    confirmDelete: 'Delete this category?',
    actionDelete: 'Delete',
    modalEditTitle: 'Edit Category · {name}',
    modalNewChildTitle: 'New Subcategory',
    modalNewTitle: 'New Category',
    saveFailed: 'Save failed',
    fieldNameLabel: 'Category Name',
    fieldNameRequired: 'Please enter a category name',
    fieldNamePlaceholder: 'Enter category name',
    fieldCodeLabel: 'Category Code (auto-generated if blank)',
    fieldCodePlaceholder: 'e.g. RD_ARCH',
    fieldParentLabel: 'Parent Category',
    fieldParentPlaceholder: 'Leave empty for root category',
    fieldDescLabel: 'Description',
    fieldSortOrderLabel: 'Sort Order',
    fieldStatusLabel: 'Status',
  },
} as const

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
  const {t, isEn} = useYaoguangPageI18n('categories', CATEGORIES_FALLBACK)
  const {embedded} = useEmbeddedWorkbench()
  const queryClient = useQueryClient()
  const [draftKeyword, setDraftKeyword] = useState('')
  const [keyword, setKeyword] = useState('')
  const [statusFilter, setStatusFilter] = useState<'ACTIVE' | 'DISABLED' | undefined>()
  const [pageNo, setPageNo] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_WORKSPACE_PAGE_SIZE)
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

  const statusOptions = useMemo(() => [
    {value: 'ACTIVE' as const, label: t('statusActive')},
    {value: 'DISABLED' as const, label: t('statusDisabled')},
  ], [t])

  return (
    <div style={{flex: '1 1 0%', display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0}}>
      {!embedded && <Typography.Title level={4} style={{marginTop: 0, marginBottom: 12}}>{t('pageTitle')}</Typography.Title>}
      {remove.isError && (
        <Alert type="error" showIcon style={{marginBottom: 12}} title={remove.error instanceof Error ? remove.error.message : t('deleteFailed')} />
      )}
      <WorkspaceList
        ariaLabel={t('pageTitle')}
        preserveTableOnEmpty
        search={{
          onSearch: applyFilter,
          onReset: resetFilter,
          loading: categoriesQuery.isFetching,
          fields: [
            {
              key: 'keyword',
              label: isEn ? 'Keyword' : '关键词',
              control: (
                <Input
                  allowClear
                  placeholder={t('searchPlaceholder')}
                  aria-label={isEn ? 'Keyword' : '关键词'}
                  value={draftKeyword}
                  onChange={(e) => {
                    setDraftKeyword(e.target.value)
                    if (!e.target.value) {
                      setKeyword('')
                      setPageNo(1)
                    }
                  }}
                />
              ),
            },
            {
              key: 'status',
              label: t('colStatus'),
              control: (
                <Select
                  allowClear
                  placeholder={isEn ? 'Select' : '请选择'}
                  aria-label={t('colStatus')}
                  style={{width: '100%'}}
                  value={statusFilter}
                  onChange={(v) => {
                    setStatusFilter(v)
                    setPageNo(1)
                  }}
                  options={[...statusOptions]}
                />
              ),
            },
          ],
        }}
        actions={(
          <Space wrap>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => openCreate(null)}>
              {t('createBtn')}
            </Button>
            <Button icon={<ReloadOutlined />} onClick={() => void categoriesQuery.refetch()}>
              {t('refreshBtn')}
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
          <WorkspaceTable<CategoryTreeNode>
            rowKey="id"
            loading={categoriesQuery.isLoading}
            locale={{emptyText: t('emptyText')}}
            dataSource={pagedTree}
            expandable={{defaultExpandAllRows: true}}
            columns={[
              {title: t('colName'), dataIndex: 'name', fieldType: 'text', width: 220, strong: true},
              {title: t('colCode'), dataIndex: 'code', fieldType: 'text', width: 160, code: true},
              {title: t('colDesc'), dataIndex: 'description', fieldType: 'text', width: 260},
              {title: t('colSortOrder'), dataIndex: 'sortOrder', fieldType: 'number', align: 'right', width: 95, mono: true},
              {
                title: t('colDocCount'),
                dataIndex: 'documentCount',
                fieldType: 'number',
                align: 'right',
                width: 120,
                mono: true,
              },
              {
                title: t('colStatus'),
                dataIndex: 'status',
                fieldType: 'enum',
                filterOptions: [...statusOptions],
                width: 100,
                render: (v: string) => (
                  <Tag color={v === 'ACTIVE' ? 'green' : 'default'} style={{margin: 0}}>
                    {v === 'ACTIVE' ? t('statusActive') : t('statusDisabled')}
                  </Tag>
                ),
              },
              {
                title: t('colActions'),
                key: 'actions',
                isAction: true,
                width: 230,
                render: (_, record) => (
                  <>
                    <Button size="small" type="link" onClick={() => openCreate(record.id)}>{t('actionAddChild')}</Button>
                    <Button size="small" type="link" disabled={!record.canEdit} onClick={() => openEdit(record)}>{t('actionEdit')}</Button>
                    <Popconfirm title={t('confirmDelete')} onConfirm={() => remove.mutate(record.id)} disabled={!record.canEdit}>
                      <Button size="small" type="link" danger disabled={!record.canEdit}>{t('actionDelete')}</Button>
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
        title={editing ? t('modalEditTitle', {name: editing.name}) : (defaultParentId ? t('modalNewChildTitle') : t('modalNewTitle'))}
        onCancel={() => { setModalOpen(false); setEditing(null) }}
        onOk={() => form.submit()}
        confirmLoading={save.isPending}
        destroyOnHidden
      >
        {save.isError && (
          <Alert type="error" showIcon style={{marginBottom: 12}} title={save.error instanceof Error ? save.error.message : t('saveFailed')} />
        )}
        <Form form={form} layout="vertical" onFinish={(values) => save.mutate(values)}>
          <Form.Item name="name" label={t('fieldNameLabel')} rules={[{required: true, message: t('fieldNameRequired')}]}>
            <Input placeholder={t('fieldNamePlaceholder')} maxLength={128} />
          </Form.Item>
          {!editing && (
            <>
              <Form.Item name="code" label={t('fieldCodeLabel')}>
                <Input placeholder={t('fieldCodePlaceholder')} maxLength={64} />
              </Form.Item>
              <Form.Item name="parentId" label={t('fieldParentLabel')}>
                <Select
                  allowClear
                  placeholder={t('fieldParentPlaceholder')}
                  options={(categoriesQuery.data?.items ?? []).map((c) => ({value: c.id, label: `${c.name} (${c.code})`}))}
                />
              </Form.Item>
            </>
          )}
          <Form.Item name="description" label={t('fieldDescLabel')}>
            <Input.TextArea rows={2} maxLength={500} />
          </Form.Item>
          <Form.Item name="sortOrder" label={t('fieldSortOrderLabel')}>
            <InputNumber min={0} max={9999} style={{width: '100%'}} />
          </Form.Item>
          {editing && (
            <Form.Item name="status" label={t('fieldStatusLabel')}>
              <Select options={[...statusOptions]} />
            </Form.Item>
          )}
        </Form>
      </Modal>
    </div>
  )
}
