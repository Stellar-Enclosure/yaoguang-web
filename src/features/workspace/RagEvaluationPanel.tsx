import {useEffect, useRef, useState} from 'react'
import {WorkspaceTable} from '@stellar-enclosure/stellar-enclosure-web-shared'
import {Alert, Button, Collapse, Input, Progress, Space, Tag, Typography} from 'antd'
import {GatewayApiError} from '../../api/client'
import {workspaceApi, type RagSearchMode} from '../../api/workspace'
import {useYaoguangPageI18n} from '../../i18n/tianshuI18n'
import {evaluateDocuments, parseEvaluationCases, type RagEvaluationCase} from './ragEvaluation'

const MESSAGES = {
  'zh-CN': {
    title: '检索模式评测', input: '评测题集 JSON', run: '运行三种检索模式', cancel: '停止评测',
    invalid: '请输入 1～100 道题，每题包含 question 和非空字符串数组 expectedDocumentIds。',
    mode: '检索模式', success: '成功 / 总数', recall: '平均召回率', precision: '平均准确率',
    latency: '平均耗时', failure: '失败', degraded: '降级', query: '问题', status: '结果',
    pending: '运行中', completed: '已完成', cancelled: '已停止', export: '导出结果',
    annotation: '按唯一文档计算指标，失败调用单独列出，不计入平均相关性。',
  },
  'en-US': {
    title: 'Retrieval evaluation', input: 'Evaluation cases JSON', run: 'Run three search modes', cancel: 'Stop evaluation',
    invalid: 'Enter 1–100 cases, each with question and a nonempty string array expectedDocumentIds.',
    mode: 'Search mode', success: 'Succeeded / total', recall: 'Mean recall', precision: 'Mean precision',
    latency: 'Mean latency', failure: 'Failed', degraded: 'Degraded', query: 'Question', status: 'Result',
    pending: 'Running', completed: 'Completed', cancelled: 'Stopped', export: 'Export results',
    annotation: 'Metrics count unique documents. Failed calls appear separately and are excluded from relevance averages.',
  },
} as const
type EvaluationRow = ReturnType<typeof evaluateDocuments> & RagEvaluationCase & {
  readonly key: string
  readonly question: string
  readonly mode: RagSearchMode
  readonly durationMs: number
  readonly error?: string
  readonly degraded: boolean
}

