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
import {Alert, Button, Form, Input, Modal, Select, Space, Tag, Typography} from 'antd'
import {useMemo, useState} from 'react'
import {lakehouseApi, type SemanticDatasetItem} from '../../api/lakehouse'
import {useYaoguangLocale} from '../../i18n/tianshuI18n'

interface DatasetFormValues {
  code: string
  name: string
  domainName: string
  catalogName: string
  schemaName: string
  tableName: string
  timeColumn: string
  orgColumn: string
  deptColumn: string
  dimensionsCsv: string
  measuresCsv: string
  description: string
}

export const DatasetsPage = () => {
  const {isEn} = useYaoguangLocale()
  const canWrite = useCapability('yaoguang.button.DatasetsPage.write')
  const {embedded} = useEmbeddedWorkbench()
  const queryClient = useQueryClient()
  const [draftKeyword, setDraftKeyword] = useState('')
  const [keyword, setKeyword] = useState('')
  const [domain, setDomain] = useState<string | undefined>()
  const [pageNo, setPageNo] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_WORKSPACE_PAGE_SIZE)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<SemanticDatasetItem | null>(null)
  const [form] = Form.useForm<DatasetFormValues>()

  const datasetsQuery = useQuery({
    queryKey: ['lakehouse', 'datasets', domain, keyword],
    queryFn: () => lakehouseApi.listDatasets({domain, keyword}),
  })

  const saveMutation = useMutation({
    mutationFn: (values: DatasetFormValues) => {
      const payload = {
        code: values.code.trim(),
        name: values.name.trim(),
        domainName: values.domainName,
        catalogName: values.catalogName,
        schemaName: values.schemaName,
        tableName: values.tableName.trim(),
        timeColumn: values.timeColumn?.trim() ?? '',
        orgColumn: values.orgColumn?.trim() ?? '',
        deptColumn: values.deptColumn?.trim() ?? '',
        dimensions: values.dimensionsCsv,
        measures: values.measuresCsv,
        description: values.description?.trim() ?? '',
      }
      return editing
        ? lakehouseApi.updateDataset(editing.id, payload)
        : lakehouseApi.createDataset(payload)
    },
    onSuccess: () => {
      setModalOpen(false)
      setEditing(null)
      void queryClient.invalidateQueries({queryKey: ['lakehouse', 'datasets']})
    },
  })

  const items = useMemo(() => datasetsQuery.data?.items ?? [], [datasetsQuery.data?.items])
  const paged = useMemo(() => {
    const start = (pageNo - 1) * pageSize
    return items.slice(start, start + pageSize)
  }, [items, pageNo, pageSize])

  const openCreate = () => {
    if (!canWrite) return
    setEditing(null)
    form.setFieldsValue({
      code: '',
      name: '',
      domainName: '网关调用域',
      catalogName: 'iceberg',
      schemaName: 'dws',
      tableName: '',
      timeColumn: 'dt',
      orgColumn: 'org_id',
      deptColumn: 'dept_id',
      dimensionsCsv: 'dt, service_name',
      measuresCsv: 'total_calls, error_calls',
      description: '',
    })
    setModalOpen(true)
  }

  const openEdit = (row: SemanticDatasetItem) => {
    if (!canWrite) return
    setEditing(row)
    form.setFieldsValue({
      code: row.code,
      name: row.name,
      domainName: row.domainName,
      catalogName: row.catalogName,
      schemaName: row.schemaName,
      tableName: row.tableName,
      timeColumn: row.timeColumn,
      orgColumn: row.orgColumn,
      deptColumn: row.deptColumn,
      dimensionsCsv: row.dimensions.join(', '),
      measuresCsv: row.measures.join(', '),
      description: row.description,
    })
    setModalOpen(true)
  }

  return (
    <div style={{flex: '1 1 0%', display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0}}>
      {!embedded && (
        <Typography.Title level={4} style={{marginTop: 0, marginBottom: 12}}>
          {isEn ? 'Semantic Datasets' : '数据集'}
        </Typography.Title>
      )}
      {saveMutation.isError && (
        <Alert type="error" showIcon style={{marginBottom: 12}} title={isEn ? 'Failed to save dataset' : '保存数据集失败，请检查字段与权限'} />
      )}
      <WorkspaceList
        ariaLabel={isEn ? 'Semantic Datasets' : '数据集'}
        preserveTableOnEmpty
        search={{
          loading: datasetsQuery.isFetching,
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
                  placeholder={isEn ? 'Dataset name, code, or table' : '数据集名称、编码或物理表名'}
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
                    {value: '企业经营总览', label: '企业经营总览'},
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
              {isEn ? 'New Dataset' : '新建数据集'}
            </Button>
          </Space>
        )}
        onRefresh={() => void datasetsQuery.refetch()}
        pageState={{
          loading: datasetsQuery.isLoading,
          error: datasetsQuery.isError ? datasetsQuery.error : null,
          empty: false,
          onRetry: () => void datasetsQuery.refetch(),
        }}
        pagination={{
          mode: 'page',
          current: pageNo,
          pageSize,
          total: items.length,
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
          <WorkspaceTable<SemanticDatasetItem>
            rowKey="id"
            loading={datasetsQuery.isLoading}
            locale={{emptyText: isEn ? 'No datasets' : '暂无语义数据集'}}
            dataSource={paged}
            columns={[
              {title: isEn ? 'Dataset Name' : '数据集名称', dataIndex: 'name', fieldType: 'text', width: 210, strong: true},
              {title: isEn ? 'Code' : '数据集编码', dataIndex: 'code', fieldType: 'text', width: 165, code: true},
              {title: isEn ? 'Domain' : '主题域', dataIndex: 'domainName', fieldType: 'enum', width: 130},
              {
                title: isEn ? 'Physical Table' : '绑定湖仓表',
                key: 'fqn',
                fieldType: 'text',
                width: 240,
                mono: true,
                render: (_: unknown, r) => `${r.catalogName}.${r.schemaName}.${r.tableName}`,
              },
              {
                title: isEn ? 'Row Policy' : '隔离与行级策略',
                key: 'policy',
                width: 190,
                render: (_: unknown, r) =>
                  r.publicDataset ? (
                    <Tag color="purple">官方公共只读</Tag>
                  ) : (
                    <Space size={4} wrap>
                      <Tag color="blue">{r.tenantColumn || 'tenant_id'}</Tag>
                      {r.orgColumn && <Tag>{r.orgColumn}</Tag>}
                      {r.deptColumn && <Tag>{r.deptColumn}</Tag>}
                    </Space>
                  ),
              },
              {
                title: isEn ? 'Dimensions' : '可分组维度',
                key: 'dims',
                width: 240,
                render: (_: unknown, r) => r.dimensions.slice(0, 5).map((d) => <Tag key={d}>{d}</Tag>),
              },
              {
                title: isEn ? 'Actions' : '操作',
                key: 'actions',
                width: 90,
                fixed: 'right',
                render: (_: unknown, r) => (
                  <Button size="small" disabled={!canWrite} onClick={() => openEdit(r)}>
                    {isEn ? 'Edit' : '编辑'}
                  </Button>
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
        title={editing ? (isEn ? 'Edit Dataset' : '编辑语义数据集') : (isEn ? 'New Dataset' : '新建语义数据集')}
        width={640}
      >
        <Form form={form} layout="vertical" onFinish={(v) => { if (canWrite) saveMutation.mutate(v) }}>
          <Space style={{display: 'flex'}} align="start">
            <Form.Item name="code" label={isEn ? 'Code' : '数据集编码'} rules={[{required: true}]} style={{flex: 1}}>
              <Input disabled={Boolean(editing)} placeholder="ds_gw_api" />
            </Form.Item>
            <Form.Item name="name" label={isEn ? 'Name' : '数据集名称'} rules={[{required: true}]} style={{flex: 1}}>
              <Input />
            </Form.Item>
          </Space>
          <Space style={{display: 'flex'}} align="start">
            <Form.Item name="domainName" label={isEn ? 'Domain' : '所属主题域'} rules={[{required: true}]} style={{flex: 1}}>
              <Select
                options={[
                  {value: '网关调用域', label: '网关调用域'},
                  {value: '会员营销域', label: '会员营销域'},
                  {value: '企业经营总览', label: '企业经营总览'},
                ]}
              />
            </Form.Item>
            <Form.Item name="catalogName" label="Catalog" rules={[{required: true}]} style={{width: 130}}>
              <Select options={[{value: 'iceberg', label: 'iceberg'}, {value: 'internal', label: 'internal'}]} />
            </Form.Item>
            <Form.Item name="schemaName" label="Schema" rules={[{required: true}]} style={{width: 130}}>
              <Select options={[{value: 'dws', label: 'dws'}, {value: 'ads', label: 'ads'}, {value: 'dwd', label: 'dwd'}]} />
            </Form.Item>
          </Space>
          <Space style={{display: 'flex'}} align="start">
            <Form.Item name="tableName" label={isEn ? 'Table Name' : '物理表名'} rules={[{required: true}]} style={{flex: 2}}>
              <Input placeholder="dws_gw_api_1d" />
            </Form.Item>
            <Form.Item name="timeColumn" label={isEn ? 'Date Column' : '业务日期列'} style={{flex: 1}}>
              <Input placeholder="dt" />
            </Form.Item>
          </Space>
          <Space style={{display: 'flex'}} align="start">
            <Form.Item name="orgColumn" label={isEn ? 'Org Column' : '组织权限列'} style={{flex: 1}}>
              <Input placeholder="org_id" />
            </Form.Item>
            <Form.Item name="deptColumn" label={isEn ? 'Dept Column' : '部门权限列'} style={{flex: 1}}>
              <Input placeholder="dept_id" />
            </Form.Item>
          </Space>
          <Form.Item name="dimensionsCsv" label={isEn ? 'Allowed Dimensions (comma-separated)' : '允许下钻维度列（逗号分隔）'} rules={[{required: true}]}>
            <Input placeholder="dt, service_name, endpoint_pattern" />
          </Form.Item>
          <Form.Item name="measuresCsv" label={isEn ? 'Allowed Measures (comma-separated)' : '允许聚合度量列（逗号分隔）'} rules={[{required: true}]}>
            <Input placeholder="total_calls, error_calls, p95_latency_ms" />
          </Form.Item>
          <Form.Item name="description" label={isEn ? 'Description' : '口径备注'}>
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
