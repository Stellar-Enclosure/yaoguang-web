import {useCapability} from '../../app/capabilities'
import {ThunderboltOutlined} from '@ant-design/icons'
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query'
import {
  DEFAULT_WORKSPACE_PAGE_SIZE,
  DEFAULT_WORKSPACE_PAGE_SIZE_OPTIONS,
  WorkspaceList,
  WorkspaceTable,
  useEmbeddedWorkbench,
} from '@stellar-enclosure/stellar-enclosure-web-shared'
import {Alert, Button, Input, Select, Space, Tag, Typography} from 'antd'
import {useMemo, useState} from 'react'
import {lakehouseApi, type LakehouseDatasourceItem} from '../../api/lakehouse'
import {useYaoguangLocale} from '../../i18n/tianshuI18n'

export const DatasourcesPage = () => {
  const {isEn} = useYaoguangLocale()
  const canProbe = useCapability('yaoguang.button.DatasourcesPage.probe')
  const {embedded} = useEmbeddedWorkbench()
  const queryClient = useQueryClient()
  const [draftKeyword, setDraftKeyword] = useState('')
  const [keyword, setKeyword] = useState('')
  const [statusFilter, setStatusFilter] = useState<string | undefined>()
  const [pageNo, setPageNo] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_WORKSPACE_PAGE_SIZE)

  const dsQuery = useQuery({
    queryKey: ['lakehouse', 'datasources'],
    queryFn: () => lakehouseApi.listDatasources(),
  })

  const probeMutation = useMutation({
    mutationFn: () => lakehouseApi.probeDatasources(),
    onSuccess: (data) => {
      queryClient.setQueryData(['lakehouse', 'datasources'], data)
    },
  })

  const filtered = useMemo(() => {
    const all = dsQuery.data?.items ?? []
    return all.filter((item) => {
      if (statusFilter && item.status !== statusFilter) return false
      if (keyword) {
        const q = keyword.toLowerCase()
        if (
          !item.name.toLowerCase().includes(q)
          && !item.code.toLowerCase().includes(q)
          && !item.endpointSummary.toLowerCase().includes(q)
        ) {
          return false
        }
      }
      return true
    })
  }, [dsQuery.data?.items, keyword, statusFilter])

  const paged = useMemo(() => {
    const start = (pageNo - 1) * pageSize
    return filtered.slice(start, start + pageSize)
  }, [filtered, pageNo, pageSize])

  return (
    <div style={{flex: '1 1 0%', display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0}}>
      {!embedded && (
        <Typography.Title level={4} style={{marginTop: 0, marginBottom: 12}}>
          {isEn ? 'Datasources' : '数据源'}
        </Typography.Title>
      )}
      {probeMutation.isError && (
        <Alert
          type="error"
          showIcon
          style={{marginBottom: 12}}
          title={isEn ? 'Connection probe failed' : '连通性探测失败，请稍后重试'}
        />
      )}
      <WorkspaceList
        ariaLabel={isEn ? 'Datasources' : '数据源'}
        preserveTableOnEmpty
        search={{
          loading: dsQuery.isFetching,
          onSearch: () => {
            setKeyword(draftKeyword.trim())
            setPageNo(1)
          },
          onReset: () => {
            setDraftKeyword('')
            setKeyword('')
            setStatusFilter(undefined)
            setPageNo(1)
          },
          fields: [
            {
              key: 'keyword',
              label: isEn ? 'Keyword' : '关键词',
              control: (
                <Input
                  allowClear
                  placeholder={isEn ? 'Name, code, or endpoint' : '名称、编码或连接地址'}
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
              label: isEn ? 'Status' : '状态',
              control: (
                <Select
                  allowClear
                  style={{width: '100%'}}
                  placeholder={isEn ? 'All' : '全部'}
                  aria-label={isEn ? 'Status' : '状态'}
                  value={statusFilter}
                  onChange={(v) => {
                    setStatusFilter(v)
                    setPageNo(1)
                  }}
                  options={[
                    {value: 'ONLINE', label: isEn ? 'Online' : '在线'},
                    {value: 'DEGRADED', label: isEn ? 'Degraded' : '异常'},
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
              icon={<ThunderboltOutlined />}
              disabled={!canProbe}
              loading={probeMutation.isPending}
              onClick={() => { if (canProbe) probeMutation.mutate() }}
            >
              {isEn ? 'Probe All Connections' : '连通性探测'}
            </Button>
          </Space>
        )}
        onRefresh={() => void dsQuery.refetch()}
        pageState={{
          loading: dsQuery.isLoading,
          error: dsQuery.isError ? dsQuery.error : null,
          empty: false,
          onRetry: () => void dsQuery.refetch(),
        }}
        pagination={{
          mode: 'page',
          current: pageNo,
          pageSize,
          total: filtered.length,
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
          <WorkspaceTable<LakehouseDatasourceItem>
            rowKey="id"
            loading={dsQuery.isLoading}
            locale={{emptyText: isEn ? 'No datasources' : '暂无数据源'}}
            dataSource={paged}
            columns={[
              {title: isEn ? 'Name' : '数据源名称', dataIndex: 'name', fieldType: 'text', width: 220, strong: true},
              {title: isEn ? 'Code' : '编码', dataIndex: 'code', fieldType: 'text', width: 160, code: true},
              {title: isEn ? 'Engine' : '类型', dataIndex: 'engineType', fieldType: 'enum', width: 140},
              {title: isEn ? 'Catalog / Bucket' : '目录 / 存储桶', dataIndex: 'catalogName', fieldType: 'text', width: 160},
              {title: isEn ? 'Endpoint' : '内网连接端点', dataIndex: 'endpointSummary', fieldType: 'text', width: 280, mono: true},
              {
                title: isEn ? 'Status' : '状态',
                dataIndex: 'status',
                fieldType: 'enum',
                width: 110,
                render: (val: unknown) => {
                  const online = val === 'ONLINE'
                  return <Tag color={online ? 'success' : 'warning'}>{online ? (isEn ? 'Online' : '在线') : (isEn ? 'Degraded' : '受限')}</Tag>
                },
              },
              {
                title: isEn ? 'Latency (ms)' : '探测耗时(ms)',
                dataIndex: 'lastLatencyMs',
                fieldType: 'number',
                align: 'right',
                width: 130,
                mono: true,
                render: (v: unknown) => (typeof v === 'number' ? `${v} ms` : '-'),
              },
              {
                title: isEn ? 'Checked At' : '最近探测时间',
                dataIndex: 'lastCheckedAt',
                fieldType: 'datetime',
                width: 190,
                render: (v: unknown) => (typeof v === 'string' && v ? new Date(v).toLocaleString() : '-'),
              },
            ]}
          />
        )}
      />
    </div>
  )
}
