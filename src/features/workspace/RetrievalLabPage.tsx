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
import {RagDiagnostics, RagScoreTags} from './RagDiagnostics'
import {RagRerankControl} from './RagRerankControl'
import {WorkspaceRagGate} from './WorkspaceRagGate'
import type {RagRerankMode} from '../../api/workspace'
import {RagEvaluationPanel} from './RagEvaluationPanel'
import {AuthAssetImage} from '../../components/AuthAssetImage'
import {useYaoguangPageI18n} from '../../i18n/tianshuI18n'

const RETRIEVAL_LAB_FALLBACK = {
  'zh-CN': {
    pageTitle: '混合检索与多模态测试台',
    contextTitle: '当前租户与数据权限上下文',
    labelTenant: '当前租户',
    labelAccount: '账号',
    labelSuperAdmin: '超管',
    superAdminYes: '是 (ALL)',
    superAdminNo: '否',
    labelOrgDept: '组织 / 部门',
    labelDataScope: '数据范围',
    debugCardTitle: '跨库 Hybrid Search 与以图检索调试',
    kbSelectPlaceholder: '选择知识库（支持本租户库 + 官方公共库联合召回）',
    badgeOfficialPublic: '[官方公共] ',
    badgeTenant: '[本租户] ',
    chunksCountLabel: '{count} 块',
    folderPlaceholder: '限定目录分组',
    includeSubfolders: '含子目录',
    categoryPlaceholder: '限定知识分类',
    modeHybrid: '混合检索 (HNSW+GIN RRF)',
    modeVector: '稠密向量 (bge-m3 HNSW)',
    modeKeyword: '全文分词检索 (tsvector)',
    modalityAll: '全部模态',
    modalityTextOnly: '仅文本分块',
    modalityImageOnly: '仅图片视觉',
    modalityTableOnly: '仅结构化表格',
    topKLabel: 'TopK',
    minScoreLabel: '最低最终分',
    minVectorLabel: '最低向量相似度',
    minRerankLabel: '最低精排分',
    rerankLabel: '启用精排',
    rewriteLabel: '查询改写',
    queryContextLabel: '上一个问题',
    queryContextPlaceholder: '输入上一个问题，用于解析“它”“这个配置”等指代',
    selectedImageAlert: '已选择以图检索图片：{name}（{kb} KB）',
    removeImageBtn: '移除图片',
    imageSearchBtn: '以图检索',
    queryPlaceholderWithImage: '可选：补充图片检索提示词，或直接点击执行召回...',
    queryPlaceholderDefault: '输入检索语句（支持中文短语、代码标识符、报错码、以文搜图），或点击左侧“以图检索”上传截图',
    runRetrieveBtn: '执行召回',
    retrieveFailed: '召回失败',
    hitsCardTitle: '命中结果：{count} 条',
    modeTag: '模式 {mode}',
    modalityTag: '模态 {modality}',
    rerankAppliedTag: '精排已生效',
    authorizedDocsTag: '授权可检索文档 {count} 篇',
    visionMsTag: '图片语义解析 {ms}ms',
    embeddingMsTag: '向量化 {ms}ms',
    retrievalMsTag: '检索 {ms}ms',
    extractedQueryAlert: '以图检索提取语义：{query}',
    emptyHits: '未命中分块（可能无匹配内容、尚未完成索引，或对应资源处于数据权限隔离状态）',
    tagOfficialPublic: '官方公共',
    tagTenant: '本租户',
    modalityImage: '图片',
    modalityTable: '表格',
    modalityText: '文本',
    combinedScoreTag: '综合分 {score}',
    vectorScoreTag: '向量分 {score}',
    ftsScoreTag: '全文分 {score}',
    keywordMatchedTag: '词项/短语命中',
  },
  'en-US': {
    pageTitle: 'Hybrid & Multimodal Retrieval Lab',
    contextTitle: 'Current Tenant & Data Scope Context',
    labelTenant: 'Tenant',
    labelAccount: 'Account',
    labelSuperAdmin: 'Super Admin',
    superAdminYes: 'Yes (ALL)',
    superAdminNo: 'No',
    labelOrgDept: 'Org / Dept',
    labelDataScope: 'Data Scope',
    debugCardTitle: 'Cross-KB Hybrid Search & Image Retrieval Debugger',
    kbSelectPlaceholder: 'Select knowledge bases (Tenant + Official Public KBs)',
    badgeOfficialPublic: '[Official Public] ',
    badgeTenant: '[Tenant] ',
    chunksCountLabel: '{count} chunks',
    folderPlaceholder: 'Filter by folder',
    includeSubfolders: 'Subfolders',
    categoryPlaceholder: 'Filter by category',
    modeHybrid: 'Hybrid (HNSW+GIN RRF)',
    modeVector: 'Dense Vector (bge-m3 HNSW)',
    modeKeyword: 'Full-Text Search (tsvector)',
    modalityAll: 'All Modalities',
    modalityTextOnly: 'Text Chunks Only',
    modalityImageOnly: 'Visual Images Only',
    modalityTableOnly: 'Tables Only',
    topKLabel: 'TopK',
    minScoreLabel: 'Min final score',
    minVectorLabel: 'Min vector similarity',
    minRerankLabel: 'Min rerank score',
    rerankLabel: 'Rerank',
    rewriteLabel: 'Rewrite query',
    queryContextLabel: 'Previous question',
    queryContextPlaceholder: 'Enter the previous question to resolve references such as it or that setting',
    selectedImageAlert: 'Selected image for retrieval: {name} ({kb} KB)',
    removeImageBtn: 'Remove Image',
    imageSearchBtn: 'Image Search',
    queryPlaceholderWithImage: 'Optional: add query hint for the image, or run retrieval directly...',
    queryPlaceholderDefault: 'Enter search query (phrases, code symbols, error codes, text-to-image), or upload a screenshot via Image Search',
    runRetrieveBtn: 'Run Retrieval',
    retrieveFailed: 'Retrieval failed',
    hitsCardTitle: 'Matches: {count}',
    modeTag: 'Mode {mode}',
    modalityTag: 'Modality {modality}',
    rerankAppliedTag: 'Reranking applied',
    authorizedDocsTag: '{count} authorized docs',
    visionMsTag: 'Vision Parse {ms}ms',
    embeddingMsTag: 'Embedding {ms}ms',
    retrievalMsTag: 'Retrieval {ms}ms',
    extractedQueryAlert: 'Extracted image semantics: {query}',
    emptyHits: 'No matching chunks (no matches, indexing pending, or resource isolated by ACL).',
    tagOfficialPublic: 'Official Public',
    tagTenant: 'Tenant',
    modalityImage: 'Image',
    modalityTable: 'Table',
    modalityText: 'Text',
    combinedScoreTag: 'Score {score}',
    vectorScoreTag: 'Vector {score}',
    ftsScoreTag: 'FTS {score}',
    keywordMatchedTag: 'Keyword Matched',
  },
} as const

