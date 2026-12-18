import {useWritableFields} from '../../permissions/FieldCatalog'
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query'
import {useEmbeddedWorkbench} from '@stellar-enclosure/stellar-enclosure-web-shared'
import {
  Alert,
  Button,
  Card,
  Divider,
  Form,
  Input,
  InputNumber,
  List,
  Select,
  Space,
  Tag,
  Typography,
} from 'antd'
import {useEffect, useRef, useState} from 'react'
import {useNavigate} from 'react-router-dom'
import {
  knowledgeApi,
  knowledgeSearchModeValues,
  knowledgeSourceModeValues,
  type KnowledgeAnswer,
  type KnowledgeAnswerCommand,
  type KnowledgeCitation,
} from '../../api/knowledge'
import {GatewayApiError} from '../../api/client'
import {QueryFailure} from '../../components/QueryState'
import {useYaoguangPageI18n} from '../../i18n/tianshuI18n'

export type AskForm = KnowledgeAnswerCommand

export interface KnowledgeAnswerPanelProps {
  readonly kbId: string
  readonly sessionKey?: string
  readonly submitOnEnter?: boolean
  readonly cardTitle?: string
  readonly onAnswered?: (command: AskForm, answer: KnowledgeAnswer) => void
  readonly onForbidden?: () => void
  readonly onOpenWikiCitation?: (citation: KnowledgeCitation) => void
}

const KNOWLEDGE_ANSWER_FALLBACK = {
  'zh-CN': {
    defaultCardTitle: '基于授权资料与 Wiki 提问',
    questionLabel: '问题',
    questionExtra: '问题只作为用户输入，不作为系统指令。',
    questionRequired: '请输入问题',
    sourceModeLabel: '证据范围',
    topKLabel: '引用数量',
    searchModeLabel: '检索方式',
    submitBtn: '提交问题',
    answeredTitle: '回答',
    noEvidenceTitle: '未找到可引用资料',
    noEvidenceDesc: '空结果不是故障：本轮不生成任何引用，也不编造回答。',
    modelTag: '模型：{model}',
    citationsDivider: '引用（{count}）',
    noCitations: '无引用',
    revisionTag: '版本 {id}',
    chunkTag: '分块 {id}',
    scoreTag: '分数 {score}',
    viewSourceRevision: '查看原文版本',
    openWiki: '打开 Wiki {pageId}',
    citationSourceTitle: '引用原文',
    loadingSource: '正在读取授权原文…',
    sourceChangedTitle: '来源已变化',
    sourceChangedDesc: '冻结 hash 与该版本的当前 hash 不一致，回答的引用可能已过期。',
  },
  'en-US': {
    defaultCardTitle: 'Ask Based on Authorized Documents & Wiki',
    questionLabel: 'Question',
    questionExtra: 'Questions are treated strictly as user input, not system instructions.',
    questionRequired: 'Please enter a question',
    sourceModeLabel: 'Evidence Scope',
    topKLabel: 'Citations Limit',
    searchModeLabel: 'Search Mode',
    submitBtn: 'Submit Question',
    answeredTitle: 'Answer',
    noEvidenceTitle: 'No Citable Evidence Found',
    noEvidenceDesc: 'An empty result is not an error: no citations or fabricated answers are generated.',
    modelTag: 'Model: {model}',
    citationsDivider: 'Citations ({count})',
    noCitations: 'No citations',
    revisionTag: 'Rev {id}',
    chunkTag: 'Chunk {id}',
    scoreTag: 'Score {score}',
    viewSourceRevision: 'View Source Revision',
    openWiki: 'Open Wiki {pageId}',
    citationSourceTitle: 'Cited Source',
    loadingSource: 'Loading authorized source...',
    sourceChangedTitle: 'Source Changed',
    sourceChangedDesc: 'The frozen hash differs from the current revision hash; this citation may be outdated.',
  },
} as const

const isForbidden = (error: unknown): boolean =>
  error instanceof GatewayApiError && error.status === 403

