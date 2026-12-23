import {useMutation, useQuery} from '@tanstack/react-query'
import {useEmbeddedWorkbench} from '@stellar-enclosure/stellar-enclosure-web-shared'
import {Alert, Button, Card, Empty, Input, Segmented, Select, Space, Tag, Typography, message} from 'antd'
import {useState} from 'react'
import {useNavigate} from 'react-router-dom'
import {knowledgeApi, type KnowledgeAnswer, type KnowledgeCitation} from '../../api/knowledge'
import {wikiApi, type WikiMultiStageQueryResponse} from '../../api/wiki'
import {useAuth} from '../../auth/AuthContext'
import {useCapability} from '../../app/capabilities'
import {LoadingBlock, QueryFailure} from '../../components/QueryState'
import {useYaoguangPageI18n} from '../../i18n/tianshuI18n'
import {KnowledgeAnswerPanel} from './KnowledgeAnswerPanel'

interface AssistantTurn {
  readonly id: string
  readonly question: string
  readonly answer: KnowledgeAnswer
}

interface AssistantSession {
  readonly id: string
  readonly index: number
  readonly kbId?: string
  readonly turns: readonly AssistantTurn[]
}

const KNOWLEDGE_ASSISTANT_FALLBACK = {
  'zh-CN': {
    noAccessAlert: '无权访问知识助手（缺少 yuheng:knowledge:read 能力）',
    sessionsTitle: '知识会话',
    newSession: '新建会话',
    sessionLabel: '会话 {index}',
    targetKb: '目标知识库',
    selectKbAria: '选择知识库',
    selectKbPlaceholder: '选择已授权知识库',
    emptyKb: '暂无可用知识库，请先在知识库中获得成员授权。',
    transcriptTitle: '{session} · 对话记录',
    citationsCount: '引用 {count} 条',
    panelTitle: '授权知识问答助手',
  },
  'en-US': {
    noAccessAlert: 'No permission to access Knowledge Assistant (missing yaoguang.page.assistant)',
    sessionsTitle: 'Sessions',
    newSession: 'New Session',
    sessionLabel: 'Session {index}',
    targetKb: 'Target Knowledge Base',
    selectKbAria: 'Select knowledge base',
    selectKbPlaceholder: 'Select an authorized knowledge base',
    emptyKb: 'No accessible knowledge bases. Request membership in a knowledge base first.',
    transcriptTitle: '{session} · Transcript',
    citationsCount: '{count} citations',
    panelTitle: 'Authorized Knowledge Assistant',
  },
} as const

const createEmptySession = (index: number, kbId?: string): AssistantSession => ({
  id: `session-${index}`,
  index,
  kbId,
  turns: [],
})