export const RetrievalLabPage = () => <WorkspaceRagGate kind="retrieval"><RetrievalLabPageContent /></WorkspaceRagGate>

const RetrievalLabPageContent = () => {
  const {t} = useYaoguangPageI18n('retrieval_lab', RETRIEVAL_LAB_FALLBACK)
  const {embedded} = useEmbeddedWorkbench()
  const [selectedKbIds, setSelectedKbIds] = useState<string[]>([])
  const [folderId, setFolderId] = useState<string | undefined>()
  const [includeSubfolders, setIncludeSubfolders] = useState(true)
  const [categoryId, setCategoryId] = useState<string | undefined>()
  const [searchMode, setSearchMode] = useState<'HYBRID' | 'VECTOR' | 'KEYWORD'>('HYBRID')
  const [modalityFilter, setModalityFilter] = useState<ModalityFilter>('ALL')
  const [topK, setTopK] = useState(8)
  const [minScore, setMinScore] = useState(0)
  const [minVectorScore, setMinVectorScore] = useState<number | null>(null)
  const [minRerankScore, setMinRerankScore] = useState<number | null>(null)
  const [rerankEnabled, setRerankEnabled] = useState(false)
  const [rerankMode, setRerankMode] = useState<RagRerankMode>('AUTO')
  const [queryRewriteEnabled, setQueryRewriteEnabled] = useState(false)
  const [query, setQuery] = useState('')
  const [queryContext, setQueryContext] = useState('')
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
        history: queryRewriteEnabled && queryContext.trim() ? [{question: queryContext.trim(), answer: ''}] : undefined,
        searchMode,
        modalityFilter,
        topK,
        minScore,
        minVectorScore: searchMode === 'KEYWORD' ? undefined : minVectorScore ?? undefined,
        minRerankScore: rerankEnabled ? minRerankScore ?? undefined : undefined,
        rerankEnabled,
        rerankMode: rerankEnabled ? rerankMode : undefined,
        queryRewriteEnabled,
      })
    },
    onSuccess: (data) => setResult(data),
    onError: () => setResult(null),
  })

  const scope = scopeQuery.data
  const kbMenuScope = scope?.menuScopes['yaoguang.page.retrieval'] ?? scope?.menuScopes['yaoguang.page.knowledge']
  const canSubmit = effectiveKbIds.length > 0 && (Boolean(query.trim()) || Boolean(queryImage))

  return (
    <Space orientation="vertical" size="middle" style={{width: '100%'}}>
      {!embedded && <Typography.Title level={4} style={{margin: 0}}>{t('pageTitle')}</Typography.Title>}

      {scope && (
        <Card size="small" title={t('contextTitle')}>
          <Descriptions size="small" column={5}>
            <Descriptions.Item label={t('labelTenant')}>
              <Tag color={scope.isControlTenant ? 'geekblue' : 'default'}>{scope.tenantCode}</Tag>
            </Descriptions.Item>
            <Descriptions.Item label={t('labelAccount')}>{`${scope.realName} (${scope.username})`}</Descriptions.Item>
            <Descriptions.Item label={t('labelSuperAdmin')}>
              {scope.superAdmin ? <Tag color="gold">{t('superAdminYes')}</Tag> : <Tag>{t('superAdminNo')}</Tag>}
            </Descriptions.Item>
            <Descriptions.Item label={t('labelOrgDept')}>{`${scope.orgId ?? '—'} / ${scope.deptId ?? '—'}`}</Descriptions.Item>
            <Descriptions.Item label={t('labelDataScope')}>
              <Tag color="blue">{scope.superAdmin ? 'ALL' : (kbMenuScope?.scope ?? 'SELF')}</Tag>
            </Descriptions.Item>
          </Descriptions>
        </Card>
      )}

      <Card size="small" title={t('debugCardTitle')}>
        <Space orientation="vertical" size="middle" style={{width: '100%'}}>
          <Space wrap>
            <Select
              mode="multiple"
              style={{minWidth: 300}}
              placeholder={t('kbSelectPlaceholder')}
              value={effectiveKbIds}
              onChange={(vals) => { setSelectedKbIds(vals); setFolderId(undefined) }}
              options={kbItems.map((kb) => {
                const tag = kb.kbScope === 'PLATFORM_PUBLIC' || kb.officialPublic ? t('badgeOfficialPublic') : t('badgeTenant')
                return {value: kb.id, label: `${tag}${kb.name} (${t('chunksCountLabel', {count: kb.chunkCount})})`}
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
              style={{width: 200}}
              value={searchMode}
              onChange={setSearchMode}
              options={[
                {value: 'HYBRID', label: t('modeHybrid')},
                {value: 'VECTOR', label: t('modeVector')},
                {value: 'KEYWORD', label: t('modeKeyword')},
              ]}
            />
            <Select
              style={{width: 145}}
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
              <InputNumber aria-label={t('topKLabel')} min={1} max={30} value={topK} onChange={(v) => setTopK(v ?? 8)} style={{width: 68}} />
            </Space>
            <Space size={4}>
              <Typography.Text type="secondary">{t('minScoreLabel')}</Typography.Text>
              <InputNumber aria-label={t('minScoreLabel')} disabled={Boolean(queryImage)} min={0} max={1} step={0.01} value={minScore} onChange={(v) => setMinScore(v ?? 0)} style={{width: 78}} />
            </Space>
            <Space size={4}>
              <Typography.Text type="secondary">{t('minVectorLabel')}</Typography.Text>
              <InputNumber aria-label={t('minVectorLabel')} disabled={Boolean(queryImage) || searchMode === 'KEYWORD'} min={0} max={1} step={0.05}
                value={minVectorScore} onChange={setMinVectorScore} style={{width: 78}} />
            </Space>
            <Space size={4}>
              <Typography.Text type="secondary">{t('minRerankLabel')}</Typography.Text>
              <InputNumber aria-label={t('minRerankLabel')} disabled={Boolean(queryImage) || !rerankEnabled} min={0} max={1} step={0.05}
                value={minRerankScore} onChange={setMinRerankScore} style={{width: 78}} />
            </Space>
            <RagRerankControl enabled={rerankEnabled} mode={rerankMode} disabled={Boolean(queryImage)}
              onEnabledChange={setRerankEnabled} onModeChange={setRerankMode} />
            <Space size={4}>
              <Switch aria-label={t('rewriteLabel')} disabled={Boolean(queryImage)} checked={queryRewriteEnabled} onChange={setQueryRewriteEnabled} />
              <Typography.Text>{t('rewriteLabel')}</Typography.Text>
            </Space>
          </Space>

          {queryRewriteEnabled && !queryImage && <Input.TextArea aria-label={t('queryContextLabel')}
            placeholder={t('queryContextPlaceholder')} value={queryContext}
            onChange={event => setQueryContext(event.target.value)} maxLength={2000} autoSize={{minRows: 1, maxRows: 3}} />}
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
              title={t('selectedImageAlert', {
                name: queryImage.name,
                kb: Math.max(1, Math.round(queryImage.size / 1024)),
              })}
              action={(
                <Button size="small" type="link" onClick={() => setQueryImage(null)}>
                  {t('removeImageBtn')}
                </Button>
              )}
            />
          )}

          <Space.Compact style={{width: '100%'}}>
            <Button
              icon={<PictureOutlined />}
              onClick={() => imageInputRef.current?.click()}
            >
              {t('imageSearchBtn')}
            </Button>
            <Input
              value={query}
              placeholder={queryImage ? t('queryPlaceholderWithImage') : t('queryPlaceholderDefault')}
              onChange={(e) => setQuery(e.target.value)}
              onPressEnter={() => canSubmit && runRetrieve.mutate()}
            />
            <Button
              type="primary"
              loading={runRetrieve.isPending}
              disabled={!canSubmit}
              onClick={() => runRetrieve.mutate()}
            >
              {t('runRetrieveBtn')}
            </Button>
          </Space.Compact>

          {runRetrieve.isError && (
            <Alert type="error" showIcon title={runRetrieve.error instanceof Error ? runRetrieve.error.message : t('retrieveFailed')} />
          )}

          {result && (
            <Card
              size="small"
              type="inner"
              title={t('hitsCardTitle', {count: result.hits.length})}
              extra={(
                <Space wrap>
                  <Tag color="blue">{t('modeTag', {mode: result.searchMode})}</Tag>
                  {result.modalityFilter && result.modalityFilter !== 'ALL' && (
                    <Tag color="magenta">{t('modalityTag', {modality: result.modalityFilter})}</Tag>
                  )}
                  {result.reranked && <Tag color="purple">{t('rerankAppliedTag')}</Tag>}
                  <Tag color="green">{t('authorizedDocsTag', {count: result.authorizedDocCount})}</Tag>
                  {result.visionMs !== undefined && <Tag color="geekblue">{t('visionMsTag', {ms: result.visionMs})}</Tag>}
                  <Tag>{t('embeddingMsTag', {ms: result.embeddingMs})}</Tag>
                  <Tag>{t('retrievalMsTag', {ms: result.searchMs})}</Tag>
                </Space>
              )}
            >
              <RagDiagnostics report={result.retrievalReport} query={result.query} />
              {result.extractedQuery && (
                <Alert
                  type="success"
                  showIcon
                  style={{marginBottom: 12}}
                  title={t('extractedQueryAlert', {query: result.extractedQuery})}
                />
              )}
              {result.hits.length === 0 ? (
                <Empty description={t('emptyHits')} />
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
                            {hit.headingPath && <Tag>{hit.headingPath}</Tag>}
                            <Tag>{`${hit.kbName} / ${hit.folderName}`}</Tag>
                            {hit.categoryName && <Tag color="purple">{hit.categoryName}</Tag>}
                            <RagScoreTags hit={hit} />
                            {hit.keywordMatched && <Tag color="green">{t('keywordMatchedTag')}</Tag>}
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
      {kbsQuery.isSuccess && <RagEvaluationPanel key={JSON.stringify([effectiveKbIds, topK, folderId, includeSubfolders, categoryId])} kbIds={effectiveKbIds} topK={topK} folderId={singleKbId ? folderId : undefined}
        includeSubfolders={includeSubfolders} categoryId={categoryId} />}
    </Space>
  )
}
