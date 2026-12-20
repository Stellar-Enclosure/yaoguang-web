import {Alert, Space, Tag} from 'antd'
import type {RagRetrievalReport, RetrievalHit} from '../../api/workspace'
import {useYaoguangPageI18n} from '../../i18n/tianshuI18n'

const MESSAGES = {
  'zh-CN': {
    degraded: '检索已降级', channels: '执行渠道', failed: '失败渠道', rewritten: '检索查询',
    final: '最终分', vector: '向量分', lexical: '全文分', fusion: '融合原始分', rerank: '精排分',
  },
  'en-US': {
    degraded: 'Retrieval degraded', channels: 'Executed channels', failed: 'Failed channels', rewritten: 'Retrieval query',
    final: 'Final', vector: 'Vector', lexical: 'Lexical', fusion: 'Raw fusion', rerank: 'Rerank',
  },
} as const

export const RagDiagnostics = ({report, query}: {
  readonly report?: RagRetrievalReport
  readonly query?: {readonly original: string; readonly rewritten: string}
}) => {
  const {t} = useYaoguangPageI18n('rag_diagnostics', MESSAGES)
  return <Space orientation="vertical" size={4} style={{width: '100%'}}>
    {report?.degraded && <Alert showIcon type="warning" title={t('degraded')}
      description={`${t('failed')}: ${report.failedChannels.join(', ')}${report.stopReason ? ` · ${report.stopReason}` : ''}`} />}
    {report && <Space wrap>
      <Tag>{report.status}</Tag>
      {report.executedChannels.length > 0 && <Tag>{t('channels')} · {report.executedChannels.join(', ')}</Tag>}
    </Space>}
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
