import {useCapability} from '../../app/capabilities'
import {EyeOutlined, SyncOutlined} from '@ant-design/icons'
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query'
import {
  DEFAULT_WORKSPACE_PAGE_SIZE,
  DEFAULT_WORKSPACE_PAGE_SIZE_OPTIONS,
  WorkspaceList,
  WorkspaceTable,
  useEmbeddedWorkbench,
} from '@stellar-enclosure/stellar-enclosure-web-shared'
import {
  Alert,
  Button,
  Descriptions,
  Drawer,
  Form,
  Input,
  Modal,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
  Typography,
} from 'antd'
import {useState} from 'react'
import {lakehouseApi, type CatalogTableItem} from '../../api/lakehouse'
import {useYaoguangLocale} from '../../i18n/tianshuI18n'

const SENSITIVITY_COLOR: Record<string, string> = {
  L1: 'default',
  L2: 'processing',
  L3: 'warning',
  L4: 'error',
}

export const DataCatalogPage = () => {
  const {isEn} = useYaoguangLocale()
  const canSync = useCapability('yaoguang.button.DataCatalogPage.sync')
  const canWrite = useCapability('yaoguang.button.DataCatalogPage.write')
  const canSample = useCapability('yaoguang.button.DataCatalogPage.sample')
  const {embedded} = useEmbeddedWorkbench()
  const queryClient = useQueryClient()
  const [draftKeyword, setDraftKeyword] = useState('')
  const [keyword, setKeyword] = useState('')
  const [layer, setLayer] = useState<string | undefined>()
  const [domain, setDomain] = useState<string | undefined>()
  const [pageNo, setPageNo] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_WORKSPACE_PAGE_SIZE)
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null)
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [form] = Form.useForm<{description: string; sensitivityLevel: string}>()

  const catalogQuery = useQuery({
    queryKey: ['lakehouse', 'catalog', layer, domain, keyword, pageNo, pageSize],
    queryFn: () => lakehouseApi.listCatalogTables({layer, domain, keyword, page: pageNo, pageSize}),
  })

  const detailQuery = useQuery({
    queryKey: ['lakehouse', 'catalog-detail', selectedTableId],
    queryFn: () => lakehouseApi.getCatalogTable(selectedTableId!),
    enabled: Boolean(selectedTableId),
  })

  const previewQuery = useQuery({
    queryKey: ['lakehouse', 'catalog-preview', selectedTableId],
    queryFn: () => lakehouseApi.previewCatalogTable(selectedTableId!),
    enabled: Boolean(selectedTableId) && canSample,
  })

  const syncMutation = useMutation({
    mutationFn: () => lakehouseApi.syncCatalog(),
    onSuccess: () => {
      void queryClient.invalidateQueries({queryKey: ['lakehouse', 'catalog']})
    },
  })

  const updateMutation = useMutation({
    mutationFn: (values: {description: string; sensitivityLevel: string}) =>
      lakehouseApi.updateCatalogTable(selectedTableId!, values),
    onSuccess: () => {
      setEditModalOpen(false)
      void queryClient.invalidateQueries({queryKey: ['lakehouse', 'catalog']})
      void queryClient.invalidateQueries({queryKey: ['lakehouse', 'catalog-detail', selectedTableId]})
    },
  })

  return (
    <div style={{flex: '1 1 0%', display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0}}>
      {!embedded && (
        <Typography.Title level={4} style={{marginTop: 0, marginBottom: 12}}>
          {isEn ? 'Data Catalog' : '数据目录'}
        </Typography.Title>
      )}
      {syncMutation.isError && (
        <Alert type="error" showIcon style={{marginBottom: 12}} title={isEn ? 'Metadata sync failed' : '目录元数据同步失败'} />
      )}
      <WorkspaceList
        ariaLabel={isEn ? 'Data Catalog' : '数据目录'}
        preserveTableOnEmpty
        search={{
          loading: catalogQuery.isFetching,
          onSearch: () => {
            setKeyword(draftKeyword.trim())
            setPageNo(1)
          },
          onReset: () => {
            setDraftKeyword('')
            setKeyword('')
            setLayer(undefined)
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
                  placeholder={isEn ? 'Table, column, or description' : '表名、字段名或业务说明'}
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
              key: 'layer',
              label: isEn ? 'Layer' : '数仓分层',
              control: (
                <Select
                  allowClear
                  style={{width: '100%'}}
                  placeholder={isEn ? 'All Layers' : '全部分层'}
                  aria-label={isEn ? 'Layer' : '数仓分层'}
                  value={layer}
                  onChange={(v) => {
                    setLayer(v)
                    setPageNo(1)
                  }}
                  options={[
                    {value: 'ads', label: 'ADS (内部加速层)'},
                    {value: 'dws', label: 'DWS (主题汇总层)'},
                    {value: 'dwd', label: 'DWD (明细事实层)'},
                    {value: 'dim', label: 'DIM (一致性维度层)'},
                    {value: 'ods', label: 'ODS (贴源入湖层)'},
                    {value: 'public', label: 'PUBLIC (官方公共层)'},
                  ]}
                />
              ),
            },
            {
              key: 'domain',
              label: isEn ? 'Domain' : '数据域',
              control: (
                <Select
                  allowClear
                  style={{width: '100%'}}
                  placeholder={isEn ? 'All Domains' : '全部数据域'}
                  aria-label={isEn ? 'Domain' : '数据域'}
                  value={domain}
                  onChange={(v) => {
                    setDomain(v)
                    setPageNo(1)
                  }}
                  options={[
                    {value: '网关调用域', label: '网关调用域'},
                    {value: '会员营销域', label: '会员营销域'},
                    {value: '企业经营总览', label: '企业经营总览'},
                    {value: '公共维度', label: '公共维度'},
                    {value: '官方公共数据', label: '官方公共数据'},
                  ]}
                />
              ),
            },
          ],
        }}
        actions={(
          <Space wrap>
            <Button
              type="primary"
              icon={<SyncOutlined />}
              disabled={!canSync}
              loading={syncMutation.isPending}
              onClick={() => { if (canSync) syncMutation.mutate() }}
            >
              {isEn ? 'Sync Metadata' : '同步湖仓元数据'}
            </Button>
          </Space>
        )}
        onRefresh={() => void catalogQuery.refetch()}
        pageState={{
          loading: catalogQuery.isLoading,
          error: catalogQuery.isError ? catalogQuery.error : null,
          empty: false,
          onRetry: () => void catalogQuery.refetch(),
        }}
        pagination={{
          mode: 'page',
          current: pageNo,
          pageSize,
          total: catalogQuery.data?.total ?? 0,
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
          <WorkspaceTable<CatalogTableItem>
            rowKey="id"
            loading={catalogQuery.isLoading}
            locale={{emptyText: isEn ? 'No catalog tables' : '暂无目录表'}}
            dataSource={[...(catalogQuery.data?.items ?? [])]}
            columns={[
              {
                title: isEn ? 'Table Name' : '表名称',
                dataIndex: 'tableName',
                fieldType: 'text',
                width: 230,
                strong: true,
                render: (val: unknown, row) => (
                  <Button type="link" style={{padding: 0, height: 'auto'}} onClick={() => setSelectedTableId(row.id)}>
                    {String(val)}
                  </Button>
                ),
              },
              {
                title: isEn ? 'Layer' : '分层',
                dataIndex: 'layer',
                fieldType: 'enum',
                width: 100,
                render: (v: unknown) => <Tag color="blue">{String(v).toUpperCase()}</Tag>,
              },
              {title: isEn ? 'Domain' : '主题域', dataIndex: 'domainName', fieldType: 'enum', width: 140},
              {title: isEn ? 'Format' : '存储格式', dataIndex: 'storageFormat', fieldType: 'enum', width: 150, code: true},
              {
                title: isEn ? 'Sensitivity' : '敏感分级',
                dataIndex: 'sensitivityLevel',
                fieldType: 'enum',
                width: 105,
                render: (v: unknown) => {
                  const s = String(v || 'L2')
                  return <Tag color={SENSITIVITY_COLOR[s] ?? 'default'}>{s}</Tag>
                },
              },
              {
                title: isEn ? 'Quality' : '质量校验',
                dataIndex: 'dbtTestStatus',
                fieldType: 'enum',
                width: 110,
                render: (v: unknown) => (
                  <Tag color={v === 'PASS' ? 'success' : 'warning'}>{v === 'PASS' ? 'dbt PASS' : String(v)}</Tag>
                ),
              },
              {title: isEn ? 'Description' : '业务说明', dataIndex: 'description', fieldType: 'text', width: 320},
              {
                title: isEn ? 'Actions' : '操作',
                key: 'actions',
                width: 120,
                fixed: 'right',
                render: (_: unknown, row) => (
                  <Button size="small" icon={<EyeOutlined />} onClick={() => setSelectedTableId(row.id)}>
                    {isEn ? 'Inspect' : '详情与预览'}
                  </Button>
                ),
              },
            ]}
          />
        )}
      />

      <Drawer
        open={Boolean(selectedTableId)}
        onClose={() => setSelectedTableId(null)}
        title={detailQuery.data ? `${detailQuery.data.catalogName}.${detailQuery.data.schemaName}.${detailQuery.data.tableName}` : ''}
        size="large"
        extra={detailQuery.data && (
          <Button
            size="small"
            disabled={!canWrite}
            onClick={() => {
              if (!canWrite) return
              form.setFieldsValue({
                description: detailQuery.data!.description,
                sensitivityLevel: detailQuery.data!.sensitivityLevel,
              })
              setEditModalOpen(true)
            }}
          >
            {isEn ? 'Edit Governance' : '编辑治理属性'}
          </Button>
        )}
      >
        {detailQuery.data && (
          <Tabs
            items={[
              {
                key: 'schema',
                label: isEn ? 'Schema & Lineage' : '字段与血缘',
                children: (
                  <Space orientation="vertical" size="middle" style={{width: '100%'}}>
                    <Descriptions bordered size="small" column={2}>
                      <Descriptions.Item label={isEn ? 'Domain' : '数据域'}>{detailQuery.data.domainName}</Descriptions.Item>
                      <Descriptions.Item label={isEn ? 'Owner' : '责任团队'}>{detailQuery.data.ownerName}</Descriptions.Item>
                      <Descriptions.Item label={isEn ? 'Sensitivity' : '表级敏感度'}>
                        <Tag color={SENSITIVITY_COLOR[detailQuery.data.sensitivityLevel]}>{detailQuery.data.sensitivityLevel}</Tag>
                      </Descriptions.Item>
                      <Descriptions.Item label={isEn ? 'Scope' : '共享属性'}>
                        {detailQuery.data.publicTable ? <Tag color="purple">官方公共只读</Tag> : <Tag>租户隔离</Tag>}
                      </Descriptions.Item>
                      <Descriptions.Item label={isEn ? 'Upstream Refs' : '上游依赖血缘'} span={2}>
                        {detailQuery.data.upstreamRefs.length > 0
                          ? detailQuery.data.upstreamRefs.map((ref) => <Tag key={ref}>{ref}</Tag>)
                          : '-'}
                      </Descriptions.Item>
                      <Descriptions.Item label={isEn ? 'Description' : '业务说明'} span={2}>
                        {detailQuery.data.description || '-'}
                      </Descriptions.Item>
                    </Descriptions>
                    <Table
                      size="small"
                      rowKey="id"
                      pagination={false}
                      dataSource={[...(detailQuery.data.columns ?? [])]}
                      columns={[
                        {title: '#', dataIndex: 'ordinalPos', width: 55},
                        {title: isEn ? 'Column' : '字段名', dataIndex: 'columnName', width: 180},
                        {title: isEn ? 'Type' : '类型', dataIndex: 'dataType', width: 130},
                        {
                          title: isEn ? 'Sensitivity' : '敏感级',
                          dataIndex: 'sensitivityLevel',
                          width: 90,
                          render: (v: string) => <Tag color={SENSITIVITY_COLOR[v] ?? 'default'}>{v}</Tag>,
                        },
                        {title: isEn ? 'Description' : '字段说明', dataIndex: 'description'},
                      ]}
                    />
                  </Space>
                ),
              },
              {
                key: 'preview',
                label: isEn ? 'Governed Sample (Top 20)' : '受控数据预览（前20行）',
                children: !canSample ? (
                  <Alert type="warning" showIcon title={isEn ? 'Sample permission required' : '缺少受控样例数据权限'} />
                ) : previewQuery.isError ? (
                  <Alert type="warning" showIcon title={isEn ? 'Preview unavailable' : '当前表暂不支持直接采样预览'} />
                ) : (
                  <Table
                    size="small"
                    loading={previewQuery.isLoading}
                    scroll={{x: 'max-content'}}
                    pagination={false}
                    rowKey={(_, idx) => String(idx)}
                    dataSource={[...(previewQuery.data?.rows ?? [])]}
                    columns={(previewQuery.data?.columns ?? []).map((col) => ({
                      title: col,
                      dataIndex: col,
                      render: (v: unknown) => (v === null || v === undefined ? '-' : String(v)),
                    }))}
                  />
                ),
              },
            ]}
          />
        )}
      </Drawer>

      <Modal
        open={editModalOpen && canWrite}
        onCancel={() => setEditModalOpen(false)}
        onOk={() => void form.submit()}
        confirmLoading={updateMutation.isPending}
        title={isEn ? 'Edit Catalog Governance' : '编辑数据目录治理属性'}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={(values) => { if (canWrite) updateMutation.mutate(values) }}
        >
          <Form.Item name="sensitivityLevel" label={isEn ? 'Sensitivity Level' : '敏感分级'} rules={[{required: true}]}>
            <Select
              options={[
                {value: 'L1', label: 'L1 (公开/基准数据)'},
                {value: 'L2', label: 'L2 (内部经营聚合)'},
                {value: 'L3', label: 'L3 (受限脱敏字段)'},
                {value: 'L4', label: 'L4 (高敏禁止明文预览)'},
              ]}
            />
          </Form.Item>
          <Form.Item name="description" label={isEn ? 'Business Description' : '业务口径说明'} rules={[{required: true}]}>
            <Input.TextArea rows={3} maxLength={500} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
