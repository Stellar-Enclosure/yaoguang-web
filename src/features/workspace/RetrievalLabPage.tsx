import {PictureOutlined} from '@ant-design/icons'
import {useMutation, useQuery} from '@tanstack/react-query'
import {useEmbeddedWorkbench} from '@stellar-enclosure/stellar-enclosure-web-shared'
import {
  Alert,
  Button,
  Card,
  Descriptions,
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
  type RetrievalResponse,
} from '../../api/workspace'
import {AuthAssetImage} from '../../components/AuthAssetImage'

export const RetrievalLabPage = () => {
  const {embedded} = useEmbeddedWorkbench()
  const [selectedKbIds, setSelectedKbIds] = useState<string[]>([])
  const [folderId, setFolderId] = useState<string | undefined>()
  const [includeSubfolders, setIncludeSubfolders] = useState(true)
  const [categoryId, setCategoryId] = useState<string | undefined>()
  const [searchMode, setSearchMode] = useState<'HYBRID' | 'VECTOR' | 'KEYWORD'>('HYBRID')
  const [modalityFilter, setModalityFilter] = useState<ModalityFilter>('ALL')
  const [topK, setTopK] = useState(8)
  const [minScore, setMinScore] = useState(0)
  const [query, setQuery] = useState('')
  const [queryImage, setQueryImage] = useState<File | null>(null)
  const [result, setResult] = useState<RetrievalResponse | null>(null)
  const imageInputRef = useRef<HTMLInputElement | null>(null)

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
    mutationFn: () => {
      if (queryImage) {
        return workspaceApi.retrieveByImage({
          image: queryImage,
          kbIds: effectiveKbIds,
          query: query.trim() || undefined,
          searchMode,
          modalityFilter,
          topK,
        })
      }
      return workspaceApi.retrieve({
        kbIds: effectiveKbIds,
        folderId: singleKbId ? folderId : undefined,
        includeSubfolders,
        categoryId,
        query: query.trim(),
        searchMode,
        modalityFilter,
        topK,
        minScore,
      })
    },
    onSuccess: (data) => setResult(data),
  })

  const scope = scopeQuery.data
  const kbMenuScope = scope?.menuScopes['yaoguang.page.knowledge']
  const canSubmit = effectiveKbIds.length > 0 && (Boolean(query.trim()) || Boolean(queryImage))

  return (
    <Space orientation="vertical" size="middle" style={{width: '100%'}}>
      {!embedded && <Typography.Title level={4} style={{margin: 0}}>混合检索与多模态测试台</Typography.Title>}

      {scope && (
        <Card size="small" title="当前租户与数据权限上下文">
          <Descriptions size="small" column={5}>
            <Descriptions.Item label="当前租户">
              <Tag color={scope.isControlTenant ? 'geekblue' : 'default'}>{scope.tenantCode}</Tag>
            </Descriptions.Item>
            <Descriptions.Item label="账号">{`${scope.realName} (${scope.username})`}</Descriptions.Item>
            <Descriptions.Item label="超管">{scope.superAdmin ? <Tag color="gold">是 (ALL)</Tag> : <Tag>否</Tag>}</Descriptions.Item>
            <Descriptions.Item label="组织 / 部门">{`${scope.orgId ?? '—'} / ${scope.deptId ?? '—'}`}</Descriptions.Item>
            <Descriptions.Item label="数据范围">
              <Tag color="blue">{scope.superAdmin ? 'ALL' : (kbMenuScope?.scope ?? 'SELF')}</Tag>
            </Descriptions.Item>
          </Descriptions>
        </Card>
      )}

      <Card size="small" title="跨库 Hybrid Search 与以图检索调试">
        <Space orientation="vertical" size="middle" style={{width: '100%'}}>
          <Space wrap>
            <Select
              mode="multiple"
              style={{minWidth: 300}}
              placeholder="选择知识库（支持本租户库 + 官方公共库联合召回）"
              value={effectiveKbIds}
              onChange={(vals) => { setSelectedKbIds(vals); setFolderId(undefined) }}
              options={kbItems.map((kb) => {
                const tag = kb.kbScope === 'PLATFORM_PUBLIC' || kb.officialPublic ? '[官方公共] ' : '[本租户] '
                return {value: kb.id, label: `${tag}${kb.name} (${kb.chunkCount} 块)`}
              })}
            />
            {singleKbId && (
              <Select
                allowClear
                style={{minWidth: 165}}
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
              style={{minWidth: 150}}
              placeholder="限定知识分类"
              value={categoryId}
              onChange={setCategoryId}
              options={(categoriesQuery.data?.items ?? []).map((c) => ({value: c.id, label: c.name}))}
            />
            <Select
              style={{width: 175}}
              value={searchMode}
              onChange={setSearchMode}
              options={[
                {value: 'HYBRID', label: '混合检索 (HNSW+GIN RRF)'},
                {value: 'VECTOR', label: '稠密向量 (bge-m3 HNSW)'},
                {value: 'KEYWORD', label: '全文分词检索 (tsvector)'},
              ]}
            />
            <Select
              style={{width: 130}}
              value={modalityFilter}
              onChange={setModalityFilter}
              options={[
                {value: 'ALL', label: '全部模态'},
                {value: 'TEXT', label: '仅文本分块'},
                {value: 'IMAGE', label: '仅图片视觉'},
                {value: 'TABLE', label: '仅结构化表格'},
              ]}
            />
            <Space size={4}>
              <Typography.Text type="secondary">TopK</Typography.Text>
              <InputNumber min={1} max={30} value={topK} onChange={(v) => setTopK(v ?? 8)} style={{width: 68}} />
            </Space>
            <Space size={4}>
              <Typography.Text type="secondary">最低分</Typography.Text>
              <InputNumber min={0} max={1} step={0.01} value={minScore} onChange={(v) => setMinScore(v ?? 0)} style={{width: 78}} />
            </Space>
          </Space>

          <input
            ref={imageInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            style={{display: 'none'}}
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null
              setQueryImage(f)
              e.target.value = ''
            }}
          />

          {queryImage && (
            <Alert
              type="info"
              showIcon
              title={`已选择以图检索图片：${queryImage.name}（${Math.max(1, Math.round(queryImage.size / 1024))} KB）`}
              action={(
                <Button size="small" type="link" onClick={() => setQueryImage(null)}>
                  移除图片
                </Button>
              )}
            />
          )}

          <Space.Compact style={{width: '100%'}}>
            <Button
              icon={<PictureOutlined />}
              onClick={() => imageInputRef.current?.click()}
            >
              以图检索
            </Button>
            <Input
              value={query}
              placeholder={queryImage ? '可选：补充图片检索提示词，或直接点击执行召回...' : '输入检索语句（支持中文短语、代码标识符、报错码、以文搜图），或点击左侧“以图检索”上传截图'}
              onChange={(e) => setQuery(e.target.value)}
              onPressEnter={() => canSubmit && runRetrieve.mutate()}
            />
            <Button
              type="primary"
              loading={runRetrieve.isPending}
              disabled={!canSubmit}
              onClick={() => runRetrieve.mutate()}
            >
              执行召回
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
                  {result.modalityFilter && result.modalityFilter !== 'ALL' && (
                    <Tag color="magenta">{`模态 ${result.modalityFilter}`}</Tag>
                  )}
                  {result.reranked && <Tag color="purple">Cross-Encoder 已精排</Tag>}
                  <Tag color="green">{`授权可检索文档 ${result.authorizedDocCount} 篇`}</Tag>
                  {result.visionMs !== undefined && <Tag color="geekblue">{`图片语义解析 ${result.visionMs}ms`}</Tag>}
                  <Tag>{`向量化 ${result.embeddingMs}ms`}</Tag>
                  <Tag>{`HNSW+GIN 检索 ${result.searchMs}ms`}</Tag>
                </Space>
              )}
            >
              {result.extractedQuery && (
                <Alert
                  type="success"
                  showIcon
                  style={{marginBottom: 12}}
                  title={`以图检索提取语义：${result.extractedQuery}`}
                />
              )}
              {result.hits.length === 0 ? (
                <Empty description="未命中分块（可能无匹配内容、尚未完成索引，或对应资源处于数据权限隔离状态）" />
              ) : (
                <List
                  dataSource={[...result.hits]}
                  renderItem={(hit, idx) => (
                    <List.Item key={hit.chunkId}>
                      <div style={{display: 'flex', gap: 12, width: '100%', alignItems: 'flex-start'}}>
                        {hit.assetId && (
                          <AuthAssetImage kbId={hit.kbId} assetId={hit.assetId} alt={hit.title || hit.fileName} />
                        )}
                        <Space orientation="vertical" size={4} style={{flex: 1, minWidth: 0}}>
                          <Space wrap>
                            <Tag color="geekblue">#{idx + 1}</Tag>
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
                            {hit.headingPath && <Tag>{hit.headingPath}</Tag>}
                            <Tag>{`${hit.kbName} / ${hit.folderName}`}</Tag>
                            {hit.categoryName && <Tag color="purple">{hit.categoryName}</Tag>}
                            <Tag color="gold">{`综合分 ${hit.score}`}</Tag>
                            {hit.vectorScore !== null && <Tag color="cyan">{`向量分 ${hit.vectorScore}`}</Tag>}
                            {hit.ftsScore !== null && hit.ftsScore !== undefined && (
                              <Tag color="lime">{`全文分 ${hit.ftsScore}`}</Tag>
                            )}
                            {hit.keywordMatched && <Tag color="green">词项/短语命中</Tag>}
                          </Space>
                          <Typography.Paragraph style={{whiteSpace: 'pre-wrap', marginBottom: 0}}>
                            {hit.excerpt}
                          </Typography.Paragraph>
                        </Space>
                      </div>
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
