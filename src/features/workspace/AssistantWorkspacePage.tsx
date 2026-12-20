import {
  CloseOutlined,
  CopyOutlined,
  DatabaseOutlined,
  DeleteOutlined,
  DownOutlined,
  PictureOutlined,
  PlusOutlined,
  ReloadOutlined,
  SendOutlined,
  SlidersOutlined,
  UpOutlined,
} from '@ant-design/icons'
import {useMutation, useQuery} from '@tanstack/react-query'
import {useEmbeddedWorkbench} from '@stellar-enclosure/stellar-enclosure-web-shared'
import {
  Alert,
  Badge,
  Button,
  Input,
  InputNumber,
  Popover,
  Select,
  Space,
  Switch,
  Tag,
  Tooltip,
  Typography,
  message,
} from 'antd'
import {useEffect, useMemo, useRef, useState} from 'react'
import {
  workspaceApi,
  type ModalityFilter,
  type WorkspaceAnswerResponse,
} from '../../api/workspace'
import {AuthAssetImage} from '../../components/AuthAssetImage'
import {useYaoguangPageI18n} from '../../i18n/tianshuI18n'
import {RagDiagnostics, RagScoreTags} from './RagDiagnostics'
import {RagRerankControl} from './RagRerankControl'
import {WorkspaceRagGate} from './WorkspaceRagGate'
import type {RagRerankMode} from '../../api/workspace'
import './AssistantWorkspacePage.css'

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
    newSessionBtn: '新对话',
    defaultSessionTitle: '新会话 {index}',
    turnCount: '{count} 轮',
    deleteSessionTooltip: '删除会话',
    defaultImageQuestion: '请结合检索知识库解析这张图片内容并给出解答',
    scopeCardTitle: '联合检索范围',
    kbSelectPlaceholder: '选择知识库（支持多库与官方公共库联合）',
    badgeOfficialPublic: '[官方公共] ',
    badgeTenant: '[本租户] ',
    advancedFilterBtn: '检索参数',
    folderPlaceholder: '限定树状分组目录',
    folderLabel: '分组目录',
    includeSubfolders: '含子目录',
    categoryPlaceholder: '限定知识分类',
    categoryLabel: '知识分类',
    modeHybrid: '混合检索 · RRF',
    modeVector: '稠密向量',
    modeKeyword: '全文检索',
    modalityLabel: '内容模态',
    modalityAll: '全部模态',
    modalityTextOnly: '仅文本',
    modalityImageOnly: '仅图片',
    modalityTableOnly: '仅表格',
    topKLabel: '召回条数 (TopK)',
    rerankLabel: '启用精排',
    rewriteLabel: '查询改写',
    outcomeFallback: '已返回原文摘录',
    emptyTitle: '提问或粘贴截图，即刻跨库检索',
    emptyNoKbStatus: '暂无可用知识库，请先在知识库工作区创建',
    samplePrompt1: '汇总当前知识库中的核心架构与设计规范',
    samplePrompt2: '说明多租户数据权限与官方公共库的隔离策略',
    samplePrompt3: '检索并解读知识库中的关键流程图与表格要点',
    thinkingText: '正在检索授权知识并生成回答…',
    attachedImageTag: '附图: {name}',
    multimodalUsedTag: '看图多模态推理',
    authorizedDocsTag: '参考授权文档 {count} 篇',
    outcomePartial: '部分命中',
    outcomeNoHit: '未命中相关知识',
    latencyTotal: '耗时 {total}ms',
    latencyDetail: '向量化 {embed}ms · 检索 {search}ms · 生成 {gen}ms',
    copyAnswerTooltip: '复制回答',
    copiedNotice: '已复制到剪贴板',
    citationsDivider: '引用依据（{count}）',
    expandCitations: '展开全部 {count} 条',
    collapseCitations: '收起引用',
    expandExcerpt: '展开',
    collapseExcerpt: '收起',
    tagOfficialPublic: '官方公共',
    tagTenant: '本租户',
    modalityImage: '图片',
    modalityTable: '表格',
    modalityText: '文本',
    combinedScoreTag: '相关度 {score}',
    vectorScoreTag: '向量 {score}',
    askFailed: '问答请求失败',
    retryBtn: '重试',
    attachedImageAlert: '提问附图：{name}',
    removeBtn: '移除',
    attachImageBtn: '附图',
    composerHint: 'Enter 发送 · Shift+Enter 换行 · Ctrl/Cmd+V 粘贴截图',
    placeholderNoKb: '请先创建或选择知识库',
    placeholderInput: '输入问题…',
    sendBtn: '发送提问',
  },
  'en-US': {
    pageTitle: 'Multimodal Knowledge Assistant',
    sessionsTitle: 'Conversations',
    newSessionBtn: 'New Chat',
    defaultSessionTitle: 'Session {index}',
    turnCount: '{count} turns',
    deleteSessionTooltip: 'Delete conversation',
    defaultImageQuestion: 'Analyze this image against the retrieved knowledge base and provide an answer.',
    scopeCardTitle: 'Retrieval Scope',
    kbSelectPlaceholder: 'Select knowledge bases (tenant + official public)',
    badgeOfficialPublic: '[Official Public] ',
    badgeTenant: '[Tenant] ',
    advancedFilterBtn: 'Filters',
    folderPlaceholder: 'Filter by folder',
    folderLabel: 'Folder',
    includeSubfolders: 'Include subfolders',
    categoryPlaceholder: 'Filter by category',
    categoryLabel: 'Category',
    modeHybrid: 'Hybrid · RRF',
    modeVector: 'Dense Vector',
    modeKeyword: 'Full-Text',
    modalityLabel: 'Modality',
    modalityAll: 'All Modalities',
    modalityTextOnly: 'Text Only',
    modalityImageOnly: 'Image Only',
    modalityTableOnly: 'Table Only',
    topKLabel: 'TopK',
    rerankLabel: 'Rerank',
    rewriteLabel: 'Rewrite query',
    outcomeFallback: 'Source excerpts returned',
    emptyTitle: 'Ask or Paste a Screenshot to Search',
    emptyNoKbStatus: 'No accessible knowledge base yet',
    samplePrompt1: 'Summarize core architecture guidelines in the selected KBs',
    samplePrompt2: 'Explain multi-tenant data isolation and public KB read rules',
    samplePrompt3: 'Find and explain key diagrams and tables in this workspace',
    thinkingText: 'Retrieving authorized knowledge and drafting answer…',
    attachedImageTag: 'Image: {name}',
    multimodalUsedTag: 'Vision Reasoning',
    authorizedDocsTag: '{count} authorized docs',
    outcomePartial: 'Partial Match',
    outcomeNoHit: 'No Direct Hit',
    latencyTotal: '{total}ms',
    latencyDetail: 'Embed {embed}ms · Search {search}ms · Generate {gen}ms',
    copyAnswerTooltip: 'Copy answer',
    copiedNotice: 'Copied to clipboard',
    citationsDivider: 'Citations ({count})',
    expandCitations: 'Show all {count}',
    collapseCitations: 'Collapse',
    expandExcerpt: 'Expand',
    collapseExcerpt: 'Collapse',
    tagOfficialPublic: 'Official Public',
    tagTenant: 'Tenant',
    modalityImage: 'Image',
    modalityTable: 'Table',
    modalityText: 'Text',
    combinedScoreTag: 'Score {score}',
    vectorScoreTag: 'Vector {score}',
    askFailed: 'Q&A request failed',
    retryBtn: 'Retry',
    attachedImageAlert: 'Attached image: {name}',
    removeBtn: 'Remove',
    attachImageBtn: 'Image',
    composerHint: 'Enter to send · Shift+Enter newline · Paste screenshot',
    placeholderNoKb: 'Create or select a knowledge base first',
    placeholderInput: 'Ask a question…',
    sendBtn: 'Send',
  },
} as const

