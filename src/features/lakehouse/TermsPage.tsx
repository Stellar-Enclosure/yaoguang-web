import {useCapability} from '../../app/capabilities'
import {PlusOutlined} from '@ant-design/icons'
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query'
import {
  DEFAULT_WORKSPACE_PAGE_SIZE,
  DEFAULT_WORKSPACE_PAGE_SIZE_OPTIONS,
  WorkspaceList,
  WorkspaceTable,
  useEmbeddedWorkbench,
} from '@stellar-enclosure/stellar-enclosure-web-shared'
import {Alert, Button, Form, Input, Modal, Popconfirm, Select, Space, Tag, Typography} from 'antd'
import {useState} from 'react'
import {lakehouseApi, type BusinessTermItem} from '../../api/lakehouse'
import {useYaoguangLocale} from '../../i18n/tianshuI18n'

interface TermFormValues {
  term: string
  synonymsCsv: string
  domainName: string
  mappedTarget: string
  definition: string
}

export const TermsPage = () => {
  const {isEn} = useYaoguangLocale()
  const canWrite = useCapability('yaoguang.button.TermsPage.write')
  const {embedded} = useEmbeddedWorkbench()
  const queryClient = useQueryClient()
  const [draftKeyword, setDraftKeyword] = useState('')
  const [keyword, setKeyword] = useState('')
  const [domain, setDomain] = useState<string | undefined>()
  const [pageNo, setPageNo] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_WORKSPACE_PAGE_SIZE)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<BusinessTermItem | null>(null)
  const [form] = Form.useForm<TermFormValues>()

  const termsQuery = useQuery({
    queryKey: ['lakehouse', 'terms', domain, keyword, pageNo, pageSize],
    queryFn: () => lakehouseApi.listTerms({domain, keyword, page: pageNo, pageSize}),
  })

  const saveMutation = useMutation({
    mutationFn: (values: TermFormValues) => {
      const payload = {
        term: values.term.trim(),
        synonyms: values.synonymsCsv,
        domainName: values.domainName,
        mappedTarget: values.mappedTarget?.trim() ?? '',
        definition: values.definition.trim(),
      }
      return editing ? lakehouseApi.updateTerm(editing.id, payload) : lakehouseApi.createTerm(payload)
    },
    onSuccess: () => {
      setModalOpen(false)
      setEditing(null)
      void queryClient.invalidateQueries({queryKey: ['lakehouse', 'terms']})
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => lakehouseApi.deleteTerm(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({queryKey: ['lakehouse', 'terms']})
    },
  })

  const openCreate = () => {
    if (!canWrite) return
    setEditing(null)
    form.setFieldsValue({term: '', synonymsCsv: '', domainName: '网关调用域', mappedTarget: '', definition: ''})
    setModalOpen(true)
  }

  const openEdit = (row: BusinessTermItem) => {
    if (!canWrite) return
    setEditing(row)
    form.setFieldsValue({
      term: row.term,
      synonymsCsv: row.synonyms.join(', '),
      domainName: row.domainName,
      mappedTarget: row.mappedTarget,
      definition: row.definition,
    })
    setModalOpen(true)
  }

  return (
    <div style={{flex: '1 1 0%', display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0}}>
      {!embedded && (
        <Typography.Title level={4} style={{marginTop: 0, marginBottom: 12}}>
          {isEn ? 'Business Glossary' : '业务术语'}
        </Typography.Title>
      )}
      {saveMutation.isError && (
        <Alert type="error" showIcon style={{marginBottom: 12}} title={isEn ? 'Failed to save term' : '保存业务术语失败'} />
      )}
      <WorkspaceList
        ariaLabel={isEn ? 'Business Glossary' : '业务术语'}
        preserveTableOnEmpty
        search={{
          loading: termsQuery.isFetching,
          onSearch: () => {
            setKeyword(draftKeyword.trim())
            setPageNo(1)
          },
          onReset: () => {
            setDraftKeyword('')
            setKeyword('')
            setDomain(undefined)
            setPageNo(1)
          },
          fields: [
            {
              key: 'keyword',
              label: isEn ? 'Keyword' : '关键词',
              control: (
                <Input
                  allowClear
                  placeholder={isEn ? 'Term, synonym, or definition' : '术语名称、同义词或口径说明'}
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
              key: 'domain',
              label: isEn ? 'Domain' : '主题域',
              control: (
                <Select
                  allowClear
                  style={{width: '100%'}}
                  placeholder={isEn ? 'All Domains' : '全部主题域'}
                  aria-label={isEn ? 'Domain' : '主题域'}
                  value={domain}
                  onChange={(v) => {
                    setDomain(v)
                    setPageNo(1)
                  }}
                  options={[
                    {value: '公共维度', label: '公共维度'},
                    {value: '网关调用域', label: '网关调用域'},
                    {value: '会员营销域', label: '会员营销域'},
                    {value: '官方公共数据', label: '官方公共数据'},
                  ]}
                />
              ),
            },
          ],
        }}
        actions={(
          <Space wrap>
            <Button type="primary" icon={<PlusOutlined />} disabled={!canWrite} onClick={openCreate}>
              {isEn ? 'New Term' : '新建术语'}
            </Button>
          </Space>
        )}
        onRefresh={() => void termsQuery.refetch()}
        pageState={{
          loading: termsQuery.isLoading,
          error: termsQuery.isError ? termsQuery.error : null,
          empty: false,
          onRetry: () => void termsQuery.refetch(),
        }}
        pagination={{
          mode: 'page',
          current: pageNo,
          pageSize,
          total: termsQuery.data?.total ?? 0,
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
          <WorkspaceTable<BusinessTermItem>
            rowKey="id"
            loading={termsQuery.isLoading}
            locale={{emptyText: isEn ? 'No business terms' : '暂无业务术语'}}
            dataSource={[...(termsQuery.data?.items ?? [])]}
            columns={[
              {title: isEn ? 'Term' : '标准术语', dataIndex: 'term', fieldType: 'text', width: 180, strong: true},
              {
                title: isEn ? 'Synonyms' : '问数同义词',
                key: 'synonyms',
                width: 220,
                render: (_: unknown, r) => r.synonyms.map((s) => <Tag key={s}>{s}</Tag>),
              },
              {title: isEn ? 'Domain' : '所属域', dataIndex: 'domainName', fieldType: 'enum', width: 130},
              {title: isEn ? 'Mapped Metric / Field' : '映射指标 / 字段', dataIndex: 'mappedTarget', fieldType: 'text', width: 165, code: true},
              {title: isEn ? 'Definition' : '统一口径定义', dataIndex: 'definition', fieldType: 'text', width: 340},
              {
                title: isEn ? 'Actions' : '操作',
                key: 'actions',
                width: 140,
                fixed: 'right',
                render: (_: unknown, r) => (
                  <Space size={4}>
                    <Button size="small" disabled={!canWrite} onClick={() => openEdit(r)}>
                      {isEn ? 'Edit' : '编辑'}
                    </Button>
                    <Popconfirm
                      title={isEn ? 'Delete this term?' : '确认删除该术语？'}
                      disabled={!canWrite}
                      onConfirm={() => { if (canWrite) deleteMutation.mutate(r.id) }}
                    >
                      <Button size="small" danger disabled={!canWrite}>
                        {isEn ? 'Delete' : '删除'}
                      </Button>
                    </Popconfirm>
                  </Space>
                ),
              },
            ]}
          />
        )}
      />

      <Modal
        open={modalOpen && canWrite}
        onCancel={() => setModalOpen(false)}
        onOk={() => void form.submit()}
        confirmLoading={saveMutation.isPending}
        title={editing ? (isEn ? 'Edit Term' : '编辑业务术语') : (isEn ? 'New Term' : '新建业务术语')}
      >
        <Form form={form} layout="vertical" onFinish={(v) => { if (canWrite) saveMutation.mutate(v) }}>
          <Form.Item name="term" label={isEn ? 'Standard Term' : '标准术语名称'} rules={[{required: true}]}>
            <Input />
          </Form.Item>
          <Form.Item name="synonymsCsv" label={isEn ? 'Synonyms (comma-separated)' : '同义词 / 口语表达（逗号分隔）'}>
            <Input placeholder="日活, 活跃客户" />
          </Form.Item>
          <Space style={{display: 'flex'}} align="start">
            <Form.Item name="domainName" label={isEn ? 'Domain' : '所属主题域'} rules={[{required: true}]} style={{flex: 1}}>
              <Select
                options={[
                  {value: '公共维度', label: '公共维度'},
                  {value: '网关调用域', label: '网关调用域'},
                  {value: '会员营销域', label: '会员营销域'},
                  {value: '官方公共数据', label: '官方公共数据'},
                ]}
              />
            </Form.Item>
            <Form.Item name="mappedTarget" label={isEn ? 'Mapped Metric/Field' : '绑定指标或字段编码'} style={{flex: 1}}>
              <Input placeholder="dau_users" />
            </Form.Item>
          </Space>
          <Form.Item name="definition" label={isEn ? 'Definition' : '统一口径定义'} rules={[{required: true}]}>
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
