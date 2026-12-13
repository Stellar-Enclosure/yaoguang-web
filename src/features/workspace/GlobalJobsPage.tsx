import {ReloadOutlined, SearchOutlined} from '@ant-design/icons'
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query'
import {WorkspaceList, useEmbeddedWorkbench} from '@stellar-enclosure/stellar-enclosure-web-shared'
import {Alert, Button, Flex, Select, Space, Table, Tag, Typography} from 'antd'
import {useState} from 'react'
import {knowledgeApi} from '../../api/knowledge'
import {workspaceApi, type GlobalJobItem} from '../../api/workspace'

export const GlobalJobsPage = () => {
  const {embedded} = useEmbeddedWorkbench()
  const queryClient = useQueryClient()
  const [draftKbId, setDraftKbId] = useState<string | undefined>()
  const [draftStatus, setDraftStatus] = useState<string | undefined>()
  const [kbId, setKbId] = useState<string | undefined>()
  const [status, setStatus] = useState<string | undefined>()
  const [pageNo, setPageNo] = useState(1)
  const [pageSize, setPageSize] = useState(20)

  const kbsQuery = useQuery({
    queryKey: ['workspace', 'kbs'],
    queryFn: ({signal}) => workspaceApi.listKnowledgeBases(undefined, signal),
  })
  const jobsQuery = useQuery({
    queryKey: ['workspace', 'global-jobs', {kbId, status, pageNo, pageSize}],
    queryFn: ({signal}) => workspaceApi.listGlobalJobs({kbId, status, page: pageNo, size: pageSize}, signal),
    refetchInterval: 5000,
  })

  const retryMutation = useMutation({
    mutationFn: (job: GlobalJobItem) => knowledgeApi.retryJob(job.id, job.revision),
    onSuccess: () => queryClient.invalidateQueries({queryKey: ['workspace', 'global-jobs']}),
  })

  const items = jobsQuery.data?.items ?? []
  const total = jobsQuery.data?.total ?? 0

  const applyFilter = () => {
    setKbId(draftKbId)
    setStatus(draftStatus)
    setPageNo(1)
  }

  const resetFilter = () => {
    setDraftKbId(undefined)
    setDraftStatus(undefined)
    setKbId(undefined)
    setStatus(undefined)
    setPageNo(1)
  }

  return (
    <div style={{flex: '1 1 0%', display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0}}>
      {!embedded && <Typography.Title level={4} style={{marginTop: 0, marginBottom: 12}}>索引任务监控</Typography.Title>}
      {retryMutation.isError && (
        <Alert type="error" showIcon style={{marginBottom: 12}} title={retryMutation.error instanceof Error ? retryMutation.error.message : '重试失败'} />
      )}
      <WorkspaceList
        ariaLabel="索引任务监控"
        filters={(
          <Flex justify="space-between" align="center" wrap gap={8}>
            <Space wrap>
              <Select
                allowClear
                style={{width: 220}}
                placeholder="所属知识库"
                value={draftKbId}
                onChange={(v) => {
                  setDraftKbId(v)
                  setKbId(v)
                  setPageNo(1)
                }}
                options={(kbsQuery.data?.items ?? []).map((kb) => ({value: kb.id, label: kb.name}))}
              />
              <Select
                allowClear
                style={{width: 140}}
                placeholder="任务状态"
                value={draftStatus}
                onChange={(v) => {
                  setDraftStatus(v)
                  setStatus(v)
                  setPageNo(1)
                }}
                options={[
                  {value: 'QUEUED', label: 'QUEUED'},
                  {value: 'RUNNING', label: 'RUNNING'},
                  {value: 'SUCCEEDED', label: 'SUCCEEDED'},
                  {value: 'FAILED', label: 'FAILED'},
                  {value: 'STALE', label: 'STALE'},
                ]}
              />
              <Button type="primary" icon={<SearchOutlined />} onClick={applyFilter}>
                查询
              </Button>
              <Button onClick={resetFilter}>重置</Button>
            </Space>
            <Space>
              <Button icon={<ReloadOutlined />} onClick={() => void jobsQuery.refetch()}>
                刷新
              </Button>
            </Space>
          </Flex>
        )}
        pageState={{
          loading: jobsQuery.isLoading,
          error: jobsQuery.isError ? jobsQuery.error : null,
          empty: !jobsQuery.isLoading && !jobsQuery.isError && items.length === 0,
          emptyDescription: '暂无任务记录',
          onRetry: () => void jobsQuery.refetch(),
        }}
        pagination={{
          mode: 'page',
          current: pageNo,
          pageSize,
          total,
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
        footer={(
          <Typography.Text type="secondary">{`共 ${total} 条`}</Typography.Text>
        )}
        table={(
          <Table<GlobalJobItem>
            rowKey="id"
            size="middle"
            dataSource={[...items]}
            pagination={false}
            columns={[
              {title: '任务 ID', dataIndex: 'id', width: 185},
              {title: '所属知识库', dataIndex: 'kbName', width: 200},
              {title: '类型', dataIndex: 'type', width: 160, render: (v: string) => <Tag>{v}</Tag>},
              {
                title: '状态',
                dataIndex: 'status',
                width: 120,
                render: (v: string) => (
                  <Tag color={v === 'SUCCEEDED' ? 'green' : v === 'FAILED' ? 'red' : 'processing'}>{v}</Tag>
                ),
              },
              {title: '阶段', dataIndex: 'stage', width: 110},
              {title: '尝试次数', dataIndex: 'attempt', width: 90},
              {title: '错误码', dataIndex: 'errorCode', width: 180, render: (v: string) => v || '—'},
              {title: '更新时间', dataIndex: 'updatedAt', width: 190},
              {
                title: '操作',
                key: 'actions',
                width: 90,
                fixed: 'right',
                render: (_, r) => (
                  <Button
                    size="small"
                    type="link"
                    disabled={r.status !== 'FAILED' && r.status !== 'STALE'}
                    loading={retryMutation.isPending}
                    onClick={() => retryMutation.mutate(r)}
                  >
                    重试
                  </Button>
                ),
              },
            ]}
          />
        )}
      />
    </div>
  )
}
