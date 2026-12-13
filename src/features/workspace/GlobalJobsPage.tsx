import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query'
import {useEmbeddedWorkbench} from '@stellar-enclosure/stellar-enclosure-web-shared'
import {Alert, Button, Card, Select, Space, Table, Tag, Typography} from 'antd'
import {useState} from 'react'
import {knowledgeApi} from '../../api/knowledge'
import {workspaceApi, type GlobalJobItem} from '../../api/workspace'

export const GlobalJobsPage = () => {
  const {embedded} = useEmbeddedWorkbench()
  const queryClient = useQueryClient()
  const [kbId, setKbId] = useState<string | undefined>()
  const [status, setStatus] = useState<string | undefined>()

  const kbsQuery = useQuery({
    queryKey: ['workspace', 'kbs'],
    queryFn: ({signal}) => workspaceApi.listKnowledgeBases(undefined, signal),
  })
  const jobsQuery = useQuery({
    queryKey: ['workspace', 'global-jobs', {kbId, status}],
    queryFn: ({signal}) => workspaceApi.listGlobalJobs({kbId, status, page: 1, size: 50}, signal),
    refetchInterval: 5000,
  })

  const retryMutation = useMutation({
    mutationFn: (job: GlobalJobItem) => knowledgeApi.retryJob(job.id, job.revision),
    onSuccess: () => queryClient.invalidateQueries({queryKey: ['workspace', 'global-jobs']}),
  })

  return (
    <Space direction="vertical" size="middle" style={{width: '100%'}}>
      {!embedded && <Typography.Title level={4} style={{margin: 0}}>索引与任务监控中心</Typography.Title>}
      <Card
        title="文档解析 / 切片 / bge-m3 向量化 / Wiki 生成任务"
        extra={(
          <Space wrap>
            <Select
              allowClear
              style={{minWidth: 200}}
              placeholder="按知识库筛选"
              value={kbId}
              onChange={setKbId}
              options={(kbsQuery.data?.items ?? []).map((kb) => ({value: kb.id, label: kb.name}))}
            />
            <Select
              allowClear
              style={{width: 140}}
              placeholder="按状态筛选"
              value={status}
              onChange={setStatus}
              options={[
                {value: 'QUEUED', label: 'QUEUED'},
                {value: 'RUNNING', label: 'RUNNING'},
                {value: 'SUCCEEDED', label: 'SUCCEEDED'},
                {value: 'FAILED', label: 'FAILED'},
              ]}
            />
            <Button onClick={() => void jobsQuery.refetch()}>刷新</Button>
          </Space>
        )}
      >
        {retryMutation.isError && (
          <Alert type="error" showIcon style={{marginBottom: 12}} title={retryMutation.error instanceof Error ? retryMutation.error.message : '重试失败'} />
        )}
        <Table<GlobalJobItem>
          rowKey="id"
          loading={jobsQuery.isLoading}
          dataSource={[...(jobsQuery.data?.items ?? [])]}
          pagination={false}
          locale={{emptyText: '暂无任务记录'}}
          columns={[
            {title: '任务 ID', dataIndex: 'id', width: 170},
            {title: '所属知识库', dataIndex: 'kbName'},
            {title: '类型', dataIndex: 'type', render: (v: string) => <Tag>{v}</Tag>},
            {
              title: '状态',
              dataIndex: 'status',
              render: (v: string) => (
                <Tag color={v === 'SUCCEEDED' ? 'green' : v === 'FAILED' ? 'red' : 'processing'}>{v}</Tag>
              ),
            },
            {title: '阶段', dataIndex: 'stage'},
            {title: '尝试次数', dataIndex: 'attempt', width: 90},
            {title: '错误码', dataIndex: 'errorCode', render: (v: string) => v || '—'},
            {title: '更新时间', dataIndex: 'updatedAt'},
            {
              title: '操作',
              width: 100,
              render: (_, r) => (
                <Button
                  size="small"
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
      </Card>
    </Space>
  )
}