export const RagEvaluationPanel = ({kbIds, topK, folderId, includeSubfolders, categoryId}: {
  readonly kbIds: readonly string[]
  readonly topK: number
  readonly folderId?: string
  readonly includeSubfolders: boolean
  readonly categoryId?: string
}) => {
  const {t} = useYaoguangPageI18n('rag_evaluation', MESSAGES)
  const [source, setSource] = useState('')
  const [rows, setRows] = useState<readonly EvaluationRow[]>([])
  const [error, setError] = useState<string>()
  const [total, setTotal] = useState(0)
  const [state, setState] = useState<'idle' | 'pending' | 'completed' | 'cancelled'>('idle')
  const controllerRef = useRef<AbortController | null>(null)
  useEffect(() => () => controllerRef.current?.abort(), [])
  const stop = () => { controllerRef.current?.abort(); controllerRef.current = null; setState('cancelled') }
  const run = async () => {
    let cases
    try { cases = parseEvaluationCases(source) } catch { setError(t('invalid')); return }
    const controller = new AbortController()
    controllerRef.current?.abort()
    controllerRef.current = controller
    setRows([])
    setError(undefined)
    setTotal(cases.length * 3)
    setState('pending')
    for (const [index, item] of cases.entries()) {
      for (const mode of ['VECTOR', 'KEYWORD', 'HYBRID'] as const) {
        if (controller.signal.aborted) return
        const started = performance.now()
        let row: EvaluationRow
        let accessLost = false
        try {
          const result = await workspaceApi.retrieve({kbIds, folderId, includeSubfolders, categoryId,
            query: item.question, topK, searchMode: mode, rerankEnabled: false, queryRewriteEnabled: false}, controller.signal)
          row = {...item, key: `${index}-${mode}`, mode,
            ...evaluateDocuments(result.hits, item.expectedDocumentIds, topK),
            durationMs: Math.round(performance.now() - started), degraded: result.retrievalReport?.degraded ?? false}
        } catch (failure) {
          if (controller.signal.aborted) return
          accessLost = failure instanceof GatewayApiError && (failure.status === 401 || failure.status === 403)
          row = {...item, key: `${index}-${mode}`, mode, ...evaluateDocuments([], item.expectedDocumentIds, topK),
            durationMs: Math.round(performance.now() - started), degraded: false,
            error: failure instanceof Error ? failure.message : t('failure')}
        }
        if (controller.signal.aborted) return
        setRows(previous => [...previous, row])
        if (accessLost) {
          controller.abort()
          setState('cancelled')
          return
        }
      }
    }
    if (!controller.signal.aborted) setState('completed')
  }
  const summaries = (['VECTOR', 'KEYWORD', 'HYBRID'] as const).map(mode => {
    const attempts = rows.filter(row => row.mode === mode)
    const successes = attempts.filter(row => !row.error)
    const mean = (key: 'recall' | 'precision' | 'reciprocalRank' | 'ndcg' | 'durationMs') => successes.length
      ? successes.reduce((sum, row) => sum + row[key], 0) / successes.length : null
    return {mode, total: attempts.length, success: successes.length, degraded: successes.filter(row => row.degraded).length,
      recall: mean('recall'), precision: mean('precision'), mrr: mean('reciprocalRank'), ndcg: mean('ndcg'), latency: mean('durationMs')}
  })
  const format = (value: number | null) => value === null ? '—' : value.toFixed(3)
  const download = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify({topK, unit: 'DOCUMENT', summaries, rows}, null, 2)], {type: 'application/json'}))
    const link = document.createElement('a')
    link.href = url
    link.download = 'rag-evaluation.json'
    link.click()
    URL.revokeObjectURL(url)
  }
  return <Collapse items={[{key: 'evaluation', label: t('title'), children: <Space orientation="vertical" style={{width: '100%'}}>
    <Input.TextArea aria-label={t('input')} value={source} onChange={event => setSource(event.target.value)} disabled={state === 'pending'} rows={4}
      placeholder={'[{"question":"…","expectedDocumentIds":["…"]}]'} />
    <Space wrap>
      <Button onClick={() => void run()} loading={state === 'pending'} disabled={kbIds.length === 0 || !source.trim()}>{t('run')}</Button>
      {state === 'pending' && <Button onClick={stop}>{t('cancel')}</Button>}
      {rows.length > 0 && <Button onClick={download}>{t('export')}</Button>}
      {state !== 'idle' && <Tag>{t(state)}</Tag>}
    </Space>
    {error && <Alert type="error" showIcon title={error} />}
    {total > 0 && <Progress percent={Math.round(rows.length / total * 100)} status={state === 'cancelled' ? 'exception' : state === 'completed' ? 'success' : 'active'} />}
    <Typography.Text type="secondary">{t('annotation')}</Typography.Text>
    {rows.length > 0 && <>
      <WorkspaceTable selectable={false} showRowNumber={false} rowKey="mode" dataSource={summaries} columns={[
        {key: 'mode', dataIndex: 'mode', title: t('mode')},
        {key: 'success', title: t('success'), render: (_, row) => `${row.success} / ${row.total}`},
        {key: 'recall', title: `${t('recall')}@${topK}`, render: (_, row) => format(row.recall)},
        {key: 'precision', title: t('precision'), render: (_, row) => format(row.precision)},
        {key: 'mrr', title: 'MRR', render: (_, row) => format(row.mrr)},
        {key: 'ndcg', title: `nDCG@${topK}`, render: (_, row) => format(row.ndcg)},
        {key: 'latency', title: t('latency'), render: (_, row) => row.latency === null ? '—' : `${Math.round(row.latency)} ms`},
        {key: 'degraded', dataIndex: 'degraded', title: t('degraded')},
      ]} />
      {rows.filter(row => row.error).map(row => <Alert key={row.key} type="error" title={`${row.mode} · ${row.question}`} description={row.error} />)}
    </>}
  </Space>}]} />
}
