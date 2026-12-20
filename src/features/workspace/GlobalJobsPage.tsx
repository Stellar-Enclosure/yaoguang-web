import {ReloadOutlined} from '@ant-design/icons'
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query'
import {
  DEFAULT_WORKSPACE_PAGE_SIZE,
  DEFAULT_WORKSPACE_PAGE_SIZE_OPTIONS,
  WorkspaceList,
  WorkspaceTable,
  useEmbeddedWorkbench,
} from '@stellar-enclosure/stellar-enclosure-web-shared'
import {Alert, Button, Select, Space, Tag, Typography} from 'antd'
import {useState} from 'react'
import {knowledgeApi} from '../../api/knowledge'
import {workspaceApi, type GlobalJobItem} from '../../api/workspace'
import {useYaoguangPageI18n} from '../../i18n/tianshuI18n'

const GLOBAL_JOBS_FALLBACK = {
  'zh-CN': {
    pageTitle: '索引任务监控',
    retryFailed: '重试失败',
    kbPlaceholder: '所属知识库',
    statusPlaceholder: '任务状态',
    refreshBtn: '刷新',
    emptyText: '暂无任务记录',
    colJobId: '任务 ID',
    colKbName: '所属知识库',
    colType: '类型',
    colStatus: '状态',
    colStage: '阶段',
    colAttempt: '尝试次数',
    colErrorCode: '错误码',
    colUpdatedAt: '更新时间',
    colActions: '操作',
    retryBtn: '重试',
  },
  'en-US': {
    pageTitle: 'Indexing Jobs',
    retryFailed: 'Retry failed',
    kbPlaceholder: 'Knowledge base',
    statusPlaceholder: 'Job status',
    refreshBtn: 'Refresh',
    emptyText: 'No indexing jobs',
    colJobId: 'Job ID',
    colKbName: 'Knowledge Base',
    colType: 'Type',
    colStatus: 'Status',
    colStage: 'Stage',
    colAttempt: 'Attempts',
    colErrorCode: 'Error Code',
    colUpdatedAt: 'Updated At',
    colActions: 'Actions',
    retryBtn: 'Retry',
  },
} as const

export const GlobalJobsPage = () => {
  const {t, isEn} = useYaoguangPageI18n('global_jobs', GLOBAL_JOBS_FALLBACK)
  const {embedded} = useEmbeddedWorkbench()
  const queryClient = useQueryClient()
  const [draftKbId, setDraftKbId] = useState<string | undefined>()
  const [draftStatus, setDraftStatus] = useState<string | undefined>()
  const [kbId, setKbId] = useState<string | undefined>()
  const [status, setStatus] = useState<string | undefined>()
  const [pageNo, setPageNo] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_WORKSPACE_PAGE_SIZE)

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
      {!embedded && <Typography.Title level={4} style={{marginTop: 0, marginBottom: 12}}>{t('pageTitle')}</Typography.Title>}
      {retryMutation.isError && (
        <Alert type="error" showIcon style={{marginBottom: 12}} title={retryMutation.error instanceof Error ? retryMutation.error.message : t('retryFailed')} />
      )}
      <WorkspaceList
        ariaLabel={t('pageTitle')}
        preserveTableOnEmpty
        search={{
          onSearch: applyFilter,
          onReset: resetFilter,
          loading: jobsQuery.isFetching,
          fields: [
            {
              key: 'kb',
              label: t('colKbName'),
              control: (
                <Select
                  allowClear
                  style={{width: '100%'}}
                  placeholder={isEn ? 'Select' : '请选择'}
                  aria-label={t('colKbName')}
                  value={draftKbId}
                  onChange={(v) => {
                    setDraftKbId(v)
                    setKbId(v)
                    setPageNo(1)
                  }}
                  options={(kbsQuery.data?.items ?? []).map((kb) => ({value: kb.id, label: kb.name}))}
                />
              ),
            },
            {
              key: 'status',
              label: t('statusPlaceholder'),
              control: (
                <Select
                  allowClear
                  style={{width: '100%'}}
                  placeholder={isEn ? 'Select' : '请选择'}
                  aria-label={t('statusPlaceholder')}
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
              ),
            },
          ],
        }}
        actions={(
          <Space wrap>
            <Button icon={<ReloadOutlined />} onClick={() => void jobsQuery.refetch()}>
              {t('refreshBtn')}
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
          <WorkspaceTable<GlobalJobItem>
            rowKey="id"
            loading={jobsQuery.isLoading}
            locale={{emptyText: t('emptyText')}}
            dataSource={[...items]}
            columns={[
              {title: t('colJobId'), dataIndex: 'id', fieldType: 'text', width: 185, mono: true},
              {title: t('colKbName'), dataIndex: 'kbName', fieldType: 'text', width: 200},
              {title: t('colType'), dataIndex: 'type', fieldType: 'text', width: 160, render: (v: string) => <Tag style={{margin: 0}}>{v}</Tag>},
              {
                title: t('colStatus'),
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
              {title: t('colStage'), dataIndex: 'stage', fieldType: 'text', width: 115},
              {title: t('colAttempt'), dataIndex: 'attempt', fieldType: 'number', align: 'right', width: 105, mono: true},
              {title: t('colErrorCode'), dataIndex: 'errorCode', fieldType: 'text', width: 180, mono: true},
              {title: t('colUpdatedAt'), dataIndex: 'updatedAt', fieldType: 'datetime', width: 185, mono: true},
              {
                title: t('colActions'),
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
                    {t('retryBtn')}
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