const StellarSparkIcon = ({size = 20}: {readonly size?: number}) => (
  <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <circle cx="24" cy="24" r="18.5" stroke="currentColor" strokeWidth="2" strokeOpacity="0.45" strokeDasharray="18 7" />
    <path
      fill="currentColor"
      d="M24 12.5Q25.5 22.5 35.5 24 25.5 25.5 24 35.5 22.5 25.5 12.5 24 22.5 22.5 24 12.5Z"
    />
  </svg>
)

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = []
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`)/g
  let lastIndex = 0
  let match: RegExpExecArray | null
  let key = 0
  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index))
    }
    const token = match[0]
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(<strong key={`b-${key++}`}>{token.slice(2, -2)}</strong>)
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(<code key={`c-${key++}`}>{token.slice(1, -1)}</code>)
    }
    lastIndex = match.index + token.length
  }
  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex))
  }
  return parts
}

function FormattedAnswer({text}: {readonly text: string}) {
  const blocks = useMemo(() => {
    const lines = text.split(/\r?\n/)
    const out: Array<
      | {kind: 'p'; text: string}
      | {kind: 'ol'; items: string[]}
      | {kind: 'ul'; items: string[]}
    > = []
    let i = 0
    while (i < lines.length) {
      const trimmed = lines[i]!.trim()
      if (!trimmed) {
        i += 1
        continue
      }
      if (/^\d+\.\s+/.test(trimmed)) {
        const items: string[] = []
        while (i < lines.length && /^\d+\.\s+/.test(lines[i]!.trim())) {
          items.push(lines[i]!.trim().replace(/^\d+\.\s+/, ''))
          i += 1
        }
        out.push({kind: 'ol', items})
        continue
      }
      if (/^[-*•]\s+/.test(trimmed)) {
        const items: string[] = []
        while (i < lines.length && /^[-*•]\s+/.test(lines[i]!.trim())) {
          items.push(lines[i]!.trim().replace(/^[-*•]\s+/, ''))
          i += 1
        }
        out.push({kind: 'ul', items})
        continue
      }
      const paraLines: string[] = []
      while (
        i < lines.length
        && lines[i]!.trim() !== ''
        && !/^\d+\.\s+/.test(lines[i]!.trim())
        && !/^[-*•]\s+/.test(lines[i]!.trim())
      ) {
        paraLines.push(lines[i]!.trim())
        i += 1
      }
      out.push({kind: 'p', text: paraLines.join('\n')})
    }
    return out
  }, [text])

  return (
    <div className="yg-answer-body">
      {blocks.map((block, idx) => {
        if (block.kind === 'ol') {
          return (
            <ol key={idx}>
              {block.items.map((item, j) => <li key={j}>{renderInlineMarkdown(item)}</li>)}
            </ol>
          )
        }
        if (block.kind === 'ul') {
          return (
            <ul key={idx}>
              {block.items.map((item, j) => <li key={j}>{renderInlineMarkdown(item)}</li>)}
            </ul>
          )
        }
        return <p key={idx}>{renderInlineMarkdown(block.text)}</p>
      })}
    </div>
  )
}

export const AssistantWorkspacePage = () => <WorkspaceRagGate kind="assistant"><AssistantWorkspacePageContent /></WorkspaceRagGate>

const AssistantWorkspacePageContent = () => {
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
  const [rerankEnabled, setRerankEnabled] = useState(false)
  const [rerankMode, setRerankMode] = useState<RagRerankMode>('AUTO')
  const [queryRewriteEnabled, setQueryRewriteEnabled] = useState(false)
  const [question, setQuestion] = useState('')
  const [questionImage, setQuestionImage] = useState<File | null>(null)
  const [pendingTurn, setPendingTurn] = useState<{question: string; imageName?: string} | null>(null)
  const [lastPayload, setLastPayload] = useState<{q: string; img: File | null} | null>(null)
  const [expandedTurnIds, setExpandedTurnIds] = useState<Record<string, boolean>>({})
  const [expandedChunkIds, setExpandedChunkIds] = useState<Record<string, boolean>>({})
  const imageInputRef = useRef<HTMLInputElement | null>(null)
  const scrollRef = useRef<HTMLDivElement | null>(null)

  const previewUrl = useMemo(() => {
    if (!questionImage || typeof URL.createObjectURL !== 'function') return null
    try {
      return URL.createObjectURL(questionImage)
    } catch {
      return null
    }
  }, [questionImage])

  useEffect(() => {
    return () => {
      if (previewUrl && typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(previewUrl)
      }
    }
  }, [previewUrl])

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

  const lastTurnRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (pendingTurn && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    } else if (activeSession.turns.length > 0 && lastTurnRef.current) {
      lastTurnRef.current.scrollIntoView?.({block: 'start', behavior: 'smooth'})
    }
  }, [activeSession.turns.length, pendingTurn])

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
        rerankEnabled,
        rerankMode: rerankEnabled ? rerankMode : undefined,
        queryRewriteEnabled,
      })
    },
    onMutate: (payload) => {
      setLastPayload(payload)
      setPendingTurn({question: payload.q, imageName: payload.img?.name})
    },
    onSuccess: (resp, payload) => {
      setPendingTurn(null)
      setQuestion('')
      setQuestionImage(null)
      setSessions((prev) => prev.map((s) => s.id === activeSession.id
        ? {
            ...s,
            customTitle: s.turns.length === 0 ? payload.q.slice(0, 18) : s.customTitle,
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
    onError: () => {
      setPendingTurn(null)
    },
  })

  const handleSubmit = (overrideQuestion?: string) => {
    const raw = overrideQuestion ?? question
    const trimmed = raw.trim() || (questionImage ? t('defaultImageQuestion') : '')
    if (!trimmed || effectiveKbIds.length === 0 || askMutation.isPending) return
    askMutation.mutate({q: trimmed, img: questionImage})
  }

  const handleCreateSession = () => {
    const nextIndex = (sessions[sessions.length - 1]?.index ?? 0) + 1
    const nextId = `s-${Date.now()}-${nextIndex}`
    setSessions((prev) => [...prev, {id: nextId, index: nextIndex, turns: []}])
    setActiveId(nextId)
    askMutation.reset()
  }

  const handleDeleteSession = (id: string) => {
    if (sessions.length <= 1) {
      setSessions([{id: 's-1', index: 1, turns: []}])
      setActiveId('s-1')
      return
    }
    const remaining = sessions.filter((s) => s.id !== id)
    setSessions(remaining)
    if (activeId === id) {
      setActiveId(remaining[remaining.length - 1]!.id)
    }
  }

  const handleCopyAnswer = async (text: string) => {
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text)
        void message.success(t('copiedNotice'))
      } catch {
        // Ignore clipboard errors in restricted frames
      }
    }
  }

  const activeFilterCount =
    (singleKbId && folderId ? 1 : 0)
    + (categoryId ? 1 : 0)
    + (modalityFilter !== 'ALL' ? 1 : 0)
    + (topK !== 8 ? 1 : 0)

  const advancedFilterContent = (
    <div className="yg-filter-popover">
      {singleKbId && (
        <div className="yg-filter-field">
          <span className="yg-filter-label">{t('folderLabel')}</span>
          <Select
            allowClear
            style={{width: '100%'}}
            placeholder={t('folderPlaceholder')}
            value={folderId}
            onChange={setFolderId}
            options={(foldersQuery.data?.items ?? []).map((f) => ({value: f.id, label: f.name}))}
          />
          {folderId && (
            <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 4}}>
              <Typography.Text type="secondary" style={{fontSize: 12}}>{t('includeSubfolders')}</Typography.Text>
              <Switch size="small" checked={includeSubfolders} onChange={setIncludeSubfolders} />
            </div>
          )}
        </div>
      )}
      <div className="yg-filter-field">
        <span className="yg-filter-label">{t('categoryLabel')}</span>
        <Select
          allowClear
          style={{width: '100%'}}
          placeholder={t('categoryPlaceholder')}
          value={categoryId}
          onChange={setCategoryId}
          options={(categoriesQuery.data?.items ?? []).map((c) => ({value: c.id, label: c.name}))}
        />
      </div>
      <div className="yg-filter-field">
        <span className="yg-filter-label">{t('modalityLabel')}</span>
        <Select
          style={{width: '100%'}}
          value={modalityFilter}
          onChange={setModalityFilter}
          options={[
            {value: 'ALL', label: t('modalityAll')},
            {value: 'TEXT', label: t('modalityTextOnly')},
            {value: 'IMAGE', label: t('modalityImageOnly')},
            {value: 'TABLE', label: t('modalityTableOnly')},
          ]}
        />
      </div>
      <Space wrap>
        <RagRerankControl enabled={rerankEnabled} mode={rerankMode} disabled={Boolean(questionImage)}
          onEnabledChange={setRerankEnabled} onModeChange={setRerankMode} />
        <Switch aria-label={t('rewriteLabel')} checked={queryRewriteEnabled} disabled={Boolean(questionImage)} onChange={setQueryRewriteEnabled} />
        <Typography.Text>{t('rewriteLabel')}</Typography.Text>
      </Space>
      <div className="yg-filter-field">
        <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
          <span className="yg-filter-label">{t('topKLabel')}</span>
          <InputNumber min={1} max={20} size="small" value={topK} onChange={(v) => setTopK(v ?? 8)} style={{width: 76}} />
        </div>
      </div>
    </div>
  )

  return (
    <div style={{flex: '1 1 0%', display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0, gap: 10}}>
      {!embedded && (
        <Typography.Title level={4} style={{marginTop: 0, marginBottom: 0}}>
          {t('pageTitle')}
        </Typography.Title>
      )}

      <div className="yg-assistant-shell">
        {/* 左侧极轻会话轨 */}
        <aside className="yg-assistant-rail" aria-label={t('sessionsTitle')}>
          <div className="yg-assistant-rail-head">
            <span className="yg-assistant-rail-title">{t('sessionsTitle')}</span>
            <Button
              size="small"
              type="primary"
              ghost
              icon={<PlusOutlined />}
              onClick={handleCreateSession}
            >
              {t('newSessionBtn')}
            </Button>
          </div>
          <div className="yg-assistant-rail-list">
            {sessions.map((s) => {
              const isActive = s.id === activeSession.id
              return (
                <div key={s.id} className={`yg-session-item ${isActive ? 'is-active' : ''}`}>
                  <Button
                    type="text"
                    className="yg-session-select-btn"
                    onClick={() => {
                      setActiveId(s.id)
                      askMutation.reset()
                    }}
                  >
                    <span className="yg-session-label">
                      {s.customTitle ?? t('defaultSessionTitle', {index: s.index})}
                    </span>
                  </Button>
                  {s.turns.length > 0 && (
                    <span className="yg-session-meta">{t('turnCount', {count: s.turns.length})}</span>
                  )}
                  {sessions.length > 1 && (
                    <Tooltip title={t('deleteSessionTooltip')}>
                      <Button
                        size="small"
                        type="text"
                        icon={<DeleteOutlined style={{fontSize: 12, color: '#94A3B8'}} />}
                        onClick={() => handleDeleteSession(s.id)}
                        style={{padding: '0 4px', height: 22}}
                      />
                    </Tooltip>
                  )}
                </div>
              )
            })}
          </div>
        </aside>

        {/* 右侧主对话舞台 */}
        <section className="yg-assistant-stage">
          {/* 顶部单行配置条 */}
          <header className="yg-assistant-topbar">
            <div className="yg-assistant-topbar-left">
              <span className="yg-scope-label">
                <DatabaseOutlined style={{color: '#315ACB'}} />
                <span>{t('scopeCardTitle')}</span>
              </span>
              <Select
                mode="multiple"
                maxTagCount="responsive"
                style={{flex: '1 1 240px', maxWidth: 460}}
                placeholder={t('kbSelectPlaceholder')}
                value={effectiveKbIds}
                loading={kbsQuery.isLoading}
                onChange={(vals) => {
                  setSelectedKbIds(vals)
                  setFolderId(undefined)
                }}
                options={kbItems.map((kb) => {
                  const badge = kb.kbScope === 'PLATFORM_PUBLIC' || kb.officialPublic
                    ? t('badgeOfficialPublic')
                    : t('badgeTenant')
                  return {value: kb.id, label: `${badge}${kb.name}`}
                })}
              />
            </div>

            <div className="yg-assistant-topbar-right">
              <Select
                style={{width: 152}}
                value={searchMode}
                onChange={setSearchMode}
                options={[
                  {value: 'HYBRID', label: t('modeHybrid')},
                  {value: 'VECTOR', label: t('modeVector')},
                  {value: 'KEYWORD', label: t('modeKeyword')},
                ]}
              />
              <Popover
                trigger="click"
                placement="bottomRight"
                content={advancedFilterContent}
              >
                <Badge count={activeFilterCount} size="small" offset={[-2, 2]}>
                  <Button icon={<SlidersOutlined />}>
                    {t('advancedFilterBtn')}
                  </Button>
                </Badge>
              </Popover>
            </div>
          </header>

          {/* 中央阅读流 */}
          <div className="yg-assistant-scroll" ref={scrollRef}>
            <div className="yg-assistant-column">
              {activeSession.turns.length === 0 && !pendingTurn ? (
                <div className="yg-assistant-empty">
                  <div className="yg-empty-emblem">
                    <StellarSparkIcon size={26} />
                  </div>
                  <h2 className="yg-empty-title">{t('emptyTitle')}</h2>
                  {effectiveKbIds.length === 0 && (
                    <div className="yg-empty-scope-pill">
                      <span className="yg-empty-dot" style={{background: '#D97706'}} />
                      <span>{t('emptyNoKbStatus')}</span>
                    </div>
                  )}

                  {effectiveKbIds.length > 0 && (
                    <div className="yg-prompt-chips">
                      {[t('samplePrompt1'), t('samplePrompt2'), t('samplePrompt3')].map((prompt) => (
                        <Button
                          key={prompt}
                          className="yg-prompt-chip"
                          onClick={() => handleSubmit(prompt)}
                        >
                          {prompt}
                        </Button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="yg-turn-list">
                  {activeSession.turns.map((turn, turnIdx) => {
                    const isExpanded = Boolean(expandedTurnIds[turn.id])
                    const citations = turn.response.citations
                    const visibleCitations = isExpanded ? citations : citations.slice(0, 3)

                    return (
                      <div
                        key={turn.id}
                        ref={turnIdx === activeSession.turns.length - 1 ? lastTurnRef : undefined}
                        className="yg-turn"
                      >
                        {/* 用户提问气泡 */}
                        <div className="yg-user-row">
                          <div className="yg-user-bubble">
                            {turn.attachedImageName && (
                              <div className="yg-user-attachment">
                                <Tag color="magenta" icon={<PictureOutlined />} style={{margin: 0}}>
                                  {t('attachedImageTag', {name: turn.attachedImageName})}
                                </Tag>
                              </div>
                            )}
                            <div>{turn.question}</div>
                          </div>
                        </div>

                        {/* 助手回答块 */}
                        <div className="yg-assistant-row">
                          <div className="yg-assistant-avatar">
                            <StellarSparkIcon size={18} />
                          </div>
                          <div className="yg-assistant-card">
                            <RagDiagnostics report={turn.response.retrievalReport} query={turn.response.query} />
                            <FormattedAnswer text={turn.response.answer} />

                            <div className="yg-answer-meta">
                              <div className="yg-meta-left">
                                {turn.response.outcome !== 'ANSWERED' && (
                                  <span className="yg-chip yg-chip--warn">
                                    {turn.response.outcome === 'NO_EVIDENCE' ? t('outcomeNoHit') : turn.response.outcome === 'EXTRACTIVE_FALLBACK' ? t('outcomeFallback') : t('outcomePartial')}
                                  </span>
                                )}
                                {turn.response.multimodalUsed && (
                                  <span className="yg-chip yg-chip--vision">{t('multimodalUsedTag')}</span>
                                )}
                                <span>{t('authorizedDocsTag', {count: turn.response.authorizedDocCount})}</span>
                              </div>
                              <div className="yg-meta-right">
                                <Tooltip
                                  title={t('latencyDetail', {
                                    embed: turn.response.embeddingMs,
                                    search: turn.response.searchMs,
                                    gen: turn.response.generateMs,
                                  })}
                                >
                                  <span style={{cursor: 'default'}}>
                                    {t('latencyTotal', {
                                      total: turn.response.embeddingMs + turn.response.searchMs + turn.response.generateMs,
                                    })}
                                  </span>
                                </Tooltip>
                                <Tooltip title={t('copyAnswerTooltip')}>
                                  <Button
                                    size="small"
                                    type="text"
                                    icon={<CopyOutlined style={{fontSize: 12, color: '#4B5B73'}} />}
                                    onClick={() => void handleCopyAnswer(turn.response.answer)}
                                    style={{padding: '0 4px', height: 22}}
                                  />
                                </Tooltip>
                              </div>
                            </div>

                            {citations.length > 0 && (
                              <div className="yg-citations-block">
                                <div className="yg-citations-head">
                                  <span>{t('citationsDivider', {count: citations.length})}</span>
                                  {citations.length > 3 && (
                                    <Button
                                      size="small"
                                      type="link"
                                      icon={isExpanded ? <UpOutlined /> : <DownOutlined />}
                                      onClick={() => setExpandedTurnIds((prev) => ({...prev, [turn.id]: !prev[turn.id]}))}
                                      style={{padding: 0, height: 'auto', fontSize: 12}}
                                    >
                                      {isExpanded ? t('collapseCitations') : t('expandCitations', {count: citations.length})}
                                    </Button>
                                  )}
                                </div>
                                <div className="yg-citations-grid">
                                  {visibleCitations.map((hit, idx) => {
                                    const chunkExpanded = Boolean(expandedChunkIds[hit.chunkId])
                                    const isLongExcerpt = hit.excerpt.length > 90
                                    return (
                                      <div key={hit.chunkId} className="yg-citation-card">
                                        {hit.assetId && (
                                          <AuthAssetImage
                                            kbId={hit.kbId}
                                            assetId={hit.assetId}
                                            alt={hit.title || hit.fileName}
                                            width={108}
                                            height={74}
                                          />
                                        )}
                                        <div className="yg-citation-main">
                                          <div className="yg-citation-row-title">
                                            <div className="yg-citation-title-group">
                                              <span className="yg-citation-index">{hit.citationIndex ?? idx + 1}</span>
                                              <Typography.Text strong style={{fontSize: 13}}>
                                                {hit.title || hit.fileName}
                                              </Typography.Text>
                                              {hit.kbScope === 'PLATFORM_PUBLIC' || hit.officialPublic ? (
                                                <span className="yg-chip yg-chip--brand">{t('tagOfficialPublic')}</span>
                                              ) : (
                                                <span className="yg-chip yg-chip--neutral">{t('tagTenant')}</span>
                                              )}
                                              {hit.modality && (
                                                <span className="yg-chip yg-chip--neutral">
                                                  {hit.modality === 'IMAGE' ? t('modalityImage') : hit.modality === 'TABLE' ? t('modalityTable') : t('modalityText')}
                                                </span>
                                              )}
                                              {hit.pageNo && <span className="yg-chip yg-chip--neutral">{`P.${hit.pageNo}`}</span>}
                                            </div>
                                            {isLongExcerpt && (
                                              <Button
                                                size="small"
                                                type="link"
                                                onClick={() => setExpandedChunkIds((prev) => ({...prev, [hit.chunkId]: !prev[hit.chunkId]}))}
                                                style={{padding: 0, height: 'auto', fontSize: 12, flexShrink: 0}}
                                              >
                                                {chunkExpanded ? t('collapseExcerpt') : t('expandExcerpt')}
                                              </Button>
                                            )}
                                          </div>
                                          <RagScoreTags hit={hit} />
                                          <div className="yg-citation-meta-line">
                                            <span>{`${hit.kbName} / ${hit.folderName}`}</span>
                                          </div>
                                          <div className={`yg-citation-excerpt ${chunkExpanded ? 'is-full' : ''}`}>
                                            {hit.excerpt}
                                          </div>
                                        </div>
                                      </div>
                                    )
                                  })}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    )
                  })}

                  {/* 乐观思考态 */}
                  {pendingTurn && (
                    <div className="yg-turn">
                      <div className="yg-user-row">
                        <div className="yg-user-bubble">
                          {pendingTurn.imageName && (
                            <div className="yg-user-attachment">
                              <Tag color="magenta" icon={<PictureOutlined />} style={{margin: 0}}>
                                {t('attachedImageTag', {name: pendingTurn.imageName})}
                              </Tag>
                            </div>
                          )}
                          <div>{pendingTurn.question}</div>
                        </div>
                      </div>
                      <div className="yg-assistant-row" role="status" aria-live="polite">
                        <div className="yg-assistant-avatar">
                          <StellarSparkIcon size={18} />
                        </div>
                        <div className="yg-thinking-card">
                          <span className="yg-thinking-dots" aria-hidden="true">
                            <span />
                            <span />
                            <span />
                          </span>
                          <span>{t('thinkingText')}</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {askMutation.isError && (
                <Alert
                  type="error"
                  showIcon
                  style={{marginTop: 12, borderRadius: 10}}
                  title={askMutation.error instanceof Error ? askMutation.error.message : t('askFailed')}
                  action={lastPayload ? (
                    <Button
                      size="small"
                      icon={<ReloadOutlined />}
                      onClick={() => askMutation.mutate(lastPayload)}
                    >
                      {t('retryBtn')}
                    </Button>
                  ) : undefined}
                />
              )}
            </div>
          </div>

          {/* 底部悬浮提问输入坞 */}
          <div className="yg-composer-dock">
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
            <div className="yg-composer-box">
              {questionImage && (
                <div className="yg-composer-preview">
                  <div className="yg-composer-preview-left">
                    {previewUrl ? (
                      <img src={previewUrl} alt={questionImage.name} className="yg-composer-thumb" />
                    ) : (
                      <PictureOutlined style={{fontSize: 20, color: '#315ACB'}} />
                    )}
                    <div style={{minWidth: 0}}>
                      <Typography.Text strong style={{fontSize: 13, display: 'block'}} ellipsis>
                        {t('attachedImageAlert', {name: questionImage.name})}
                      </Typography.Text>
                      <Typography.Text type="secondary" style={{fontSize: 11.5}}>
                        {`${Math.max(1, Math.round(questionImage.size / 1024))} KB`}
                      </Typography.Text>
                    </div>
                  </div>
                  <Button
                    size="small"
                    type="text"
                    icon={<CloseOutlined />}
                    onClick={() => setQuestionImage(null)}
                  >
                    {t('removeBtn')}
                  </Button>
                </div>
              )}

              <Input.TextArea
                variant="borderless"
                autoSize={{minRows: 1, maxRows: 5}}
                value={question}
                placeholder={effectiveKbIds.length === 0 ? t('placeholderNoKb') : t('placeholderInput')}
                disabled={effectiveKbIds.length === 0}
                style={{padding: '4px 2px', fontSize: 14, lineHeight: 1.55, resize: 'none'}}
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

              <div className="yg-composer-footer">
                <div className="yg-composer-tools">
                  <Button
                    size="small"
                    icon={<PictureOutlined />}
                    disabled={effectiveKbIds.length === 0}
                    onClick={() => imageInputRef.current?.click()}
                  >
                    {t('attachImageBtn')}
                  </Button>
                  <span className="yg-composer-hint">{t('composerHint')}</span>
                </div>
                <Space size={8}>
                  <Button
                    type="primary"
                    icon={<SendOutlined />}
                    loading={askMutation.isPending}
                    disabled={effectiveKbIds.length === 0 || (!question.trim() && !questionImage)}
                    onClick={() => handleSubmit()}
                  >
                    {t('sendBtn')}
                  </Button>
                </Space>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
