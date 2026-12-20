import {
  DEFAULT_WORKSPACE_PAGE_SIZE,
  DEFAULT_WORKSPACE_PAGE_SIZE_OPTIONS,
} from '@stellar-enclosure/stellar-enclosure-web-shared'
import {useWritableFields} from '../../permissions/FieldCatalog'
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query'
import {Alert, Button, Descriptions, Select, Space, Table} from 'antd'
import {useState} from 'react'
import {knowledgeApi, knowledgeJobStatusValues, type KnowledgeJob} from '../../api/knowledge'
import {GatewayApiError} from '../../api/client'
import {useCapability} from '../../app/capabilities'
import {LoadingBlock, QueryFailure} from '../../components/QueryState'
import {useYaoguangPageI18n} from '../../i18n/tianshuI18n'

const KNOWLEDGE_JOBS_FALLBACK = {
  'zh-CN': {
    statusFilterAria: '任务状态筛选',
    allStatuses: '全部状态',
    refreshJobs: '刷新任务',
    retryFailed: '重试失败',
    retryConflict: '任务版本已变化，请刷新后再决定',
    colJobId: '任务 ID',
    colType: '类型',
    colResource: '关联资源',
    colStatus: '状态',
    colStage: '阶段',
    colAttempt: '尝试',
    colErrorCode: '错误码',
    colActions: '操作',
    missingWriteCap: '当前账号缺少 yuheng:knowledge:write 能力',
    retryJob: '重试任务',
    progressTitle: '任务进度',
    refreshProgress: '刷新进度',
    loading: '加载中',
    attemptCount: '尝试次数',
    updatedAt: '更新时间',
  },
  'en-US': {
    statusFilterAria: 'Filter by job status',
    allStatuses: 'All statuses',
    refreshJobs: 'Refresh Jobs',
    retryFailed: 'Retry failed',
    retryConflict: 'Job revision has changed. Please refresh and try again.',
    colJobId: 'Job ID',
    colType: 'Type',
    colResource: 'Resource',
    colStatus: 'Status',
    colStage: 'Stage',
    colAttempt: 'Attempts',
    colErrorCode: 'Error Code',
    colActions: 'Actions',
    missingWriteCap: 'Current account lacks yuheng:knowledge:write capability',
    retryJob: 'Retry Job',
    progressTitle: 'Job Progress',
    refreshProgress: 'Refresh Progress',
    loading: 'Loading',
    attemptCount: 'Attempts',
    updatedAt: 'Updated At',
  },
} as const

