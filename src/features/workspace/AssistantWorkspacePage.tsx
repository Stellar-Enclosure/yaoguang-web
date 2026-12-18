import {PictureOutlined} from '@ant-design/icons'
import {useMutation, useQuery} from '@tanstack/react-query'
import {useEmbeddedWorkbench} from '@stellar-enclosure/stellar-enclosure-web-shared'
import {
  Alert,
  Button,
  Card,
  Divider,
  Empty,
  Input,
  InputNumber,
  List,
  Select,
  Space,
  Switch,
  Tag,
  Typography,
} from 'antd'
import {useRef, useState} from 'react'
import {
  workspaceApi,
  type ModalityFilter,
  type WorkspaceAnswerResponse,
} from '../../api/workspace'
import {AuthAssetImage} from '../../components/AuthAssetImage'
import {useYaoguangPageI18n} from '../../i18n/tianshuI18n'

interface Turn {
  readonly id: string
  readonly question: string
  readonly attachedImageName?: string
  readonly response: WorkspaceAnswerResponse
}

interface Session {
  readonly id: string
  readonly index: number
  readonly customTitle?: string
  readonly turns: readonly Turn[]
}

const ASSISTANT_WORKSPACE_FALLBACK = {
  'zh-CN': {
    pageTitle: '多模态知识问答助手',
    sessionsTitle: '对话会话',
    newSessionBtn: '新建',
    defaultSessionTitle: '新会话 {index}',
    defaultImageQuestion: '请结合检索知识库解析这张图片内容并给出解答',
    scopeCardTitle: '联合检索范围（本租户自有库 + 官方公共向量库）',
    kbSelectPlaceholder: '选择知识库（支持多库跨租户公共库联合）',
    badgeOfficialPublic: '[官方公共] ',
    badgeTenant: '[本租户] ',
    folderPlaceholder: '限定树状分组目录',
    includeSubfolders: '含子目录',
    categoryPlaceholder: '限定知识分类',
    modeHybrid: '混合检索 (HNSW+GIN RRF)',
    modeVector: '稠密向量 (bge-m3)',
    modeKeyword: '全文分词检索',
    modalityAll: '全部模态',
    modalityTextOnly: '仅文本',
    modalityImageOnly: '仅图片',
    modalityTableOnly: '仅表格',
    topKLabel: 'TopK',
    transcriptTitle: '问答记录',
    emptyTranscript: '在下方输入问题（可粘贴或附带报错截图/架构图）开始多模态知识问答',
    questionPrefix: '问：{question}',
    attachedImageTag: '附图: {name}',
    multimodalUsedTag: '看图多模态推理',
    authorizedDocsTag: '授权文档 {count}',
    latencyTag: 'Embed {embed}ms · 检索 {search}ms · 生成 {gen}ms',
    citationsDivider: '引用依据（{count}）',
    tagOfficialPublic: '官方公共',
    tagTenant: '本租户',
    modalityImage: '图片',
    modalityTable: '表格',
    modalityText: '文本',
    combinedScoreTag: '综合分 {score}',
    vectorScoreTag: '向量分 {score}',
    askFailed: '问答请求失败',
    attachedImageAlert: '提问附图：{name}',
    removeBtn: '移除',
    attachImageBtn: '附图',
    placeholderNoKb: '请先创建或选择知识库',
    placeholderInput: '输入问题（支持 Ctrl/Cmd+V 粘贴截图），按 Enter 发送（Shift+Enter 换行）...',
    sendBtn: '发送提问',
  },
  'en-US': {
    pageTitle: 'Multimodal Knowledge Assistant',
    sessionsTitle: 'Sessions',
    newSessionBtn: 'New',
    defaultSessionTitle: 'New Session {index}',
    defaultImageQuestion: 'Analyze this image against the retrieved knowledge base and provide an answer.',
    scopeCardTitle: 'Federated Retrieval Scope (Tenant KBs + Official Public KBs)',
    kbSelectPlaceholder: 'Select knowledge bases (supports cross-tenant public KBs)',
    badgeOfficialPublic: '[Official Public] ',
    badgeTenant: '[Tenant] ',
    folderPlaceholder: 'Filter by folder',
    includeSubfolders: 'Subfolders',
    categoryPlaceholder: 'Filter by category',
    modeHybrid: 'Hybrid (HNSW+GIN RRF)',
    modeVector: 'Dense Vector (bge-m3)',
    modeKeyword: 'Full-Text Keyword',
    modalityAll: 'All Modalities',
    modalityTextOnly: 'Text Only',
    modalityImageOnly: 'Image Only',
    modalityTableOnly: 'Table Only',
    topKLabel: 'TopK',
    transcriptTitle: 'Q&A Transcript',
    emptyTranscript: 'Ask a question below (paste or attach a screenshot/diagram) to start multimodal Q&A.',
    questionPrefix: 'Q: {question}',
    attachedImageTag: 'Image: {name}',
    multimodalUsedTag: 'Vision Reasoning',
    authorizedDocsTag: '{count} authorized docs',
    latencyTag: 'Embed {embed}ms · Search {search}ms · Gen {gen}ms',
    citationsDivider: 'Citations ({count})',
    tagOfficialPublic: 'Official Public',
    tagTenant: 'Tenant',
    modalityImage: 'Image',
    modalityTable: 'Table',
    modalityText: 'Text',
    combinedScoreTag: 'Score {score}',
    vectorScoreTag: 'Vector {score}',
    askFailed: 'Q&A request failed',
    attachedImageAlert: 'Attached image: {name}',
    removeBtn: 'Remove',
    attachImageBtn: 'Image',
    placeholderNoKb: 'Create or select a knowledge base first',
    placeholderInput: 'Ask a question (Ctrl/Cmd+V to paste screenshots). Press Enter to send (Shift+Enter for newline)...',
    sendBtn: 'Send',
  },
} as const

