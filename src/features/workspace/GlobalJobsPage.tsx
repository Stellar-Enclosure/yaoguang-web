import {ReloadOutlined} from '@ant-design/icons'
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query'
import {WorkspaceList, WorkspaceTable, useEmbeddedWorkbench} from '@stellar-enclosure/stellar-enclosure-web-shared'
import {Alert, Button, Select, Space, Tag, Typography} from 'antd'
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
        preserveTableOnEmpty
        search={{
          onSearch: applyFilter,
          onReset: resetFilter,
          loading: jobsQuery.isFetching,
          items: [
            <Select
              key="kb"
              allowClear
              style={{width: '100%'}}
              placeholder="所属知识库"
              value={draftKbId}
              onChange={(v) => {
                setDraftKbId(v)
                setKbId(v)
                setPageNo(1)
              }}
              options={(kbsQuery.data?.items ?? []).map((kb) => ({value: kb.id, label: kb.name}))}
            />,
            <Select
              key="status"
              allowClear
              style={{width: '100%'}}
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
            />,
          ],
        }}
        actions={(
          <Space wrap>
            <Button icon={<ReloadOutlined />} onClick={() => void jobsQuery.refetch()}>
              刷新
            </Button>
          </Space>
        )}
        pageState={{
          loading: jobsQuery.isLoading,
          error: jobsQuery.isError ? jobsQuery.error : null,
          empty: false,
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
        table={(
          <WorkspaceTable<GlobalJobItem>
            rowKey="id"
            loading={jobsQuery.isLoading}
            locale={{emptyText: '暂无任务记录'}}
            dataSource={[...items]}
            columns={[
              {title: '任务 ID', dataIndex: 'id', fieldType: 'text', width: 185, mono: true},
              {title: '所属知识库', dataIndex: 'kbName', fieldType: 'text', width: 200},
              {title: '类型', dataIndex: 'type', fieldType: 'text', width: 160, render: (v: string) => <Tag style={{margin: 0}}>{v}</Tag>},
              {
                title: '状态',
                dataIndex: 'status',
                fieldType: 'enum',
                filterOptions: [
                  {value: 'QUEUED', label: 'QUEUED'},
                  {value: 'RUNNING', label: 'RUNNING'},
                  {value: 'SUCCEEDED', label: 'SUCCEEDED'},
                  {value: 'FAILED', label: 'FAILED'},
                  {value: 'STALE', label: 'STALE'},
                ],
                width: 120,
                render: (v: string) => (
                  <Tag color={v === 'SUCCEEDED' ? 'green' : v === 'FAILED' ? 'red' : 'processing'} style={{margin: 0}}>{v}</Tag>
                ),
              },
              {title: '阶段', dataIndex: 'stage', fieldType: 'text', width: 115},
              {title: '尝试次数', dataIndex: 'attempt', fieldType: 'number', align: 'right', width: 105, mono: true},
              {title: '错误码', dataIndex: 'errorCode', fieldType: 'text', width: 180, mono: true},
              {title: '更新时间', dataIndex: 'updatedAt', fieldType: 'datetime', width: 185, mono: true},
              {
                title: '操作',
                key: 'actions',
                isAction: true,
                width: 90,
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