export const KnowledgeJobsPanel = ({ kbId }: { kbId: string }) => {
  const {t, isEn} = useYaoguangPageI18n('knowledge_jobs', KNOWLEDGE_JOBS_FALLBACK)
  const queryClient = useQueryClient()
  const retryFields = useWritableFields('KnowledgeRetryCommandDTO')
  const canRetry = useCapability('yaoguang.button.KnowledgeJobsPanel.canRetry') && retryFields
  const [status, setStatus] = useState<string>()
  const [selectedJobId, setSelectedJobId] = useState<string>()
  const jobs = useQuery({
    queryKey: ['knowledge', kbId, 'jobs', {status}],
    queryFn: ({signal}) => knowledgeApi.jobs(kbId, {status}, signal),
  })
  const job = useQuery({
    queryKey: ['job', selectedJobId],
    queryFn: ({signal}) => knowledgeApi.job(selectedJobId!, signal),
    enabled: Boolean(selectedJobId),
  })
  const retry = useMutation({
    mutationFn: (target: KnowledgeJob) => knowledgeApi.retryJob(target.id, target.revision),
    retry: false,
    onSuccess: async (retried) => {
      await Promise.all([
        queryClient.invalidateQueries({queryKey: ['knowledge', kbId, 'jobs']}),
        queryClient.invalidateQueries({queryKey: ['job', retried.id]}),
      ])
    },
  })

  if (jobs.isLoading) return <LoadingBlock />
  if (jobs.isError) return <QueryFailure error={jobs.error} retry={() => void jobs.refetch()} />

  const rows = jobs.data?.items ?? []
  const retryConflict = retry.error instanceof GatewayApiError && retry.error.status === 409

  return (
    <Space orientation="vertical" size="middle" style={{width: '100%'}}>
      <Space wrap>
        <span style={{display: 'inline-flex', alignItems: 'center', gap: 4}}>
          <label htmlFor="knowledge-jobs-status-filter" style={{whiteSpace: 'nowrap', fontSize: 12.5, fontWeight: 500, color: '#334155'}}>
            {t('colStatus')}{isEn ? ':' : '：'}
          </label>
          <Select
            id="knowledge-jobs-status-filter"
            allowClear
            aria-label={t('statusFilterAria')}
            placeholder={t('allStatuses')}
            value={status}
            style={{minWidth: 160}}
            onChange={setStatus}
            options={knowledgeJobStatusValues.map((value) => ({value, label: value}))}
          />
        </span>
        <Button aria-label={t('refreshJobs')} loading={jobs.isFetching} onClick={() => void jobs.refetch()}>
          {t('refreshJobs')}
        </Button>
      </Space>
      {retry.isError && (
        <Alert
          type="error"
          showIcon
          title={retry.error instanceof Error ? retry.error.message : t('retryFailed')}
          description={retryConflict ? t('retryConflict') : undefined}
        />
      )}
      <Table<KnowledgeJob>
        rowKey="id"
        dataSource={rows}
        pagination={{
          total: jobs.data?.total ?? 0,
          defaultPageSize: DEFAULT_WORKSPACE_PAGE_SIZE,
          showSizeChanger: true,
          pageSizeOptions: [...DEFAULT_WORKSPACE_PAGE_SIZE_OPTIONS],
        }}
        onRow={(record) => ({onClick: () => setSelectedJobId(record.id)})}
        columns={[
          {title: t('colJobId'), dataIndex: 'id'},
          {title: t('colType'), dataIndex: 'type'},
          {title: t('colResource'), dataIndex: 'resourceId'},
          {title: t('colStatus'), dataIndex: 'status'},
          {title: t('colStage'), dataIndex: 'stage'},
          {title: t('colAttempt'), dataIndex: 'attempt'},
          {
            title: t('colErrorCode'),
            dataIndex: 'errorCode',
            render: (value: string | null) => value ?? '—',
          },
          {
            title: t('colActions'),
            render: (_, record) => (
              <Button
                size="small"
                disabled={!canRetry || record.status !== 'FAILED' || retry.isPending}
                title={canRetry ? undefined : t('missingWriteCap')}
                onClick={() => retry.mutate(record)}
              >
                {t('retryJob')}
              </Button>
            ),
          },
        ]}
      />
      {selectedJobId && (
        <Descriptions
          title={t('progressTitle')}
          extra={
            <Button aria-label={t('refreshProgress')} loading={job.isFetching} onClick={() => void job.refetch()}>
              {t('refreshProgress')}
            </Button>
          }
          bordered
          size="small"
          column={2}
          items={[
            {key: 'id', label: t('colJobId'), children: job.data?.id ?? selectedJobId},
            {key: 'status', label: t('colStatus'), children: job.data?.status ?? t('loading')},
            {key: 'stage', label: t('colStage'), children: job.data?.stage ?? '—'},
            {key: 'attempt', label: t('attemptCount'), children: job.data ? `${job.data.attempt} / 3` : '—'},
            {key: 'error', label: t('colErrorCode'), children: job.data?.errorCode ?? '—'},
            {key: 'updated', label: t('updatedAt'), children: job.data?.updatedAt ?? '—'},
          ]}
        />
      )}
      {job.isError && <QueryFailure error={job.error} />}
    </Space>
  )
}
