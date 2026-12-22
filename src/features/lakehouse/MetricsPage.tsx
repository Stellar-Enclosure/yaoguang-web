import {useCapability} from '../../app/capabilities'
import {CheckCircleOutlined, ExperimentOutlined, PlusOutlined} from '@ant-design/icons'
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
  Tag,
  Typography,
} from 'antd'
import {useState} from 'react'
import {lakehouseApi, type MetricTrialResult, type SemanticMetricItem} from '../../api/lakehouse'
import {useYaoguangLocale} from '../../i18n/tianshuI18n'

interface MetricFormValues {
  code: string
  name: string
  datasetCode: string
  domainName: string
  metricType: string
  aggExpression: string
  unit: string
  valueFormat: string
  aliasesCsv: string
  dimensionsCsv: string
  description: string
}

export const MetricsPage = () => {
  const {isEn} = useYaoguangLocale()
  const canWrite = useCapability('yaoguang.button.MetricsPage.write')
  const canPublish = useCapability('yaoguang.button.MetricsPage.publish')
  const canPreview = useCapability('yaoguang.button.MetricsPage.preview')
  const {embedded} = useEmbeddedWorkbench()
  const queryClient = useQueryClient()
  const [draftKeyword, setDraftKeyword] = useState('')
  const [keyword, setKeyword] = useState('')
  const [domain, setDomain] = useState<string | undefined>()
  const [status, setStatus] = useState<string | undefined>()
  const [pageNo, setPageNo] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_WORKSPACE_PAGE_SIZE)

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<SemanticMetricItem | null>(null)
  const [trialTarget, setTrialTarget] = useState<SemanticMetricItem | null>(null)
  const [trialRange, setTrialRange] = useState('近30天')
  const [trialResult, setTrialResult] = useState<MetricTrialResult | null>(null)
  const [form] = Form.useForm<MetricFormValues>()

  const metricsQuery = useQuery({
    queryKey: ['lakehouse', 'metrics', domain, status, keyword, pageNo, pageSize],
    queryFn: () => lakehouseApi.listMetrics({domain, status, keyword, page: pageNo, pageSize}),
  })

  const datasetsQuery = useQuery({
    queryKey: ['lakehouse', 'datasets-options'],
    queryFn: () => lakehouseApi.listDatasets(),
  })

  const saveMutation = useMutation({
    mutationFn: (values: MetricFormValues) => {
      const payload = {
        code: values.code.trim(),
        name: values.name.trim(),
        datasetCode: values.datasetCode,
        domainName: values.domainName,
        metricType: values.metricType,
        aggExpression: values.aggExpression.trim(),
        unit: values.unit?.trim() ?? '',
        valueFormat: values.valueFormat,
        aliases: values.aliasesCsv,
        dimensions: values.dimensionsCsv,
        description: values.description.trim(),
        status: editing ? editing.status : 'DRAFT',
      }
      return editing ? lakehouseApi.updateMetric(editing.id, payload) : lakehouseApi.createMetric(payload)
    },
    onSuccess: () => {
      setModalOpen(false)
      setEditing(null)
      void queryClient.invalidateQueries({queryKey: ['lakehouse', 'metrics']})
    },
  })

  const publishMutation = useMutation({
    mutationFn: (metricId: string) => lakehouseApi.publishMetric(metricId),
    onSuccess: () => {
      void queryClient.invalidateQueries({queryKey: ['lakehouse', 'metrics']})
    },
  })

  const trialMutation = useMutation({
    mutationFn: (args: {id: string; timeRange: string}) =>
      lakehouseApi.trialMetric(args.id, {timeRange: args.timeRange}),
    onSuccess: (res) => {
      setTrialResult(res)
    },
  })

  const openCreate = () => {
    if (!canWrite) return
    setEditing(null)
    form.setFieldsValue({
      code: '',
      name: '',
      datasetCode: 'ds_gw_api',
      domainName: '网关调用域',
      metricType: 'ATOMIC',
      aggExpression: 'COALESCE(SUM(t.total_calls), 0)',
      unit: '次',
      valueFormat: 'INTEGER',
      aliasesCsv: '',
      dimensionsCsv: 'dt, service_name',
      description: '',
    })
    setModalOpen(true)
  }

  const openEdit = (row: SemanticMetricItem) => {
    if (!canWrite) return
    setEditing(row)
    form.setFieldsValue({
      code: row.code,
      name: row.name,
      datasetCode: row.datasetCode,
      domainName: row.domainName,
      metricType: row.metricType,
      aggExpression: row.aggExpression,
      unit: row.unit,
      valueFormat: row.valueFormat,
      aliasesCsv: row.aliases.join(', '),
      dimensionsCsv: row.dimensions.join(', '),
      description: row.description,
    })
    setModalOpen(true)
  }

  const openTrial = (row: SemanticMetricItem) => {
    if (!canPreview) return
    setTrialTarget(row)
    setTrialResult(null)
    trialMutation.mutate({id: row.id, timeRange: trialRange})
  }

  return (
    <div style={{flex: '1 1 0%', display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0}}>
      {!embedded && (
        <Typography.Title level={4} style={{marginTop: 0, marginBottom: 12}}>
          {isEn ? 'Metric Library' : '指标库'}
        </Typography.Title>
      )}
      {(saveMutation.isError || publishMutation.isError) && (
        <Alert type="error" showIcon style={{marginBottom: 12}} title={isEn ? 'Metric operation failed' : '指标校验或发布失败，请检查聚合表达式'} />
      )}
      <WorkspaceList
        ariaLabel={isEn ? 'Metric Library' : '指标库'}
        preserveTableOnEmpty
        search={{
          loading: metricsQuery.isFetching,
          onSearch: () => {
            setKeyword(draftKeyword.trim())
            setPageNo(1)
          },
          onReset: () => {
            setDraftKeyword('')
            setKeyword('')
            setDomain(undefined)
            setStatus(undefined)
            setPageNo(1)
          },
          fields: [
            {
              key: 'keyword',
              label: isEn ? 'Keyword' : '关键词',
              control: (
                <Input
                  allowClear
                  placeholder={isEn ? 'Metric name, code, or alias' : '指标名称、编码或同义别名'}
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
                    {value: '网关调用域', label: '网关调用域'},
                    {value: '会员营销域', label: '会员营销域'},
                    {value: '官方公共数据', label: '官方公共数据'},
                  ]}
                />
              ),
            },
            {
              key: 'status',
              label: isEn ? 'Status' : '发布状态',
              control: (
                <Select
                  allowClear
                  style={{width: '100%'}}
                  placeholder={isEn ? 'All' : '全部状态'}
                  aria-label={isEn ? 'Status' : '发布状态'}
                  value={status}
                  onChange={(v) => {
                    setStatus(v)
                    setPageNo(1)
                  }}
                  options={[
                    {value: 'PUBLISHED', label: isEn ? 'Published' : '已发布'},
                    {value: 'DRAFT', label: isEn ? 'Draft' : '草稿'},
                  ]}
                />
              ),
            },
          ],
        }}
        actions={(
          <Space wrap>
            <Button type="primary" icon={<PlusOutlined />} disabled={!canWrite} onClick={openCreate}>
              {isEn ? 'New Metric' : '新建指标'}
            </Button>
          </Space>
        )}
        onRefresh={() => void metricsQuery.refetch()}
        pageState={{
          loading: metricsQuery.isLoading,
          error: metricsQuery.isError ? metricsQuery.error : null,
          empty: false,
          onRetry: () => void metricsQuery.refetch(),
        }}
        pagination={{
          mode: 'page',
          current: pageNo,
          pageSize,
          total: metricsQuery.data?.total ?? 0,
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
          <WorkspaceTable<SemanticMetricItem>
            rowKey="id"
            loading={metricsQuery.isLoading}
            locale={{emptyText: isEn ? 'No metrics' : '暂无指标定义'}}
            dataSource={[...(metricsQuery.data?.items ?? [])]}
            columns={[
              {title: isEn ? 'Metric Name' : '指标名称', dataIndex: 'name', fieldType: 'text', width: 190, strong: true},
              {title: isEn ? 'Code' : '指标编码', dataIndex: 'code', fieldType: 'text', width: 175, code: true},
              {title: isEn ? 'Domain' : '主题域', dataIndex: 'domainName', fieldType: 'enum', width: 125},
              {title: isEn ? 'Dataset' : '绑定数据集', dataIndex: 'datasetCode', fieldType: 'text', width: 155, code: true},
              {title: isEn ? 'Expression' : '聚合口径表达式', dataIndex: 'aggExpression', fieldType: 'text', width: 250, mono: true},
              {title: isEn ? 'Unit' : '单位', dataIndex: 'unit', fieldType: 'text', width: 75},
              {
                title: isEn ? 'Status' : '状态 / 版本',
                dataIndex: 'status',
                fieldType: 'enum',
                width: 130,
                render: (v: unknown, row) => (
                  <Space size={4}>
                    <Tag color={v === 'PUBLISHED' ? 'success' : 'default'}>
                      {v === 'PUBLISHED' ? (isEn ? 'Published' : '已发布') : (isEn ? 'Draft' : '草稿')}
                    </Tag>
                    <Tag>v{row.publishedVersion}</Tag>
                  </Space>
                ),
              },
              {
                title: isEn ? 'Actions' : '操作',
                key: 'actions',
                width: 220,
                fixed: 'right',
                render: (_: unknown, row) => (
                  <Space size={4}>
                    <Button size="small" icon={<ExperimentOutlined />} disabled={!canPreview} onClick={() => openTrial(row)}>
                      {isEn ? 'Trial' : '试算'}
                    </Button>
                    <Button size="small" disabled={!canWrite} onClick={() => openEdit(row)}>
                      {isEn ? 'Edit' : '编辑'}
                    </Button>
                    <Button
                      size="small"
                      type="link"
                      icon={<CheckCircleOutlined />}
                      disabled={!canPublish}
                      loading={publishMutation.isPending}
                      onClick={() => { if (canPublish) publishMutation.mutate(row.id) }}
                    >
                      {isEn ? 'Publish' : '发布'}
                    </Button>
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
        title={editing ? (isEn ? 'Edit Metric' : '编辑语义指标') : (isEn ? 'New Metric' : '新建语义指标')}
        width={640}
      >
        <Form form={form} layout="vertical" onFinish={(v) => { if (canWrite) saveMutation.mutate(v) }}>
          <Space style={{display: 'flex'}} align="start">
            <Form.Item name="code" label={isEn ? 'Metric Code' : '指标编码'} rules={[{required: true}]} style={{flex: 1}}>
              <Input disabled={Boolean(editing)} placeholder="gw_custom_calls" />
            </Form.Item>
            <Form.Item name="name" label={isEn ? 'Metric Name' : '指标名称'} rules={[{required: true}]} style={{flex: 1}}>
              <Input />
            </Form.Item>
          </Space>
          <Space style={{display: 'flex'}} align="start">
            <Form.Item name="datasetCode" label={isEn ? 'Dataset' : '关联数据集'} rules={[{required: true}]} style={{flex: 1}}>
              <Select
                options={(datasetsQuery.data?.items ?? []).map((ds) => ({
                  value: ds.code,
                  label: `${ds.name} (${ds.code})`,
                }))}
              />
            </Form.Item>
            <Form.Item name="domainName" label={isEn ? 'Domain' : '主题域'} rules={[{required: true}]} style={{width: 160}}>
              <Select
                options={[
                  {value: '网关调用域', label: '网关调用域'},
                  {value: '会员营销域', label: '会员营销域'},
                ]}
              />
            </Form.Item>
            <Form.Item name="metricType" label={isEn ? 'Type' : '指标类型'} rules={[{required: true}]} style={{width: 130}}>
              <Select options={[{value: 'ATOMIC', label: '原子指标'}, {value: 'DERIVED', label: '派生指标'}]} />
            </Form.Item>
          </Space>
          <Form.Item
            name="aggExpression"
            label={isEn ? 'Doris SQL Aggregation Expression' : 'Doris SQL 聚合表达式（列需属于目标数据集）'}
            rules={[{required: true}]}
          >
            <Input placeholder="COALESCE(SUM(t.total_calls), 0)" />
          </Form.Item>
          <Space style={{display: 'flex'}} align="start">
            <Form.Item name="unit" label={isEn ? 'Unit' : '单位'} style={{width: 120}}>
              <Input placeholder="次 / 元 / %" />
            </Form.Item>
            <Form.Item name="valueFormat" label={isEn ? 'Format' : '数值格式'} style={{width: 150}}>
              <Select
                options={[
                  {value: 'INTEGER', label: '整数'},
                  {value: 'NUMBER', label: '小数'},
                  {value: 'PERCENT', label: '百分比(%)'},
                  {value: 'CURRENCY', label: '金额(元)'},
                ]}
              />
            </Form.Item>
            <Form.Item name="aliasesCsv" label={isEn ? 'Aliases (comma-separated)' : '问数同义词（逗号分隔）'} style={{flex: 1}}>
              <Input placeholder="API请求数, 网关流量" />
            </Form.Item>
          </Space>
          <Form.Item name="dimensionsCsv" label={isEn ? 'Dimensions' : '可按维度（逗号分隔）'}>
            <Input placeholder="dt, service_name" />
          </Form.Item>
          <Form.Item name="description" label={isEn ? 'Business Definition' : '业务口径定义'} rules={[{required: true}]}>
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>

      <Drawer
        open={Boolean(trialTarget) && canPreview}
        onClose={() => setTrialTarget(null)}
        title={trialTarget ? `${trialTarget.name} (${trialTarget.code})` : ''}
        size="large"
        extra={trialTarget && (
          <Space>
            <Select
              size="small"
              value={trialRange}
              onChange={(v) => {
                if (!canPreview) return
                setTrialRange(v)
                trialMutation.mutate({id: trialTarget.id, timeRange: v})
              }}
              options={[
                {value: '近7天', label: '近7天'},
                {value: '近30天', label: '近30天'},
                {value: '近90天', label: '近90天'},
              ]}
            />
          </Space>
        )}
      >
        {trialMutation.isError && (
          <Alert type="error" showIcon style={{marginBottom: 12}} title={isEn ? 'Trial execution failed' : '试算执行失败'} />
        )}
        {trialResult && (
          <Space orientation="vertical" size="middle" style={{width: '100%'}}>
            <Descriptions bordered size="small" column={2}>
              <Descriptions.Item label={isEn ? 'Window' : '时间窗口'}>{trialResult.timeRangeLabel}</Descriptions.Item>
              <Descriptions.Item label={isEn ? 'Latency' : 'Doris 耗时'}>{trialResult.latencyMs} ms</Descriptions.Item>
              <Descriptions.Item label={isEn ? 'DataScope' : '生效数据权限'} span={2}>
                <Tag color="blue">{trialResult.dataScopeSummary}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label={isEn ? 'Compiled SQL' : '编译 SQL'} span={2}>
                <Typography.Paragraph code copyable style={{marginBottom: 0, whiteSpace: 'pre-wrap'}}>
                  {trialResult.compiledSql}
                </Typography.Paragraph>
              </Descriptions.Item>
            </Descriptions>
            <Table
              size="small"
              loading={trialMutation.isPending}
              rowKey={(_, idx) => String(idx)}
              pagination={{pageSize: 15}}
              dataSource={[...trialResult.rows]}
              columns={trialResult.columns.map((c) => ({
                title: c,
                dataIndex: c,
                render: (v: unknown) => (v === null || v === undefined ? '-' : String(v)),
              }))}
            />
          </Space>
        )}
      </Drawer>
    </div>
  )
}
