import {useCapability} from '../../app/capabilities'
import {useAuth} from '../../auth/AuthContext'
import {isTianquanSessionSnapshot} from '../../auth/tianquanSession'
import {
  BarChartOutlined,
  CodeOutlined,
  DislikeOutlined,
  LikeOutlined,
  PlusOutlined,
  SendOutlined,
  TableOutlined,
} from '@ant-design/icons'
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query'
import {Alert, Button, Collapse, Empty, Input, Segmented, Space, Spin, Table, Tag, Typography} from 'antd'
import {useMemo, useState} from 'react'
import {lakehouseApi, type AskRecordItem} from '../../api/lakehouse'
import {useYaoguangLocale} from '../../i18n/tianshuI18n'
import './AskDataWorkspacePage.css'

const STARTER_PROMPTS = [
  {domain: '网关调用域', text: '近30天按天查看网关总调用量趋势'},
  {domain: '网关调用域', text: '近30天各服务的网关调用错误率排行'},
  {domain: '网关调用域', text: '近30天各接口的网关P95响应耗时'},
  {domain: '网关调用域', text: '近30天各模型的大模型Token消耗量'},
  {domain: '会员营销域', text: '近30天新增注册客户数按天趋势'},
  {domain: '会员营销域', text: '近90天按计费周期统计会员订阅成交金额'},
  {domain: '会员营销域', text: '近90天各活动的营销活动领取次数与核销转化率'},
  {domain: '官方公共数据', text: '查看官方SaaS行业基准中位值'},
]

const formatNum = (val: unknown): string => {
  if (typeof val === 'number') {
    return Number.isInteger(val) ? val.toLocaleString() : val.toLocaleString(undefined, {maximumFractionDigits: 2})
  }
  const n = Number(val)
  if (!Number.isNaN(n) && val !== '' && val !== null && val !== undefined) {
    return Number.isInteger(n) ? n.toLocaleString() : n.toLocaleString(undefined, {maximumFractionDigits: 2})
  }
  return val === null || val === undefined ? '-' : String(val)
}

