import {useMutation, useQuery} from '@tanstack/react-query'
import {useEmbeddedWorkbench} from '@stellar-enclosure/stellar-enclosure-web-shared'
import {Alert, Button, Card, Divider, Empty, Input, InputNumber, List, Select, Space, Switch, Tag, Typography} from 'antd'
import {useState} from 'react'
import {workspaceApi, type WorkspaceAnswerResponse} from '../../api/workspace'

interface Turn {
  readonly id: string
  readonly question: string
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
  const [topK, setTopK] = useState(8)
  const [question, setQuestion] = useState('')

  const kbsQuery = useQuery({
    queryKey: ['workspace', 'kbs'],
    queryFn: ({signal}) => workspaceApi.listKnowledgeBases(undefined, signal),
  })
  const categoriesQuery = useQuery({
    queryKey: ['workspace', 'categories'],
    queryFn: ({signal}) => workspaceApi.listCategories(signal),
  })
  const scopeQuery = useQuery({
    queryKey: ['workspace', 'my-data-scope'],
    queryFn: ({signal}) => workspaceApi.myDataScope(signal),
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
    mutationFn: (q: string) => workspaceApi.answer({
      kbIds: effectiveKbIds,
      folderId: singleKbId ? folderId : undefined,
      includeSubfolders,
      categoryId,
      question: q,
      searchMode,
      topK,
      history: activeSession.turns.map((t) => ({question: t.question, answer: t.response.answer})),
    }),
    onSuccess: (resp, q) => {
      setQuestion('')
      setSessions((prev) => prev.map((s) => s.id === activeSession.id
        ? {
            ...s,
            title: s.turns.length === 0 ? q.slice(0, 16) : s.title,
            turns: [...s.turns, {id: `${s.id}-${s.turns.length + 1}`, question: q, response: resp}],
          }
        : s))
    },
  })

  const handleSubmit = () => {
    const trimmed = question.trim()
    if (!trimmed || effectiveKbIds.length === 0 || askMutation.isPending) return
    askMutation.mutate(trimmed)
  }

  return (
    <Space direction="vertical" size="middle" style={{width: '100%'}}>
      {!embedded && <Typography.Title level={4} style={{margin: 0}}>知识问答助手（企业级固定流程 RAG）</Typography.Title>}
      {scopeQuery.data && (
        <Alert
          type="info"
          showIcon
          title={`当前数据权限身份：${scopeQuery.data.realName} (${scopeQuery.data.username}) ${scopeQuery.data.superAdmin ? '· 平台超管 (ALL)' : `· 角色 ${scopeQuery.data.roleCodes.join(', ') || 'BASE'}`}`}
          description="所有 RAG 向量召回与回答严格限制在您有权限查看的知识库、树状目录和文档内，机密目录与越权内容不会进入模型上下文。"
        />
      )}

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
          <Space direction="vertical" size="small" style={{width: '100%'}}>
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

        <Space direction="vertical" size="middle" style={{width: '100%', minWidth: 0}}>
          <Card size="small" title="检索范围与参数（后端固定 HYBRID RRF + bge-m3 管线）">
            <Space wrap>
              <Select
                mode="multiple"
                style={{minWidth: 240}}
                placeholder="选择知识库（支持多库联合）"
                value={effectiveKbIds}
                onChange={(vals) => {
                  setSelectedKbIds(vals)
                  setFolderId(undefined)
                }}
                options={kbItems.map((kb) => ({value: kb.id, label: `${kb.name} (${kb.embeddingModel})`}))}
              />
              {singleKbId && (
                <Select
                  allowClear
                  style={{minWidth: 180}}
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
                style={{minWidth: 160}}
                placeholder="限定知识分类"
                value={categoryId}
                onChange={setCategoryId}
                options={(categoriesQuery.data?.items ?? []).map((c) => ({value: c.id, label: c.name}))}
              />
              <Select
                style={{width: 150}}
                value={searchMode}
                onChange={setSearchMode}
                options={[
                  {value: 'HYBRID', label: '混合检索 (RRF)'},
                  {value: 'VECTOR', label: '纯向量 (bge-m3)'},
                  {value: 'KEYWORD', label: '关键词匹配'},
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
              <Empty description="在下方输入问题开始基于授权知识库的精准问答" />
            ) : (
              <Space direction="vertical" size="middle" style={{width: '100%'}}>
                {activeSession.turns.map((turn) => (
                  <Card key={turn.id} size="small" type="inner" title={`问：${turn.question}`} extra={(
                    <Space wrap>
                      <Tag color={turn.response.outcome === 'ANSWERED' ? 'green' : 'orange'}>{turn.response.outcome}</Tag>
                      <Tag>{`授权文档 ${turn.response.authorizedDocCount}`}</Tag>
                      <Tag>{`Embed ${turn.response.embeddingMs}ms · 检索 ${turn.response.searchMs}ms · 生成 ${turn.response.generateMs}ms`}</Tag>
                    </Space>
                  )}>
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
                              <Space direction="vertical" size={2} style={{width: '100%'}}>
                                <Space wrap>
                                  <Tag color="blue">[{idx + 1}]</Tag>
                                  <Typography.Text strong>{hit.title || hit.fileName}</Typography.Text>
                                  <Tag>{`${hit.kbName} / ${hit.folderName}`}</Tag>
                                  {hit.categoryName && <Tag color="purple">{hit.categoryName}</Tag>}
                                  <Tag>{`综合分 ${hit.score}`}</Tag>
                                  {hit.vectorScore !== null && <Tag color="cyan">{`向量分 ${hit.vectorScore}`}</Tag>}
                                </Space>
                                <Typography.Text type="secondary" style={{whiteSpace: 'pre-wrap'}}>
                                  {hit.excerpt}
                                </Typography.Text>
                              </Space>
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

            <Space.Compact style={{width: '100%', marginTop: 16}}>
              <Input.TextArea
                rows={3}
                value={question}
                placeholder={effectiveKbIds.length === 0 ? '请先创建或选择知识库' : '输入您的问题，按 Enter 发送（Shift+Enter 换行）...'}
                disabled={effectiveKbIds.length === 0}
                onChange={(e) => setQuestion(e.target.value)}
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
                disabled={effectiveKbIds.length === 0 || !question.trim()}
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
