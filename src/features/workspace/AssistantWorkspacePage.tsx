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

interface Turn {
  readonly id: string
  readonly question: string
  readonly attachedImageName?: string
  readonly response: WorkspaceAnswerResponse
}

interface Session {
  readonly id: string
  readonly title: string
  readonly turns: readonly Turn[]
}

export const AssistantWorkspacePage = () => {
  const {embedded} = useEmbeddedWorkbench()
  const [sessions, setSessions] = useState<Session[]>([{id: 's-1', title: '新会话 1', turns: []}])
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
      const history = activeSession.turns.map((t) => ({question: t.question, answer: t.response.answer}))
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
            title: s.turns.length === 0 ? payload.q.slice(0, 16) : s.title,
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
    const trimmed = question.trim() || (questionImage ? '请结合检索知识库解析这张图片内容并给出解答' : '')
    if (!trimmed || effectiveKbIds.length === 0 || askMutation.isPending) return
    askMutation.mutate({q: trimmed, img: questionImage})
  }

  return (
    <Space orientation="vertical" size="middle" style={{width: '100%'}}>
      {!embedded && <Typography.Title level={4} style={{margin: 0}}>多模态知识问答助手</Typography.Title>}

      <div style={{display: 'grid', gap: 16, gridTemplateColumns: '240px minmax(0, 1fr)'}}>
        <Card
          size="small"
          title="对话会话"
          extra={(
            <Button
              size="small"
              onClick={() => {
                const nextId = `s-${sessions.length + 1}`
                setSessions((prev) => [...prev, {id: nextId, title: `新会话 ${prev.length + 1}`, turns: []}])
                setActiveId(nextId)
              }}
            >
              新建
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
                {s.title}
              </Button>
            ))}
          </Space>
        </Card>

        <Space orientation="vertical" size="middle" style={{width: '100%', minWidth: 0}}>
          <Card size="small" title="联合检索范围（本租户自有库 + 官方公共向量库）">
            <Space wrap>
              <Select
                mode="multiple"
                style={{minWidth: 280}}
                placeholder="选择知识库（支持多库跨租户公共库联合）"
                value={effectiveKbIds}
                onChange={(vals) => {
                  setSelectedKbIds(vals)
                  setFolderId(undefined)
                }}
                options={kbItems.map((kb) => {
                  const badge = kb.kbScope === 'PLATFORM_PUBLIC' || kb.officialPublic ? '[官方公共] ' : '[本租户] '
                  return {value: kb.id, label: `${badge}${kb.name} (${kb.embeddingModel})`}
                })}
              />
              {singleKbId && (
                <Select
                  allowClear
                  style={{minWidth: 165}}
                  placeholder="限定树状分组目录"
                  value={folderId}
                  onChange={setFolderId}
                  options={(foldersQuery.data?.items ?? []).map((f) => ({value: f.id, label: f.name}))}
                />
              )}
              {singleKbId && folderId && (
                <Space size={4}>
                  <Typography.Text type="secondary">含子目录</Typography.Text>
                  <Switch size="small" checked={includeSubfolders} onChange={setIncludeSubfolders} />
                </Space>
              )}
              <Select
                allowClear
                style={{minWidth: 150}}
                placeholder="限定知识分类"
                value={categoryId}
                onChange={setCategoryId}
                options={(categoriesQuery.data?.items ?? []).map((c) => ({value: c.id, label: c.name}))}
              />
              <Select
                style={{width: 170}}
                value={searchMode}
                onChange={setSearchMode}
                options={[
                  {value: 'HYBRID', label: '混合检索 (HNSW+GIN RRF)'},
                  {value: 'VECTOR', label: '稠密向量 (bge-m3)'},
                  {value: 'KEYWORD', label: '全文分词检索'},
                ]}
              />
              <Select
                style={{width: 120}}
                value={modalityFilter}
                onChange={setModalityFilter}
                options={[
                  {value: 'ALL', label: '全部模态'},
                  {value: 'TEXT', label: '仅文本'},
                  {value: 'IMAGE', label: '仅图片'},
                  {value: 'TABLE', label: '仅表格'},
                ]}
              />
              <Space size={4}>
                <Typography.Text type="secondary">TopK</Typography.Text>
                <InputNumber min={1} max={20} value={topK} onChange={(v) => setTopK(v ?? 8)} style={{width: 68}} />
              </Space>
            </Space>
          </Card>

          <Card title="问答记录">
            {activeSession.turns.length === 0 ? (
              <Empty description="在下方输入问题（可粘贴或附带报错截图/架构图）开始多模态知识问答" />
            ) : (
              <Space orientation="vertical" size="middle" style={{width: '100%'}}>
                {activeSession.turns.map((turn) => (
                  <Card
                    key={turn.id}
                    size="small"
                    type="inner"
                    title={(
                      <Space wrap>
                        <span>{`问：${turn.question}`}</span>
                        {turn.attachedImageName && <Tag color="magenta">{`附图: ${turn.attachedImageName}`}</Tag>}
                      </Space>
                    )}
                    extra={(
                      <Space wrap>
                        <Tag color={turn.response.outcome === 'ANSWERED' ? 'green' : 'orange'}>{turn.response.outcome}</Tag>
                        {turn.response.multimodalUsed && <Tag color="magenta">看图多模态推理</Tag>}
                        <Tag>{`授权文档 ${turn.response.authorizedDocCount}`}</Tag>
                        <Tag>{`Embed ${turn.response.embeddingMs}ms · 检索 ${turn.response.searchMs}ms · 生成 ${turn.response.generateMs}ms`}</Tag>
                      </Space>
                    )}
                  >
                    <Typography.Paragraph style={{whiteSpace: 'pre-wrap', marginBottom: 8}}>
                      {turn.response.answer}
                    </Typography.Paragraph>
                    {turn.response.citations.length > 0 && (
                      <>
                        <Divider plain style={{margin: '8px 0'}}>引用依据（{turn.response.citations.length}）</Divider>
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
                                      <Tag color="geekblue">官方公共</Tag>
                                    ) : (
                                      <Tag>本租户</Tag>
                                    )}
                                    <Typography.Text strong>{hit.title || hit.fileName}</Typography.Text>
                                    {hit.modality && (
                                      <Tag color={hit.modality === 'IMAGE' ? 'magenta' : hit.modality === 'TABLE' ? 'orange' : 'default'}>
                                        {hit.modality === 'IMAGE' ? '图片' : hit.modality === 'TABLE' ? '表格' : '文本'}
                                      </Tag>
                                    )}
                                    {hit.pageNo && <Tag color="blue">{`P.${hit.pageNo}`}</Tag>}
                                    <Tag>{`${hit.kbName} / ${hit.folderName}`}</Tag>
                                    {hit.categoryName && <Tag color="purple">{hit.categoryName}</Tag>}
                                    <Tag>{`综合分 ${hit.score}`}</Tag>
                                    {hit.vectorScore !== null && <Tag color="cyan">{`向量分 ${hit.vectorScore}`}</Tag>}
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
                title={askMutation.error instanceof Error ? askMutation.error.message : '问答请求失败'}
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
                title={`提问附图：${questionImage.name}`}
                action={(
                  <Button size="small" type="link" onClick={() => setQuestionImage(null)}>
                    移除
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
                附图
              </Button>
              <Input.TextArea
                rows={3}
                value={question}
                placeholder={effectiveKbIds.length === 0 ? '请先创建或选择知识库' : '输入问题（支持 Ctrl/Cmd+V 粘贴截图），按 Enter 发送（Shift+Enter 换行）...'}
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
                发送提问
              </Button>
            </Space.Compact>
          </Card>
        </Space>
      </div>
    </Space>
  )
}
