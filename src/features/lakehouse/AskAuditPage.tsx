import {useCapability} from '../../app/capabilities'
import {EyeOutlined} from '@ant-design/icons'
import {useQuery} from '@tanstack/react-query'
import {
  DEFAULT_WORKSPACE_PAGE_SIZE,
  DEFAULT_WORKSPACE_PAGE_SIZE_OPTIONS,
  WorkspaceList,
  WorkspaceTable,
  useEmbeddedWorkbench,
} from '@stellar-enclosure/stellar-enclosure-web-shared'
import {Button, Descriptions, Drawer, Input, Result, Select, Tag, Typography} from 'antd'
import {useState} from 'react'
import {lakehouseApi, type AskAuditRecordItem} from '../../api/lakehouse'
import {useYaoguangLocale} from '../../i18n/tianshuI18n'

const STATUS_COLOR: Record<string, string> = {
  SUCCEEDED: 'success',
  CLARIFY: 'processing',
  BLOCKED: 'error',
  FAILED: 'warning',
}

export const AskAuditPage = () => {
  const {isEn} = useYaoguangLocale()
  const canRead = useCapability('yaoguang.button.AskAuditPage.read')
  const {embedded} = useEmbeddedWorkbench()
  const [draftKeyword, setDraftKeyword] = useState('')
  const [keyword, setKeyword] = useState('')
  const [status, setStatus] = useState<string | undefined>()
  const [pageNo, setPageNo] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_WORKSPACE_PAGE_SIZE)
  const [selected, setSelected] = useState<AskAuditRecordItem | null>(null)

  const auditQuery = useQuery({
    queryKey: ['lakehouse', 'ask-audit', status, keyword, pageNo, pageSize],
    queryFn: () => lakehouseApi.listAuditRecords({status, keyword, page: pageNo, pageSize}),
    enabled: canRead,
  })

  if (!canRead) return <Result status="403" title="403" subTitle={isEn ? 'Audit read permission required' : '缺少查询审计操作权限'} />

  return (
    <div style={{flex: '1 1 0%', display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0}}>
      {!embedded && (
        <Typography.Title level={4} style={{marginTop: 0, marginBottom: 12}}>
          {isEn ? 'Query Audit' : '查询审计'}
        </Typography.Title>
      )}
      <WorkspaceList
        ariaLabel={isEn ? 'Query Audit' : '查询审计'}
        preserveTableOnEmpty
        search={{
          loading: auditQuery.isFetching,
          onSearch: () => {
            setKeyword(draftKeyword.trim())
            setPageNo(1)
          },
          onReset: () => {
            setDraftKeyword('')
            setKeyword('')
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
                  placeholder={isEn ? 'Question, user, or SQL' : '问句、账号或编译 SQL'}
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
              label: isEn ? 'Status' : '执行状态',
              control: (
                <Select
                  allowClear
                  style={{width: '100%'}}
                  placeholder={isEn ? 'All' : '全部状态'}
                  aria-label={isEn ? 'Status' : '执行状态'}
                  value={status}
                  onChange={(v) => {
                    setStatus(v)
                    setPageNo(1)
                  }}
                  options={[
                    {value: 'SUCCEEDED', label: isEn ? 'Succeeded' : '执行成功'},
                    {value: 'BLOCKED', label: isEn ? 'Blocked' : '安全拦截'},
                    {value: 'CLARIFY', label: isEn ? 'Clarify' : '待澄清'},
                    {value: 'FAILED', label: isEn ? 'Failed' : '执行失败'},
                  ]}
                />
              ),
            },
          ],
        }}
        onRefresh={() => void auditQuery.refetch()}
        pageState={{
          loading: auditQuery.isLoading,
          error: auditQuery.isError ? auditQuery.error : null,
          empty: false,
          onRetry: () => void auditQuery.refetch(),
        }}
        pagination={{
          mode: 'page',
          current: pageNo,
          pageSize,
          total: auditQuery.data?.total ?? 0,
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
          <WorkspaceTable<AskAuditRecordItem>
            rowKey="id"
            loading={auditQuery.isLoading}
            locale={{emptyText: isEn ? 'No query audit records' : '暂无查询审计记录'}}
            dataSource={[...(auditQuery.data?.items ?? [])]}
            columns={[
              {
                title: isEn ? 'Timestamp' : '查询时间',
                dataIndex: 'createdAt',
                fieldType: 'datetime',
                width: 185,
                render: (v: unknown) => (typeof v === 'string' && v ? new Date(v).toLocaleString() : '-'),
              },
              {title: isEn ? 'Actor' : '发起账号', dataIndex: 'actor', fieldType: 'text', width: 140, code: true},
              {title: isEn ? 'Question' : '查询问句', dataIndex: 'question', fieldType: 'text', width: 280, strong: true},
              {
                title: isEn ? 'Status' : '状态',
                dataIndex: 'status',
                fieldType: 'enum',
                width: 115,
                render: (v: unknown) => {
                  const s = String(v || '')
                  return <Tag color={STATUS_COLOR[s] ?? 'default'}>{s}</Tag>
                },
              },
              {title: isEn ? 'DataScope' : '数据权限策略', dataIndex: 'dataScopeSummary', fieldType: 'text', width: 210},
              {
                title: isEn ? 'Rows' : '返回行数',
                dataIndex: 'rowCount',
                fieldType: 'number',
                align: 'right',
                width: 95,
                mono: true,
              },
              {
                title: isEn ? 'Latency' : '耗时(ms)',
                dataIndex: 'latencyMs',
                fieldType: 'number',
                align: 'right',
                width: 105,
                mono: true,
              },
              {
                title: isEn ? 'Actions' : '操作',
                key: 'actions',
                width: 100,
                fixed: 'right',
                render: (_: unknown, row) => (
                  <Button size="small" icon={<EyeOutlined />} onClick={() => setSelected(row)}>
                    {isEn ? 'Detail' : '审计详情'}
                  </Button>
                ),
              },
            ]}
          />
        )}
      />

      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={isEn ? 'Query Security Audit Detail' : '智能问数安全审计详情'}
        size="large"
      >
        {selected && (
          <Descriptions bordered size="small" column={1}>
            <Descriptions.Item label={isEn ? 'Time' : '发起时间'}>
              {new Date(selected.createdAt).toLocaleString()}
            </Descriptions.Item>
            <Descriptions.Item label={isEn ? 'Actor' : '发起账号'}>{selected.actor}</Descriptions.Item>
            <Descriptions.Item label={isEn ? 'Status' : '审计结论'}>
              <Tag color={STATUS_COLOR[selected.status] ?? 'default'}>{selected.status}</Tag>
            </Descriptions.Item>
            {selected.blockReason && (
              <Descriptions.Item label={isEn ? 'Interception Policy' : '拦截策略'}>
                <Tag color="error">{selected.blockReason}</Tag>
              </Descriptions.Item>
            )}
            <Descriptions.Item label={isEn ? 'DataScope' : '生效数据权限'}>
              {selected.dataScopeSummary || '-'}
            </Descriptions.Item>
            <Descriptions.Item label={isEn ? 'Question' : '原始问句'}>{selected.question}</Descriptions.Item>
            <Descriptions.Item label={isEn ? 'Answer Summary' : '结果摘要'}>
              {selected.answerSummary || '-'}
            </Descriptions.Item>
            <Descriptions.Item label={isEn ? 'SQL Fingerprint' : 'SQL 指纹'}>
              {selected.sqlFingerprint || '-'}
            </Descriptions.Item>
            <Descriptions.Item label={isEn ? 'Compiled SQL' : '编译 SQL'}>
              <Typography.Paragraph code copyable={Boolean(selected.compiledSql)} style={{marginBottom: 0, whiteSpace: 'pre-wrap'}}>
                {selected.compiledSql || '-'}
              </Typography.Paragraph>
            </Descriptions.Item>
          </Descriptions>
        )}
      </Drawer>
    </div>
  )
}