export const KnowledgeAssistantPage = () => {
  const {t} = useYaoguangPageI18n('knowledge_assistant', KNOWLEDGE_ASSISTANT_FALLBACK)
  const {embedded, requestNavigation} = useEmbeddedWorkbench()
  const navigate = useNavigate()
  const auth = useAuth()
  const canRead = useCapability('yaoguang.page.assistant')
  const authorized = Boolean(canRead && auth.authorization)

  const bases = useQuery({
    queryKey: ['knowledge', 'assistant', 'bases'],
    queryFn: ({signal}) => knowledgeApi.knowledgeBases({page: 1, size: 50}, signal),
    enabled: authorized,
    retry: false,
  })

  const [sessions, setSessions] = useState<AssistantSession[]>([createEmptySession(1)])
  const [activeSessionId, setActiveSessionId] = useState('session-1')
  const [selectedKbId, setSelectedKbId] = useState<string>()
  const [revoked, setRevoked] = useState(false)
  const [retrievalMode, setRetrievalMode] = useState<'DOC_RAG' | 'WIKI_MULTI_STAGE'>('DOC_RAG')
  const [wikiQuestion, setWikiQuestion] = useState('')
  const [wikiTurns, setWikiTurns] = useState<Array<{id: string; question: string; response: WikiMultiStageQueryResponse}>>([])

  const wikiQueryMutation = useMutation({
    mutationFn: ({kbId, question}: {kbId: string; question: string}) =>
      wikiApi.queryMultiStage(kbId, {question, mode: 'WIKI_HYBRID', topK: 6}),
    onSuccess: (res, vars) => {
      setWikiTurns((prev) => [...prev, {id: `wt-${Date.now()}`, question: vars.question, response: res}])
      setWikiQuestion('')
    },
  })

  const synthesizeMutation = useMutation({
    mutationFn: ({kbId, question, answer, citedSlugs}: {kbId: string; question: string; answer: string; citedSlugs: string[]}) =>
      wikiApi.synthesizeTurn(kbId, {question, answer, citedSlugs}),
    onSuccess: (created) => {
      void message.success(`已沉淀为综合 Wiki 页《${created.title}》`)
    },
  })

  if (!authorized || revoked) {
    return (
      <Alert
        type="warning"
        showIcon
        title={t('noAccessAlert')}
      />
    )
  }

  if (bases.isLoading) {
    return <LoadingBlock />
  }

  if (bases.isError) {
    return <QueryFailure error={bases.error} retry={() => void bases.refetch()} />
  }

  const kbItems = bases.data?.items ?? []
  const effectiveKbId = selectedKbId && kbItems.some((item) => item.id === selectedKbId)
    ? selectedKbId
    : kbItems[0]?.id

  const activeSession = sessions.find((item) => item.id === activeSessionId) ?? sessions[0]!
  const sessionTitle = (session: AssistantSession) => t('sessionLabel', {index: session.index})

  const handleNewSession = () => {
    const nextIndex = sessions.length + 1
    const next = createEmptySession(nextIndex, effectiveKbId)
    setSessions((previous) => [...previous, next])
    setActiveSessionId(next.id)
  }

  const handleAnswered = (question: string, answer: KnowledgeAnswer) => {
    setSessions((previous) => previous.map((session) => (
      session.id === activeSession.id
        ? {
            ...session,
            kbId: effectiveKbId,
            turns: [...session.turns, {id: `${session.id}:${session.turns.length + 1}`, question, answer}],
          }
        : session
    )))
  }

  const handleForbidden = () => {
    setSessions([createEmptySession(1)])
    setActiveSessionId('session-1')
    setRevoked(true)
  }

  const handleOpenWikiCitation = (citation: KnowledgeCitation) => {
    if (!effectiveKbId || !citation.pageId) return
    const targetPath = `/knowledge/${effectiveKbId}/wiki/${citation.pageId}`
    if (embedded) {
      requestNavigation('push', {path: targetPath, search: ''})
      return
    }
    navigate(targetPath)
  }

  return (
    <div
      style={{
        width: '100%',
        minWidth: 0,
        display: 'grid',
        gap: 16,
        gridTemplateColumns: 'minmax(220px, 260px) minmax(0, 1fr)',
      }}
    >
      <Card
        size="small"
        title={t('sessionsTitle')}
        extra={<Button size="small" onClick={handleNewSession}>{t('newSession')}</Button>}
      >
        <Space orientation="vertical" size="middle" style={{width: '100%'}}>
          <div>
            <Typography.Text strong>{t('targetKb')}</Typography.Text>
            <Select
              aria-label={t('selectKbAria')}
              style={{width: '100%', marginTop: 6}}
              value={effectiveKbId}
              placeholder={t('selectKbPlaceholder')}
              options={kbItems.map((kb) => ({value: kb.id, label: kb.name}))}
              onChange={(nextKbId) => setSelectedKbId(nextKbId)}
            />
          </div>
          <Space orientation="vertical" size={6} style={{width: '100%'}}>
            {sessions.map((session) => (
              <Button
                key={session.id}
                block
                type={session.id === activeSession.id ? 'primary' : 'default'}
                onClick={() => setActiveSessionId(session.id)}
              >
                {sessionTitle(session)}
              </Button>
            ))}
          </Space>
        </Space>
      </Card>

      <Space orientation="vertical" size="middle" style={{width: '100%', minWidth: 0}}>
        {!effectiveKbId ? (
          <Empty description={t('emptyKb')} />
        ) : (
          <>
            <Space style={{justifyContent: 'space-between', width: '100%'}} wrap>
              <Segmented
                value={retrievalMode}
                onChange={(val) => setRetrievalMode(val as 'DOC_RAG' | 'WIKI_MULTI_STAGE')}
                options={[
                  {value: 'DOC_RAG', label: '文档混合 RAG 问答'},
                  {value: 'WIKI_MULTI_STAGE', label: 'LLM-Wiki 多阶段图谱检索'},
                ]}
              />
            </Space>
            {retrievalMode === 'WIKI_MULTI_STAGE' ? (
              <Card size="small" title="LLM-Wiki 多阶段检索（分词 + 可选向量 + 2跳图谱扩展 + Token预算）">
                <Space orientation="vertical" size="middle" style={{width: '100%'}}>
                  <Space.Compact style={{width: '100%'}}>
                    <Input
                      placeholder="输入业务或技术问题，优先从已编译 Wiki 与图谱邻域检索..."
                      value={wikiQuestion}
                      onChange={(e) => setWikiQuestion(e.target.value)}
                      onPressEnter={() => {
                        if (wikiQuestion.trim()) {
                          wikiQueryMutation.mutate({kbId: effectiveKbId, question: wikiQuestion.trim()})
                        }
                      }}
                    />
                    <Button
                      type="primary"
                      loading={wikiQueryMutation.isPending}
                      disabled={!wikiQuestion.trim()}
                      onClick={() => wikiQueryMutation.mutate({kbId: effectiveKbId, question: wikiQuestion.trim()})}
                    >
                      Wiki 检索问答
                    </Button>
                  </Space.Compact>
                  {wikiQueryMutation.isError && (
                    <Alert type="error" showIcon title={wikiQueryMutation.error instanceof Error ? wikiQueryMutation.error.message : '检索失败'} />
                  )}
                  {wikiTurns.map((turn) => (
                    <Card
                      key={turn.id}
                      size="small"
                      type="inner"
                      title={turn.question}
                      extra={(
                        <Button
                          size="small"
                          loading={synthesizeMutation.isPending}
                          onClick={() => synthesizeMutation.mutate({
                            kbId: effectiveKbId,
                            question: turn.question,
                            answer: turn.response.answer,
                            citedSlugs: turn.response.citations.map((c) => c.slug),
                          })}
                        >
                          一键沉淀为 Wiki
                        </Button>
                      )}
                    >
                      <Space orientation="vertical" size="small" style={{width: '100%'}}>
                        <Typography.Paragraph style={{whiteSpace: 'pre-wrap', marginBottom: 8}}>
                          {turn.response.answer}
                        </Typography.Paragraph>
                        <Space wrap size={6}>
                          <Tag color="blue">种子 {turn.response.pipelineStats.lexicalSeeds} → 图谱扩展 {turn.response.pipelineStats.graphExpandedTotal}</Tag>
                          <Tag>{turn.response.pipelineStats.budgetAllocation}</Tag>
                          <Tag>{turn.response.pipelineStats.latencyMs}ms</Tag>
                        </Space>
                        <Space wrap size={6}>
                          {turn.response.citations.map((c) => (
                            <Button
                              key={c.pageId}
                              size="small"
                              onClick={() => {
                                const targetPath = `/knowledge/${effectiveKbId}/wiki/${c.pageId}`
                                if (embedded) {
                                  requestNavigation('push', {path: targetPath, search: ''})
                                } else {
                                  navigate(targetPath)
                                }
                              }}
                            >
                              [{c.refNumber}] {c.title}{c.viaGraphExpansion ? ' · 图谱扩展' : ''}
                            </Button>
                          ))}
                        </Space>
                      </Space>
                    </Card>
                  ))}
                </Space>
              </Card>
            ) : (
              <>
                {activeSession.turns.length > 0 && (
                  <Card size="small" title={t('transcriptTitle', {session: sessionTitle(activeSession)})}>
                    <Space orientation="vertical" size="small" style={{width: '100%'}}>
                      {activeSession.turns.map((turn) => (
                        <Card key={turn.id} size="small" type="inner" title={turn.question}>
                          <Space wrap>
                            <Tag>{turn.answer.outcome}</Tag>
                            <Tag>{t('citationsCount', {count: turn.answer.citations.length})}</Tag>
                          </Space>
                        </Card>
                      ))}
                    </Space>
                  </Card>
                )}
                <KnowledgeAnswerPanel
                  kbId={effectiveKbId}
                  sessionKey={activeSession.id}
                  submitOnEnter
                  cardTitle={t('panelTitle')}
                  onAnswered={(command, answer) => handleAnswered(command.question, answer)}
                  onForbidden={handleForbidden}
                  onOpenWikiCitation={handleOpenWikiCitation}
                />
              </>
            )}
          </>
        )}
      </Space>
    </div>
  )
}
