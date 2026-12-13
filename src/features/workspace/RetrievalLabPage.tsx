import {useMutation, useQuery} from '@tanstack/react-query'
import {useEmbeddedWorkbench} from '@stellar-enclosure/stellar-enclosure-web-shared'
import {Alert, Button, Card, Descriptions, Empty, Input, InputNumber, List, Select, Space, Switch, Tag, Typography} from 'antd'
import {useState} from 'react'
import {workspaceApi, type RetrievalResponse} from '../../api/workspace'

export const RetrievalLabPage = () => {
  const {embedded} = useEmbeddedWorkbench()
  const [selectedKbIds, setSelectedKbIds] = useState<string[]>([])
  const [folderId, setFolderId] = useState<string | undefined>()
  const [includeSubfolders, setIncludeSubfolders] = useState(true)
  const [categoryId, setCategoryId] = useState<string | undefined>()
  const [searchMode, setSearchMode] = useState<'HYBRID' | 'VECTOR' | 'KEYWORD'>('HYBRID')
  const [topK, setTopK] = useState(8)
  const [minScore, setMinScore] = useState(0)
  const [query, setQuery] = useState('')
  const [result, setResult] = useState<RetrievalResponse | null>(null)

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

  const runRetrieve = useMutation({
    mutationFn: () => workspaceApi.retrieve({
      kbIds: effectiveKbIds,
      folderId: singleKbId ? folderId : undefined,
      includeSubfolders,
      categoryId,
      query: query.trim(),
      searchMode,
      topK,
      minScore,
    }),
    onSuccess: (data) => setResult(data),
  })

  const scope = scopeQuery.data
  const kbMenuScope = scope?.menuScopes['yaoguang.page.knowledge']

  return (
    <Space direction="vertical" size="middle" style={{width: '100%'}}>
      {!embedded && <Typography.Title level={4} style={{margin: 0}}>召回与权限测试台</Typography.Title>}

      {scope && (
        <Card size="small" title="当前账号 RBAC3 数据权限快照">
          <Descriptions size="small" column={4}>
            <Descriptions.Item label="账号">{`${scope.realName} (${scope.username})`}</Descriptions.Item>
            <Descriptions.Item label="超管">{scope.superAdmin ? <Tag color="gold">是 (ALL)</Tag> : <Tag>否</Tag>}</Descriptions.Item>
            <Descriptions.Item label="归属组织 / 部门">{`${scope.orgId ?? '—'} / ${scope.deptId ?? '—'}`}</Descriptions.Item>
            <Descriptions.Item label="知识库页面数据范围">
              <Tag color="blue">{scope.superAdmin ? 'ALL' : (kbMenuScope?.scope ?? 'SELF')}</Tag>
            </Descriptions.Item>
          </Descriptions>
        </Card>
      )}

      <Card title="纯召回命中调试（不消耗 Chat 模型 Token，直接验证 bge-m3 与数据权限下推）">
        <Space direction="vertical" size="middle" style={{width: '100%'}}>
          <Space wrap>
            <Select
              mode="multiple"
              style={{minWidth: 240}}
              placeholder="选择知识库"
              value={effectiveKbIds}
              onChange={(vals) => { setSelectedKbIds(vals); setFolderId(undefined) }}
              options={kbItems.map((kb) => ({value: kb.id, label: `${kb.name} (${kb.chunkCount} 块)`}))}
            />
            {singleKbId && (
              <Select
                allowClear
                style={{minWidth: 180}}
                placeholder="限定目录分组"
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
                {value: 'HYBRID', label: '混合召回 (RRF)'},
                {value: 'VECTOR', label: '纯向量 (bge-m3)'},
                {value: 'KEYWORD', label: '关键词匹配'},
              ]}
            />
            <Space size={4}>
              <Typography.Text type="secondary">TopK</Typography.Text>
              <InputNumber min={1} max={20} value={topK} onChange={(v) => setTopK(v ?? 8)} style={{width: 68}} />
            </Space>
            <Space size={4}>
              <Typography.Text type="secondary">最低分</Typography.Text>
              <InputNumber min={0} max={1} step={0.05} value={minScore} onChange={(v) => setMinScore(v ?? 0)} style={{width: 78}} />
            </Space>
          </Space>

          <Space.Compact style={{width: '100%'}}>
            <Input
              value={query}
              placeholder="输入测试检索语句，验证 bge-m3 向量召回命中分块与数据权限隔离..."
              onChange={(e) => setQuery(e.target.value)}
              onPressEnter={() => query.trim() && effectiveKbIds.length > 0 && runRetrieve.mutate()}
            />
            <Button
              type="primary"
              loading={runRetrieve.isPending}
              disabled={!query.trim() || effectiveKbIds.length === 0}
              onClick={() => runRetrieve.mutate()}
            >
              执行召回测试
            </Button>
          </Space.Compact>

          {runRetrieve.isError && (
            <Alert type="error" showIcon title={runRetrieve.error instanceof Error ? runRetrieve.error.message : '召回失败'} />
          )}

          {result && (
            <Card
              size="small"
              type="inner"
              title={`命中结果：${result.hits.length} 条`}
              extra={(
                <Space wrap>
                  <Tag color="blue">{`模式 ${result.searchMode}`}</Tag>
                  <Tag color="green">{`当前授权可检索文档 ${result.authorizedDocCount} 篇`}</Tag>
                  <Tag>{`bge-m3 向量化 ${result.embeddingMs}ms`}</Tag>
                  <Tag>{`pgvector/SQL 检索 ${result.searchMs}ms`}</Tag>
                </Space>
              )}
            >
              {result.hits.length === 0 ? (
                <Empty description="未命中分块（可能无匹配内容、尚未完成切片索引，或对应文档/目录处于无权限隔离状态）" />
              ) : (
                <List
                  dataSource={[...result.hits]}
                  renderItem={(hit, idx) => (
                    <List.Item key={hit.chunkId}>
                      <Space direction="vertical" size={4} style={{width: '100%'}}>
                        <Space wrap>
                          <Tag color="geekblue">#{idx + 1}</Tag>
                          <Typography.Text strong>{hit.title || hit.fileName}</Typography.Text>
                          <Tag>{hit.sourceType}</Tag>
                          <Tag>{`${hit.kbName} / ${hit.folderName}`}</Tag>
                          {hit.categoryName && <Tag color="purple">{hit.categoryName}</Tag>}
                          <Tag color="gold">{`综合分 ${hit.score}`}</Tag>
                          {hit.vectorScore !== null && <Tag color="cyan">{`余弦分 ${hit.vectorScore}`}</Tag>}
                          {hit.keywordMatched && <Tag color="green">关键词命中</Tag>}
                        </Space>
                        <Typography.Paragraph style={{whiteSpace: 'pre-wrap', marginBottom: 0}}>
                          {hit.excerpt}
                        </Typography.Paragraph>
                      </Space>
                    </List.Item>
                  )}
                />
              )}
            </Card>
          )}
        </Space>
      </Card>
    </Space>
  )
}