export const AssistantWorkspacePage = () => {
  const {t} = useYaoguangPageI18n('assistant_workspace', ASSISTANT_WORKSPACE_FALLBACK)
  const {embedded} = useEmbeddedWorkbench()
  const [sessions, setSessions] = useState<Session[]>([{id: 's-1', index: 1, turns: []}])
  const [activeId, setActiveId] = useState('s-1')
  const [selectedKbIds, setSelectedKbIds] = useState<string[]>([])
  const [folderId, setFolderId] = useState<string | undefined>()
  const [includeSubfolders, setIncludeSubfolders] = useState(true)
  const [categoryId, setCategoryId] = useState<string | undefined>()
  const [searchMode, setSearchMode] = useState<'HYBRID' | 'VECTOR' | 'KEYWORD'>('HYBRID')
  const [modalityFilter, setModalityFilter] = useState<ModalityFilter>('ALL')
  const [topK, setTopK] = useState(8)
  const [question, setQuestion] = useState('')
  const [questionImage, setQuestionImage] = useState<File | null>(null)
  const imageInputRef = useRef<HTMLInputElement | null>(null)

  const kbsQuery = useQuery({
    queryKey: ['workspace', 'kbs'],
    queryFn: ({signal}) => workspaceApi.listKnowledgeBases(undefined, signal),
  })
  const categoriesQuery = useQuery({
    queryKey: ['workspace', 'categories'],
    queryFn: ({signal}) => workspaceApi.listCategories(signal),
  })

  const kbItems = kbsQuery.data?.items ?? []
  const effectiveKbIds = selectedKbIds.length > 0 ? selectedKbIds : (kbItems[0] ? [kbItems[0].id] : [])
  const singleKbId = effectiveKbIds.length === 1 ? effectiveKbIds[0] : undefined

  const foldersQuery = useQuery({
    queryKey: ['workspace', 'folders', singleKbId],
    queryFn: ({signal}) => workspaceApi.listFolders(singleKbId!, signal),
    enabled: Boolean(singleKbId),
  })

  const activeSession = sessions.find((s) => s.id === activeId) ?? sessions[0]!

  const askMutation = useMutation({
    mutationFn: (payload: {q: string; img: File | null}) => {
      const history = activeSession.turns.map((turn) => ({question: turn.question, answer: turn.response.answer}))
      if (payload.img) {
        return workspaceApi.answerMultimodal({
          image: payload.img,
          question: payload.q,
          kbIds: effectiveKbIds,
          searchMode,
          modalityFilter,
          topK,
          history,
        })
      }
      return workspaceApi.answer({
        kbIds: effectiveKbIds,
        folderId: singleKbId ? folderId : undefined,
        includeSubfolders,
        categoryId,
        question: payload.q,
        searchMode,
        modalityFilter,
        topK,
        history,
      })
    },
    onSuccess: (resp, payload) => {
      setQuestion('')
      setQuestionImage(null)
      setSessions((prev) => prev.map((s) => s.id === activeSession.id
        ? {
            ...s,
            customTitle: s.turns.length === 0 ? payload.q.slice(0, 16) : s.customTitle,
            turns: [
              ...s.turns,
              {
                id: `${s.id}-${s.turns.length + 1}`,
                question: payload.q,
                attachedImageName: payload.img?.name,
                response: resp,
              },
            ],
          }
        : s))
    },
  })

  const handleSubmit = () => {
    const trimmed = question.trim() || (questionImage ? t('defaultImageQuestion') : '')
    if (!trimmed || effectiveKbIds.length === 0 || askMutation.isPending) return
    askMutation.mutate({q: trimmed, img: questionImage})
  }

  return (
    <Space orientation="vertical" size="middle" style={{width: '100%'}}>
      {!embedded && <Typography.Title level={4} style={{margin: 0}}>{t('pageTitle')}</Typography.Title>}

      <div style={{display: 'grid', gap: 16, gridTemplateColumns: '240px minmax(0, 1fr)'}}>
        <Card
          size="small"
          title={t('sessionsTitle')}
          extra={(
            <Button
              size="small"
              onClick={() => {
                const nextIndex = sessions.length + 1
                const nextId = `s-${nextIndex}`
                setSessions((prev) => [...prev, {id: nextId, index: nextIndex, turns: []}])
                setActiveId(nextId)
              }}
            >
              {t('newSessionBtn')}
            </Button>
          )}
        >
          <Space orientation="vertical" size="small" style={{width: '100%'}}>
            {sessions.map((s) => (
              <Button
                key={s.id}
                block
                type={s.id === activeSession.id ? 'primary' : 'default'}
                onClick={() => setActiveId(s.id)}
              >
                {s.customTitle ?? t('defaultSessionTitle', {index: s.index})}
              </Button>
            ))}
          </Space>
        </Card>

        <Space orientation="vertical" size="middle" style={{width: '100%', minWidth: 0}}>
          <Card size="small" title={t('scopeCardTitle')}>
            <Space wrap>
              <Select
                mode="multiple"
                style={{minWidth: 280}}
                placeholder={t('kbSelectPlaceholder')}
                value={effectiveKbIds}
                onChange={(vals) => {
                  setSelectedKbIds(vals)
                  setFolderId(undefined)
                }}
                options={kbItems.map((kb) => {
                  const badge = kb.kbScope === 'PLATFORM_PUBLIC' || kb.officialPublic ? t('badgeOfficialPublic') : t('badgeTenant')
                  return {value: kb.id, label: `${badge}${kb.name} (${kb.embeddingModel})`}
                })}
              />
              {singleKbId && (
                <Select
                  allowClear
                  style={{minWidth: 165}}
                  placeholder={t('folderPlaceholder')}
                  value={folderId}
                  onChange={setFolderId}
                  options={(foldersQuery.data?.items ?? []).map((f) => ({value: f.id, label: f.name}))}
                />
              )}
              {singleKbId && folderId && (
                <Space size={4}>
                  <Typography.Text type="secondary">{t('includeSubfolders')}</Typography.Text>
                  <Switch size="small" checked={includeSubfolders} onChange={setIncludeSubfolders} />
                </Space>
              )}
              <Select
                allowClear
                style={{minWidth: 150}}
                placeholder={t('categoryPlaceholder')}
                value={categoryId}
                onChange={setCategoryId}
                options={(categoriesQuery.data?.items ?? []).map((c) => ({value: c.id, label: c.name}))}
              />
              <Select
                style={{width: 190}}
                value={searchMode}
                onChange={setSearchMode}
                options={[
                  {value: 'HYBRID', label: t('modeHybrid')},
                  {value: 'VECTOR', label: t('modeVector')},
                  {value: 'KEYWORD', label: t('modeKeyword')},
                ]}
              />
              <Select
                style={{width: 130}}
                value={modalityFilter}
                onChange={setModalityFilter}
                options={[
                  {value: 'ALL', label: t('modalityAll')},
                  {value: 'TEXT', label: t('modalityTextOnly')},
                  {value: 'IMAGE', label: t('modalityImageOnly')},
                  {value: 'TABLE', label: t('modalityTableOnly')},
                ]}
              />
              <Space size={4}>
                <Typography.Text type="secondary">{t('topKLabel')}</Typography.Text>
                <InputNumber min={1} max={20} value={topK} onChange={(v) => setTopK(v ?? 8)} style={{width: 68}} />
              </Space>
            </Space>
          </Card>

          <Card title={t('transcriptTitle')}>
            {activeSession.turns.length === 0 ? (
              <Empty description={t('emptyTranscript')} />
            ) : (
              <Space orientation="vertical" size="middle" style={{width: '100%'}}>
                {activeSession.turns.map((turn) => (
                  <Card
                    key={turn.id}
                    size="small"
                    type="inner"
                    title={(
                      <Space wrap>
                        <span>{t('questionPrefix', {question: turn.question})}</span>
                        {turn.attachedImageName && <Tag color="magenta">{t('attachedImageTag', {name: turn.attachedImageName})}</Tag>}
                      </Space>
                    )}
                    extra={(
                      <Space wrap>
                        <Tag color={turn.response.outcome === 'ANSWERED' ? 'green' : 'orange'}>{turn.response.outcome}</Tag>
                        {turn.response.multimodalUsed && <Tag color="magenta">{t('multimodalUsedTag')}</Tag>}
                        <Tag>{t('authorizedDocsTag', {count: turn.response.authorizedDocCount})}</Tag>
                        <Tag>
                          {t('latencyTag', {
                            embed: turn.response.embeddingMs,
                            search: turn.response.searchMs,
                            gen: turn.response.generateMs,
                          })}
                        </Tag>
                      </Space>
                    )}
                  >
                    <Typography.Paragraph style={{whiteSpace: 'pre-wrap', marginBottom: 8}}>
                      {turn.response.answer}
                    </Typography.Paragraph>
                    {turn.response.citations.length > 0 && (
                      <>
                        <Divider plain style={{margin: '8px 0'}}>{t('citationsDivider', {count: turn.response.citations.length})}</Divider>
                        <List
                          size="small"
                          dataSource={[...turn.response.citations]}
                          renderItem={(hit, idx) => (
                            <List.Item key={hit.chunkId}>
                              <div style={{display: 'flex', gap: 12, width: '100%', alignItems: 'flex-start'}}>
                                {hit.assetId && (
                                  <AuthAssetImage
                                    kbId={hit.kbId}
                                    assetId={hit.assetId}
                                    alt={hit.title || hit.fileName}
                                    width={116}
                                    height={80}
                                  />
                                )}
                                <Space orientation="vertical" size={2} style={{flex: 1, minWidth: 0}}>
                                  <Space wrap>
                                    <Tag color="blue">[{idx + 1}]</Tag>
                                    {hit.kbScope === 'PLATFORM_PUBLIC' || hit.officialPublic ? (
                                      <Tag color="geekblue">{t('tagOfficialPublic')}</Tag>
                                    ) : (
                                      <Tag>{t('tagTenant')}</Tag>
                                    )}
                                    <Typography.Text strong>{hit.title || hit.fileName}</Typography.Text>
                                    {hit.modality && (
                                      <Tag color={hit.modality === 'IMAGE' ? 'magenta' : hit.modality === 'TABLE' ? 'orange' : 'default'}>
                                        {hit.modality === 'IMAGE' ? t('modalityImage') : hit.modality === 'TABLE' ? t('modalityTable') : t('modalityText')}
                                      </Tag>
                                    )}
                                    {hit.pageNo && <Tag color="blue">{`P.${hit.pageNo}`}</Tag>}
                                    <Tag>{`${hit.kbName} / ${hit.folderName}`}</Tag>
                                    {hit.categoryName && <Tag color="purple">{hit.categoryName}</Tag>}
                                    <Tag>{t('combinedScoreTag', {score: hit.score})}</Tag>
                                    {hit.vectorScore !== null && <Tag color="cyan">{t('vectorScoreTag', {score: hit.vectorScore})}</Tag>}
                                  </Space>
                                  <Typography.Text type="secondary" style={{whiteSpace: 'pre-wrap'}}>
                                    {hit.excerpt}
                                  </Typography.Text>
                                </Space>
                              </div>
                            </List.Item>
                          )}
                        />
                      </>
                    )}
                  </Card>
                ))}
              </Space>
            )}

            {askMutation.isError && (
              <Alert
                type="error"
                showIcon
                style={{marginTop: 12}}
                title={askMutation.error instanceof Error ? askMutation.error.message : t('askFailed')}
              />
            )}

            <input
              ref={imageInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              style={{display: 'none'}}
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null
                setQuestionImage(f)
                e.target.value = ''
              }}
            />

            {questionImage && (
              <Alert
                type="info"
                showIcon
                style={{marginTop: 12}}
                title={t('attachedImageAlert', {name: questionImage.name})}
                action={(
                  <Button size="small" type="link" onClick={() => setQuestionImage(null)}>
                    {t('removeBtn')}
                  </Button>
                )}
              />
            )}

            <Space.Compact style={{width: '100%', marginTop: 16}}>
              <Button
                icon={<PictureOutlined />}
                style={{height: 'auto'}}
                disabled={effectiveKbIds.length === 0}
                onClick={() => imageInputRef.current?.click()}
              >
                {t('attachImageBtn')}
              </Button>
              <Input.TextArea
                rows={3}
                value={question}
                placeholder={effectiveKbIds.length === 0 ? t('placeholderNoKb') : t('placeholderInput')}
                disabled={effectiveKbIds.length === 0}
                onChange={(e) => setQuestion(e.target.value)}
                onPaste={(e) => {
                  const files = e.clipboardData?.files
                  if (files && files.length > 0 && files[0]?.type.startsWith('image/')) {
                    setQuestionImage(files[0])
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    handleSubmit()
                  }
                }}
              />
              <Button
                type="primary"
                style={{height: 'auto'}}
                loading={askMutation.isPending}
                disabled={effectiveKbIds.length === 0 || (!question.trim() && !questionImage)}
                onClick={handleSubmit}
              >
                {t('sendBtn')}
              </Button>
            </Space.Compact>
          </Card>
        </Space>
      </div>
    </Space>
  )
}
