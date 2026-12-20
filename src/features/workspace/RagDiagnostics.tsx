import {Alert, Space, Tag} from 'antd'
import type {RagRetrievalReport, RetrievalHit} from '../../api/workspace'
import {useYaoguangPageI18n} from '../../i18n/tianshuI18n'

const MESSAGES = {
  'zh-CN': {
    degraded: '检索已降级', channels: '执行渠道', failed: '失败渠道', rewritten: '检索查询',
    final: '最终分', vector: '向量分', lexical: '全文分', fusion: '融合原始分', rerank: '精排分',
    rerankMode: '请求精排策略', rerankBackend: '生效精排', rerankReason: '精排结果说明',
    reasonDISABLED: '本次请求未启用精排', reasonINSUFFICIENT_CANDIDATES: '候选不足，跳过精排',
    reasonCLOUD_BLOCKED: '知识库策略禁止云端精排', reasonLOCAL_NOT_CONFIGURED: '未配置本地精排服务',
    reasonCLOUD_NOT_CONFIGURED: '未配置云端精排服务', reasonPROVIDER_UNAVAILABLE: '精排服务不可用，已使用召回排序',
    reasonAPPLIED: '精排已生效', rerankMs: '精排耗时',
  },
  'en-US': {
    degraded: 'Retrieval degraded', channels: 'Executed channels', failed: 'Failed channels', rewritten: 'Retrieval query',
    final: 'Final', vector: 'Vector', lexical: 'Lexical', fusion: 'Raw fusion', rerank: 'Rerank',
    rerankMode: 'Requested rerank strategy', rerankBackend: 'Effective reranker', rerankReason: 'Rerank result reason',
    reasonDISABLED: 'Reranking was disabled for this request', reasonINSUFFICIENT_CANDIDATES: 'Too few candidates; reranking skipped',
    reasonCLOUD_BLOCKED: 'Knowledge-base policy blocks cloud reranking', reasonLOCAL_NOT_CONFIGURED: 'Local reranker is not configured',
    reasonCLOUD_NOT_CONFIGURED: 'Cloud reranker is not configured', reasonPROVIDER_UNAVAILABLE: 'Reranker unavailable; retrieval ranking retained',
    reasonAPPLIED: 'Reranking applied', rerankMs: 'Rerank time',
  },
} as const

const reasonKeys = {
  DISABLED: 'reasonDISABLED', INSUFFICIENT_CANDIDATES: 'reasonINSUFFICIENT_CANDIDATES', CLOUD_BLOCKED: 'reasonCLOUD_BLOCKED',
  LOCAL_NOT_CONFIGURED: 'reasonLOCAL_NOT_CONFIGURED', CLOUD_NOT_CONFIGURED: 'reasonCLOUD_NOT_CONFIGURED',
  PROVIDER_UNAVAILABLE: 'reasonPROVIDER_UNAVAILABLE', APPLIED: 'reasonAPPLIED',
} as const

export const RagDiagnostics = ({report, query}: {
  readonly report?: RagRetrievalReport
  readonly query?: {readonly original: string; readonly rewritten: string}
}) => {
  const {t} = useYaoguangPageI18n('rag_diagnostics', MESSAGES)
  const reason = report?.rerankReason
  const reasonKey = reason && Object.hasOwn(reasonKeys, reason) ? reasonKeys[reason as keyof typeof reasonKeys] : undefined
  return <Space orientation="vertical" size={4} style={{width: '100%'}}>
    {report?.degraded && <Alert showIcon type="warning" title={t('degraded')}
      description={`${t('failed')}: ${report.failedChannels.join(', ')}${report.stopReason ? ` · ${report.stopReason}` : ''}`} />}
    {report && <Space wrap>
      <Tag>{report.status}</Tag>
      {report.executedChannels.length > 0 && <Tag>{t('channels')} · {report.executedChannels.join(', ')}</Tag>}
      {report.rerankMode && <Tag>{t('rerankMode')} · {report.rerankMode}</Tag>}
      {report.rerankBackend && <Tag>{t('rerankBackend')} · {report.rerankBackend}</Tag>}
      {typeof report.rerankMs === 'number' && Number.isFinite(report.rerankMs) && <Tag>{t('rerankMs')} · {report.rerankMs}ms</Tag>}
    </Space>}
    {report?.rerankReason && <Alert showIcon type={report.degraded ? 'warning' : 'info'}
      title={t('rerankReason')} description={reasonKey ? t(reasonKey) : reason} />}
    {query && query.rewritten !== query.original && <Alert type="info" title={`${t('rewritten')} · ${query.rewritten}`} />}
  </Space>
}

export const RagScoreTags = ({hit}: {readonly hit: RetrievalHit}) => {
  const {t} = useYaoguangPageI18n('rag_diagnostics', MESSAGES)
  const scores = [
    ['final', hit.finalScore ?? hit.score], ['vector', hit.vectorScore],
    ['lexical', hit.lexicalScore ?? hit.ftsScore], ['fusion', hit.fusionScore], ['rerank', hit.rerankScore],
  ] as const
  return <Space wrap size={4}>
    {scores.map(([kind, value]) => typeof value === 'number' && Number.isFinite(value)
      ? <Tag key={kind}>{t(kind)} {value.toFixed(kind === 'fusion' ? 6 : 4)}</Tag> : null)}
    {hit.scoreType && <Tag>{hit.scoreType}</Tag>}
    {(hit.matchedChannels ?? []).map(channel => <Tag key={channel}>{channel}</Tag>)}
  </Space>
}