const MetricSvgChart = ({record}: {readonly record: AskRecordItem}) => {
  const spec = record.chartSpec ?? {}
  const rows = record.rows ?? []
  const yField = spec.yFields?.[0] ?? ''
  const xField = spec.xField ?? 'dt'
  const unit = spec.unit ?? ''

  if (rows.length === 0 || !yField) {
    return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} />
  }

  if (spec.chartType === 'kpi' || rows.length === 1) {
    const first = rows[0]!
    return (
      <div className="yg-ask-kpi-strip">
        {(spec.metrics ?? [{code: yField, name: yField, unit, description: '', version: 1}]).map((m) => (
          <div key={m.code} className="yg-ask-kpi-tile">
            <div className="yg-ask-kpi-label">{m.name} (v{m.version})</div>
            <div className="yg-ask-kpi-value">
              {formatNum(first[m.code])}
              {m.unit ? <span style={{fontSize: 13, fontWeight: 500, marginLeft: 4}}>{m.unit}</span> : null}
            </div>
          </div>
        ))}
      </div>
    )
  }

  const points = rows.slice(0, 60).map((r, i) => ({
    label: String(r[xField] ?? i + 1),
    value: Number(r[yField] ?? 0) || 0,
  }))
  const maxVal = Math.max(...points.map((p) => p.value), 1)

  if (spec.chartType === 'bar') {
    return (
      <div style={{display: 'flex', flexDirection: 'column', gap: 8}}>
        {points.slice(0, 12).map((pt) => {
          const pct = Math.max(2, Math.round((pt.value / maxVal) * 100))
          return (
            <div key={pt.label} style={{display: 'flex', alignItems: 'center', gap: 10}}>
              <div style={{width: 170, fontSize: 12, color: '#334155', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'}} title={pt.label}>
                {pt.label}
              </div>
              <div style={{flex: 1, height: 18, background: '#F1F5F9', borderRadius: 4, overflow: 'hidden'}}>
                <div style={{width: `${pct}%`, height: '100%', background: 'linear-gradient(90deg, #3157D5 0%, #5B7CFA 100%)', borderRadius: 4}} />
              </div>
              <div style={{width: 105, textAlign: 'right', fontSize: 12, fontWeight: 600, color: '#1E293B', fontVariantNumeric: 'tabular-nums'}}>
                {formatNum(pt.value)}{unit ? ` ${unit}` : ''}
              </div>
            </div>
          )
        })}
      </div>
    )
  }

  // Responsive SVG Line + Area trend chart
  const width = 760
  const height = 210
  const padL = 54
  const padR = 20
  const padT = 18
  const padB = 30
  const plotW = width - padL - padR
  const plotH = height - padT - padB
  const coords = points.map((p, idx) => {
    const x = padL + (points.length === 1 ? plotW / 2 : (idx / (points.length - 1)) * plotW)
    const y = padT + plotH - (p.value / maxVal) * plotH
    return {x, y, ...p}
  })
  const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ')
  const areaPath = `${linePath} L ${coords[coords.length - 1]!.x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${coords[0]!.x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`

  return (
    <svg viewBox={`0 0 ${width} ${height}`} style={{width: '100%', height: 210, display: 'block'}} role="img" aria-label="metric-trend-chart">
      <defs>
        <linearGradient id={`ygAskArea-${record.id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3157D5" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#3157D5" stopOpacity="0.01" />
        </linearGradient>
      </defs>
      {[0, 0.5, 1].map((ratio) => {
        const y = padT + plotH - ratio * plotH
        return (
          <g key={ratio}>
            <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="#EEF2F6" strokeDasharray="3 3" />
            <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="10" fill="#64748B">
              {formatNum(Math.round(maxVal * ratio * 100) / 100)}
            </text>
          </g>
        )
      })}
      <path d={areaPath} fill={`url(#ygAskArea-${record.id})`} />
      <path d={linePath} fill="none" stroke="#3157D5" strokeWidth="2.2" strokeLinejoin="round" />
      {coords.map((c, idx) =>
        coords.length <= 20 || idx === 0 || idx === coords.length - 1 || idx % Math.ceil(coords.length / 6) === 0 ? (
          <g key={c.label}>
            <circle cx={c.x} cy={c.y} r="3.2" fill="#FFFFFF" stroke="#3157D5" strokeWidth="2" />
            <text x={c.x} y={height - 8} textAnchor="middle" fontSize="10" fill="#64748B">
              {c.label.slice(-5)}
            </text>
          </g>
        ) : null,
      )}
    </svg>
  )
}

export const AskDataWorkspacePage = () => {
  const {isEn} = useYaoguangLocale()
  const {authorization} = useAuth()
  const canFeedback = !!authorization && !isTianquanSessionSnapshot(authorization.snapshot)
  const canQuery = useCapability('yaoguang.button.AskDataWorkspacePage.query')
  const queryClient = useQueryClient()
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null)
  const [domainFilter, setDomainFilter] = useState<string>('')
  const [questionInput, setQuestionInput] = useState('')
  const [viewModeByRec, setViewModeByRec] = useState<Record<string, 'chart' | 'table'>>({})
  const [lastErrorMsg, setLastErrorMsg] = useState<string | null>(null)

  const sessionsQuery = useQuery({
    queryKey: ['lakehouse', 'ask-sessions'],
    queryFn: () => lakehouseApi.listAskSessions(),
  })

  const activeDetailQuery = useQuery({
    queryKey: ['lakehouse', 'ask-session', activeSessionId],
    queryFn: () => lakehouseApi.getAskSession(activeSessionId!),
    enabled: Boolean(activeSessionId),
  })

  const askMutation = useMutation({
    mutationFn: (payload: {question: string; selectedMetricCode?: string}) =>
      lakehouseApi.askQuestion({
        question: payload.question,
        sessionId: activeSessionId,
        domainFilter: domainFilter || undefined,
        selectedMetricCode: payload.selectedMetricCode,
      }),
    onSuccess: (record) => {
      setLastErrorMsg(null)
      setQuestionInput('')
      if (record.sessionId) {
        setActiveSessionId(record.sessionId)
        void queryClient.invalidateQueries({queryKey: ['lakehouse', 'ask-session', record.sessionId]})
      }
      void queryClient.invalidateQueries({queryKey: ['lakehouse', 'ask-sessions']})
    },
    onError: (err) => {
      const status = (err as {status?: number}).status
      if (status === 403) {
        setLastErrorMsg(isEn
          ? 'Access denied by multi-tenant data boundary policy and recorded in query audit.'
          : '该请求超出当前租户或组织的数据授权边界，已被安全守卫拦截并记入查询审计。')
      } else {
        setLastErrorMsg(isEn ? 'Query execution failed. Please refine your question.' : '问数执行失败，请调整问题表述后重试。')
      }
    },
  })

  const feedbackMutation = useMutation({
    mutationFn: (args: {recordId: string; feedback: 'UP' | 'DOWN'}) =>
      lakehouseApi.submitAskFeedback(args.recordId, args.feedback),
    onSuccess: () => {
      if (activeSessionId) {
        void queryClient.invalidateQueries({queryKey: ['lakehouse', 'ask-session', activeSessionId]})
      }
    },
  })

  const visiblePrompts = useMemo(
    () => STARTER_PROMPTS.filter((p) => !domainFilter || p.domain === domainFilter),
    [domainFilter],
  )

  const submitQuestion = (text?: string, selectedMetricCode?: string) => {
    const q = (text ?? questionInput).trim()
    if (!canQuery || !q || askMutation.isPending) return
    askMutation.mutate({question: q, selectedMetricCode})
  }

  const records = activeDetailQuery.data?.records ?? []

  return (
    <div className="yg-ask-shell">
      <aside className="yg-ask-rail" aria-label={isEn ? 'Ask Sessions' : '问数会话列表'}>
        <div className="yg-ask-rail-head">
          <Typography.Text strong style={{fontSize: 13}}>
            {isEn ? 'Sessions' : '问数会话'}
          </Typography.Text>
          <Button
            size="small"
            icon={<PlusOutlined />}
            onClick={() => {
              setActiveSessionId(null)
              setLastErrorMsg(null)
            }}
          >
            {isEn ? 'New' : '新会话'}
          </Button>
        </div>
        <div className="yg-ask-rail-list">
          {(sessionsQuery.data?.items ?? []).map((sess) => {
            const active = sess.id === activeSessionId
            return (
              <Button
                key={sess.id}
                type={active ? 'primary' : 'text'}
                ghost={active}
                style={{
                  justifyContent: 'flex-start',
                  textAlign: 'left',
                  height: 'auto',
                  padding: '8px 10px',
                  whiteSpace: 'normal',
                }}
                onClick={() => {
                  setActiveSessionId(sess.id)
                  setLastErrorMsg(null)
                }}
              >
                <span style={{fontSize: 13, lineHeight: 1.35}}>{sess.title}</span>
              </Button>
            )
          })}
        </div>
      </aside>

      <section className="yg-ask-main">
        <div className="yg-ask-toolbar">
          <Segmented
            value={domainFilter}
            onChange={(val) => setDomainFilter(String(val))}
            options={[
              {value: '', label: isEn ? 'All Domains' : '全部数据域'},
              {value: '网关调用域', label: '网关调用域'},
              {value: '会员营销域', label: '会员营销域'},
              {value: '官方公共数据', label: '官方公共基准'},
            ]}
          />
          <Space size={6} wrap>
            <Tag color="blue">{isEn ? 'Semantic SQL Compiler' : '语义层受控编译'}</Tag>
            <Tag>{isEn ? 'Read-Only Doris' : 'Doris 只读隔离'}</Tag>
          </Space>
        </div>

        <div className="yg-ask-feed">
          {lastErrorMsg && (
            <Alert type="warning" showIcon closable onClose={() => setLastErrorMsg(null)} title={lastErrorMsg} />
          )}

          {records.length === 0 && !askMutation.isPending && (
            <Space orientation="vertical" size="middle" style={{width: '100%', paddingTop: 12}}>
              <Space wrap size={[8, 8]}>
                {visiblePrompts.map((p) => (
                  <Button key={p.text} size="small" disabled={!canQuery} onClick={() => submitQuestion(p.text)}>
                    {p.text}
                  </Button>
                ))}
              </Space>
            </Space>
          )}

          {records.map((rec) => {
            const mode = viewModeByRec[rec.id] ?? 'chart'
            const cols = rec.rows.length > 0 ? Object.keys(rec.rows[0]!) : []
            return (
              <article key={rec.id} className="yg-ask-card">
                <div className="yg-ask-question-row">
                  <div className="yg-ask-question-text">{rec.question}</div>
                  <Space size={6} wrap>
                    {rec.dataScopeSummary && <Tag color="geekblue">{rec.dataScopeSummary}</Tag>}
                    <Tag>{rec.latencyMs} ms</Tag>
                    {rec.rows.length > 0 && (
                      <Segmented
                        size="small"
                        value={mode}
                        onChange={(v) => setViewModeByRec((prev) => ({...prev, [rec.id]: v as 'chart' | 'table'}))}
                        options={[
                          {value: 'chart', icon: <BarChartOutlined />},
                          {value: 'table', icon: <TableOutlined />},
                        ]}
                      />
                    )}
                  </Space>
                </div>

                <div className="yg-ask-summary-box">{rec.answerSummary}</div>

                {rec.status === 'CLARIFY' && rec.clarifyOptions.length > 0 && (
                  <Space wrap>
                    {rec.clarifyOptions.map((opt) => (
                      <Button
                        key={opt.metricCode}
                        size="small"
                        type="primary"
                        ghost
                        disabled={!canQuery}
                        onClick={() => submitQuestion(rec.question, opt.metricCode)}
                      >
                        {opt.metricName} ({opt.domainName})
                      </Button>
                    ))}
                  </Space>
                )}

                {rec.status === 'SUCCEEDED' && (
                  <div className="yg-ask-chart-box">
                    {mode === 'chart' ? (
                      <MetricSvgChart record={rec} />
                    ) : (
                      <Table
                        size="small"
                        pagination={{pageSize: 10}}
                        scroll={{x: 'max-content'}}
                        rowKey={(_, idx) => String(idx)}
                        dataSource={[...rec.rows]}
                        columns={cols.map((c) => ({
                          title: c,
                          dataIndex: c,
                          render: (v: unknown) => formatNum(v),
                        }))}
                      />
                    )}
                  </div>
                )}

                <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8}}>
                  <Space size={6} wrap>
                    {(rec.chartSpec?.metrics ?? []).map((m) => (
                      <Tag key={m.code} color="processing">
                        {m.name} · {m.code} · v{m.version}
                      </Tag>
                    ))}
                  </Space>
                  <Space size={4}>
                    <Button
                      size="small"
                      type={rec.feedback === 'UP' ? 'primary' : 'text'}
                      icon={<LikeOutlined />}
                      aria-label={isEn ? 'Helpful' : '有帮助'}
                      disabled={!canFeedback}
                      onClick={() => { if (canFeedback) feedbackMutation.mutate({recordId: rec.id, feedback: 'UP'}) }}
                    />
                    <Button
                      size="small"
                      type={rec.feedback === 'DOWN' ? 'primary' : 'text'}
                      danger={rec.feedback === 'DOWN'}
                      icon={<DislikeOutlined />}
                      aria-label={isEn ? 'Not helpful' : '需改进'}
                      disabled={!canFeedback}
                      onClick={() => { if (canFeedback) feedbackMutation.mutate({recordId: rec.id, feedback: 'DOWN'}) }}
                    />
                  </Space>
                </div>

                {rec.compiledSql && (
                  <Collapse
                    size="small"
                    items={[
                      {
                        key: 'sql',
                        label: (
                          <Space size={6}>
                            <CodeOutlined />
                            <span>{isEn ? 'Compiled Doris SQL & Fingerprint' : '查看受控编译 Doris SQL 与安全指纹'}</span>
                            {rec.sqlFingerprint && <Tag>{rec.sqlFingerprint.slice(0, 12)}</Tag>}
                          </Space>
                        ),
                        children: (
                          <Typography.Paragraph code copyable style={{marginBottom: 0, whiteSpace: 'pre-wrap', fontSize: 12}}>
                            {rec.compiledSql}
                          </Typography.Paragraph>
                        ),
                      },
                    ]}
                  />
                )}
              </article>
            )
          })}

          {askMutation.isPending && (
            <div className="yg-ask-card" style={{alignItems: 'center', padding: 24}}>
              <Spin description={isEn ? 'Compiling semantic metric & querying Doris...' : '正在解析指标口径并执行 Doris 查询...'} />
            </div>
          )}
        </div>

        <div className="yg-ask-composer">
          {records.length > 0 && (
            <Space wrap size={[6, 6]}>
              {visiblePrompts.slice(0, 4).map((p) => (
                <Button key={p.text} size="small" type="dashed" disabled={!canQuery} onClick={() => submitQuestion(p.text)}>
                  {p.text}
                </Button>
              ))}
            </Space>
          )}
          <div className="yg-ask-composer-row">
            <Input.TextArea
              autoSize={{minRows: 1, maxRows: 3}}
              value={questionInput}
              placeholder={isEn
                ? 'Ask governed metrics, e.g. "Gateway total calls trend over last 30 days"...'
                : '输入经营指标问题，例如：近30天各服务的网关调用错误率排行...'}
              aria-label={isEn ? 'Metric Question' : '问数输入框'}
              onChange={(e) => setQuestionInput(e.target.value)}
              onPressEnter={(e) => {
                if (!e.shiftKey) {
                  e.preventDefault()
                  submitQuestion()
                }
              }}
            />
            <Button
              type="primary"
              icon={<SendOutlined />}
              disabled={!canQuery}
              loading={askMutation.isPending}
              onClick={() => submitQuestion()}
            >
              {isEn ? 'Ask' : '问数'}
            </Button>
          </div>
        </div>
      </section>
    </div>
  )
}