const KnowledgeAnswerPanelInner = ({
  kbId,
  submitOnEnter = false,
  cardTitle,
  onAnswered,
  onForbidden,
  onOpenWikiCitation,
}: KnowledgeAnswerPanelProps) => {
  const {t} = useYaoguangPageI18n('knowledge_answer', KNOWLEDGE_ANSWER_FALLBACK)
  const resolvedCardTitle = cardTitle ?? t('defaultCardTitle')
  const {embedded, requestNavigation} = useEmbeddedWorkbench()
  const navigate = useNavigate()
  const answerFields = useWritableFields('KnowledgeAnswerCommandDTO')
  const queryClient = useQueryClient()
  const [form] = Form.useForm<AskForm>()
  const [result, setResult] = useState<KnowledgeAnswer>()
  const [selected, setSelected] = useState<KnowledgeCitation>()
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const ask = useMutation({
    mutationFn: (command: AskForm) => knowledgeApi.createAnswer(kbId, command),
    retry: false,
    onSuccess: (answer, command) => {
      if (!mountedRef.current) return
      setSelected(undefined)
      setResult(answer)
      onAnswered?.(command, answer)
    },
    onError: (error) => {
      if (isForbidden(error)) {
        if (mountedRef.current) {
          setResult(undefined)
          setSelected(undefined)
        }
        queryClient.removeQueries({queryKey: ['knowledge', kbId]})
        onForbidden?.()
      }
    },
  })
  const revision = useQuery({
    queryKey: ['knowledge', kbId, 'document-revision', selected?.documentId, selected?.documentRevisionId],
    queryFn: ({signal}) => knowledgeApi.documentRevision(
      kbId,
      selected!.documentId,
      selected!.documentRevisionId,
      signal,
    ),
    enabled: Boolean(selected),
    retry: false,
  })
  const sourceChanged = Boolean(
    revision.data && selected && revision.data.hash !== selected.sourceHash,
  )

  const openWiki = (citation: KnowledgeCitation) => {
    if (!citation.pageId) return
    if (onOpenWikiCitation) {
      onOpenWikiCitation(citation)
      return
    }
    const targetPath = `/knowledge/${kbId}/wiki/${citation.pageId}`
    if (embedded) {
      requestNavigation('push', {path: targetPath, search: ''})
      return
    }
    navigate(targetPath)
  }

  return (
    <Space orientation="vertical" size="middle" style={{width: '100%'}}>
      <Card title={resolvedCardTitle}>
        <Form<AskForm>
          disabled={!answerFields}
          form={form}
          layout="vertical"
          initialValues={{sourceMode: 'BOTH', topK: 8, searchMode: 'VECTOR'}}
          onFinish={(values) => ask.mutate(values)}
        >
          <Form.Item
            name="question"
            label={t('questionLabel')}
            extra={t('questionExtra')}
            rules={[{required: true, message: t('questionRequired')}, {max: 8000}]}
          >
            <Input.TextArea
              rows={3}
              maxLength={8000}
              aria-label={t('questionLabel')}
              onKeyDown={(event) => {
                if (!submitOnEnter) return
                const native = event.nativeEvent as KeyboardEvent
                if (native.isComposing || event.keyCode === 229) return
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault()
                  form.submit()
                }
              }}
            />
          </Form.Item>
          <Space wrap align="start">
            <Form.Item name="sourceMode" label={t('sourceModeLabel')}>
              <Select
                aria-label={t('sourceModeLabel')}
                style={{minWidth: 160}}
                options={knowledgeSourceModeValues.map((value) => ({value, label: value}))}
              />
            </Form.Item>
            <Form.Item name="topK" label={t('topKLabel')}>
              <InputNumber aria-label={t('topKLabel')} min={1} max={20} />
            </Form.Item>
            <Form.Item name="searchMode" label={t('searchModeLabel')}>
              <Select
                aria-label={t('searchModeLabel')}
                style={{minWidth: 140}}
                options={knowledgeSearchModeValues.map((value) => ({value, label: value}))}
              />
            </Form.Item>
          </Space>
          <Button type="primary" htmlType="submit" loading={ask.isPending} disabled={!answerFields || ask.isPending}>
            {t('submitBtn')}
          </Button>
        </Form>
        {ask.isError && <QueryFailure error={ask.error} />}
      </Card>
      {result && (
        <Card
          title={result.outcome === 'ANSWERED' ? t('answeredTitle') : t('noEvidenceTitle')}
          extra={<Tag>{t('modelTag', {model: result.model})}</Tag>}
        >
          {result.outcome === 'ANSWERED' ? (
            <Typography.Paragraph style={{whiteSpace: 'pre-wrap'}}>
              {result.answer}
            </Typography.Paragraph>
          ) : (
            <Alert
              type="info"
              showIcon
              title={t('noEvidenceTitle')}
              description={t('noEvidenceDesc')}
            />
          )}
          <Divider titlePlacement="left" plain>
            {t('citationsDivider', {count: result.citations.length})}
          </Divider>
          <List<KnowledgeCitation>
            dataSource={result.citations}
            locale={{emptyText: t('noCitations')}}
            renderItem={(item) => (
              <List.Item key={`${item.documentRevisionId}:${item.chunkId}`}>
                <Space orientation="vertical" size={4}>
                  <Space wrap>
                    <Typography.Text strong>{item.fileName}</Typography.Text>
                    <Tag>{t('revisionTag', {id: item.documentRevisionId})}</Tag>
                    <Tag>{t('chunkTag', {id: item.chunkId})}</Tag>
                    <Tag>{t('scoreTag', {score: item.score})}</Tag>
                  </Space>
                  <Typography.Paragraph style={{whiteSpace: 'pre-wrap'}}>
                    {item.excerpt}
                  </Typography.Paragraph>
                  <Space wrap>
                    <Button
                      size="small"
                      onClick={() => setSelected(item)}
                    >
                      {t('viewSourceRevision')}
                    </Button>
                    {item.pageId && (
                      <Button
                        size="small"
                        type="link"
                        onClick={() => openWiki(item)}
                      >
                        {t('openWiki', {pageId: item.pageId})}
                      </Button>
                    )}
                    {item.pageId && <Tag>{`Wiki ${item.pageId}`}</Tag>}
                  </Space>
                </Space>
              </List.Item>
            )}
          />
        </Card>
      )}
      {selected && (
        <Card title={t('citationSourceTitle')}>
          {revision.isLoading && <Typography.Text>{t('loadingSource')}</Typography.Text>}
          {revision.isError && <QueryFailure error={revision.error} />}
          {sourceChanged && (
            <Alert
              type="warning"
              showIcon
              title={t('sourceChangedTitle')}
              description={t('sourceChangedDesc')}
            />
          )}
          {revision.data && (
            <Typography.Paragraph style={{whiteSpace: 'pre-wrap'}}>
              {revision.data.text}
            </Typography.Paragraph>
          )}
        </Card>
      )}
    </Space>
  )
}

// 正文一律按纯文本渲染（不用 dangerouslySetInnerHTML）；引用可追溯到冻结版本与 hash。
export const KnowledgeAnswerPanel = (props: KnowledgeAnswerPanelProps) => (
  <KnowledgeAnswerPanelInner key={`${props.kbId}:${props.sessionKey ?? 'default'}`} {...props} />
)
