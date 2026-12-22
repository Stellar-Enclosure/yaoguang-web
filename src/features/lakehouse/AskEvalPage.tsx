import {useCapability} from '../../app/capabilities'
import {PlayCircleOutlined} from '@ant-design/icons'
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
import {lakehouseApi, type AskEvalCaseItem} from '../../api/lakehouse'
import {useYaoguangLocale} from '../../i18n/tianshuI18n'

export const AskEvalPage = () => {
  const {isEn} = useYaoguangLocale()
  const canRun = useCapability('yaoguang.button.AskEvalPage.run')
  const {embedded} = useEmbeddedWorkbench()
  const queryClient = useQueryClient()
  const [draftKeyword, setDraftKeyword] = useState('')
  const [keyword, setKeyword] = useState('')
  const [domain, setDomain] = useState<string | undefined>()
  const [pageNo, setPageNo] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_WORKSPACE_PAGE_SIZE)

  const evalQuery = useQuery({
    queryKey: ['lakehouse', 'ask-eval'],
    queryFn: () => lakehouseApi.listEvalCases(),
  })

  const runMutation = useMutation({
    mutationFn: () => lakehouseApi.runEvalSuite(),
    onSuccess: (data) => {
      queryClient.setQueryData(['lakehouse', 'ask-eval'], data)
    },
  })

  const filtered = useMemo(() => {
    const items = evalQuery.data?.items ?? []
    return items.filter((c) => {
      if (domain && c.domainName !== domain) return false
      if (keyword) {
        const q = keyword.toLowerCase()
        if (
          !c.caseCode.toLowerCase().includes(q)
          && !c.question.toLowerCase().includes(q)
          && !c.expectedMetric.toLowerCase().includes(q)
        ) {
          return false
        }
      }
      return true
    })
  }, [domain, evalQuery.data?.items, keyword])

  const paged = useMemo(() => {
    const start = (pageNo - 1) * pageSize
    return filtered.slice(start, start + pageSize)
  }, [filtered, pageNo, pageSize])

  const acc = evalQuery.data?.accuracyPct ?? 0
  const p95 = evalQuery.data?.p95LatencyMs ?? 0
  const ranCount = evalQuery.data?.ranCount ?? 0

  return (
    <div style={{flex: '1 1 0%', display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0}}>
      {!embedded && (
        <Typography.Title level={4} style={{marginTop: 0, marginBottom: 12}}>
          {isEn ? 'Ask-Data Evaluation' : '问数评测'}
        </Typography.Title>
      )}
      {runMutation.isError && (
        <Alert type="error" showIcon style={{marginBottom: 12}} title={isEn ? 'Benchmark execution failed' : '基准评测运行失败'} />
      )}
      <WorkspaceList
        ariaLabel={isEn ? 'Ask-Data Evaluation' : '问数评测'}
        preserveTableOnEmpty
        search={{
          loading: evalQuery.isFetching,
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
                  placeholder={isEn ? 'Case code, question, or metric' : '用例编号、测试问句或期望指标'}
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
          ],
        }}
        actions={(
          <Space wrap>
            <Button
              type="primary"
              icon={<PlayCircleOutlined />}
              disabled={!canRun}
              loading={runMutation.isPending}
              onClick={() => { if (canRun) runMutation.mutate() }}
            >
              {isEn ? 'Run Benchmark Suite' : '运行基准评测'}
            </Button>
            {ranCount > 0 && (
              <>
                <Tag color={acc >= 85 ? 'success' : 'warning'}>
                  {isEn ? `Accuracy: ${acc}%` : `评测准确率: ${acc}%`}
                </Tag>
                <Tag color="blue">{isEn ? `P95: ${p95} ms` : `P95 耗时: ${p95} ms`}</Tag>
              </>
            )}
          </Space>
        )}
        onRefresh={() => void evalQuery.refetch()}
        pageState={{
          loading: evalQuery.isLoading,
          error: evalQuery.isError ? evalQuery.error : null,
          empty: false,
          onRetry: () => void evalQuery.refetch(),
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
          <WorkspaceTable<AskEvalCaseItem>
            rowKey="id"
            loading={evalQuery.isLoading}
            locale={{emptyText: isEn ? 'No evaluation cases' : '暂无评测基准用例'}}
            dataSource={paged}
            columns={[
              {title: isEn ? 'Case Code' : '用例编号', dataIndex: 'caseCode', fieldType: 'text', width: 130, code: true},
              {title: isEn ? 'Domain' : '主题域', dataIndex: 'domainName', fieldType: 'enum', width: 120},
              {title: isEn ? 'Question' : '基准问句', dataIndex: 'question', fieldType: 'text', width: 290, strong: true},
              {title: isEn ? 'Expected Dataset' : '期望数据集', dataIndex: 'expectedDataset', fieldType: 'text', width: 165, code: true},
              {title: isEn ? 'Expected Metric' : '期望指标', dataIndex: 'expectedMetric', fieldType: 'text', width: 175, code: true},
              {title: isEn ? 'Actual Metric' : '实测命中指标', dataIndex: 'lastActualMetric', fieldType: 'text', width: 175, code: true},
              {
                title: isEn ? 'Result' : '评测结果',
                dataIndex: 'lastRunPassed',
                fieldType: 'enum',
                width: 110,
                render: (v: unknown) => {
                  if (v === null || v === undefined) return <Tag>{isEn ? 'Pending' : '未运行'}</Tag>
                  return v === true
                    ? <Tag color="success">{isEn ? 'PASS' : '通过'}</Tag>
                    : <Tag color="error">{isEn ? 'FAIL' : '未通过'}</Tag>
                },
              },
              {
                title: isEn ? 'Latency' : '耗时(ms)',
                dataIndex: 'lastLatencyMs',
                fieldType: 'number',
                align: 'right',
                width: 110,
                mono: true,
                render: (v: unknown) => (typeof v === 'number' ? `${v} ms` : '-'),
              },
            ]}
          />
        )}
      />
    </div>
  )
}
