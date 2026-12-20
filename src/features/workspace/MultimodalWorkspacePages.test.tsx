vi.mock('../../permissions/FieldCatalog', () => ({
  useWritableFields: () => true,
  useUploadFieldsWritable: () => true,
}))
import {QueryClient, QueryClientProvider} from '@tanstack/react-query'
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react'
import {MemoryRouter} from 'react-router-dom'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import {GatewayApiError} from '../../api/client'
import type {WorkspaceKnowledgeBase} from '../../api/workspace'
import {CapabilityProvider} from '../../app/capabilities'
import {authorizationFixture} from '../../test/permissionFixtures'
import {KnowledgeBasesPage} from '../knowledge/KnowledgeBasesPage'
import {AssistantWorkspacePage} from './AssistantWorkspacePage'
import {RetrievalLabPage} from './RetrievalLabPage'
import {RagDiagnostics} from './RagDiagnostics'

const mockState = vi.hoisted(() => ({
  authorization: null as unknown,
}))

vi.mock('../../auth/AuthContext', () => ({
  useAuth: () => ({
    loading: false,
    error: undefined,
    authorization: mockState.authorization,
    login: vi.fn(),
    logout: vi.fn(),
    refreshAuthorization: vi.fn(),
  }),
}))

const workspace = vi.hoisted(() => ({
  myDataScope: vi.fn(),
  aclPrincipals: vi.fn(),
  models: vi.fn(),
  listKnowledgeBases: vi.fn(),
  getKnowledgeBase: vi.fn(),
  createKnowledgeBase: vi.fn(),
  updateKnowledgeBase: vi.fn(),
  deleteKnowledgeBase: vi.fn(),
  listCategories: vi.fn(),
  createCategory: vi.fn(),
  updateCategory: vi.fn(),
  deleteCategory: vi.fn(),
  listFolders: vi.fn(),
  createFolder: vi.fn(),
  updateFolder: vi.fn(),
  deleteFolder: vi.fn(),
  listDocuments: vi.fn(),
  createTextDocument: vi.fn(),
  updateTextDocument: vi.fn(),
  uploadFileDocument: vi.fn(),
  deleteDocument: vi.fn(),
  getDocumentDetail: vi.fn(),
  listDocumentChunks: vi.fn(),
  uploadInlineAsset: vi.fn(),
  fetchAssetBlob: vi.fn(),
  getAcl: vi.fn(),
  replaceAcl: vi.fn(),
  retrieve: vi.fn(),
  retrieveByImage: vi.fn(),
  answer: vi.fn(),
  answerMultimodal: vi.fn(),
  createManualWikiPage: vi.fn(),
  listGlobalJobs: vi.fn(),
}))

vi.mock('../../api/workspace', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('../../api/workspace')
  return {...actual, workspaceApi: workspace}
})

const privateKbFixture = (overrides: Partial<WorkspaceKnowledgeBase> = {}): WorkspaceKnowledgeBase => ({
  id: 'kb-private-1',
  tenantId: '229667689788309501',
  kbScope: 'TENANT_PRIVATE',
  officialPublic: false,
  readOnly: false,
  name: '租户专属产品知识库',
  description: '租户 test1 私有产品手册',
  ownerActorId: 'test1-admin',
  egressPolicy: 'CLOUD_ALLOWED',
  chatModel: 'chat-main',
  visionModel: 'vision-main',
  embeddingModel: 'bge-m3',
  embeddingSpaceId: 'bge-m3:1024',
  dimensions: 1024,
  chunkStrategy: 'AUTO',
  chunkSize: 800,
  chunkOverlap: 120,
  revision: 1,
  orgId: 10,
  deptId: 20,
  visibility: 'PRIVATE',
  myRole: 'OWNER',
  effectiveRole: 'MANAGER',
  documentCount: 4,
  chunkCount: 18,
  folderCount: 2,
  assetCount: 3,
  createdAt: '2026-12-15T00:00:00Z',
  updatedAt: '2026-12-15T00:00:00Z',
  ...overrides,
})

const publicKbFixture = (overrides: Partial<WorkspaceKnowledgeBase> = {}): WorkspaceKnowledgeBase => ({
  id: 'kb-public-1',
  tenantId: '119667689788309504',
  kbScope: 'PLATFORM_PUBLIC',
  officialPublic: true,
  readOnly: true,
  name: '星垣官方公共能力向量库',
  description: 'control 官方维护的全平台共享底座规范库',
  ownerActorId: 'stellar-admin',
  egressPolicy: 'LOCAL_ONLY',
  chatModel: 'chat-main',
  visionModel: null,
  embeddingModel: 'bge-m3',
  embeddingSpaceId: 'bge-m3:1024',
  dimensions: 1024,
  chunkStrategy: 'MARKDOWN_HEADING',
  chunkSize: 800,
  chunkOverlap: 120,
  revision: 1,
  orgId: null,
  deptId: null,
  visibility: 'PUBLIC_TENANT',
  myRole: 'READER',
  effectiveRole: 'READER',
  documentCount: 12,
  chunkCount: 64,
  folderCount: 3,
  assetCount: 5,
  createdAt: '2026-12-15T00:00:00Z',
  updatedAt: '2026-12-15T00:00:00Z',
  ...overrides,
})

const wrap = (node: React.ReactNode) => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {retry: false},
      mutations: {retry: false},
    },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <CapabilityProvider>
        <MemoryRouter>{node}</MemoryRouter>
      </CapabilityProvider>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  mockState.authorization = authorizationFixture('yaoguang', ['yuheng:knowledge:read', 'yuheng:knowledge:write'])
  Object.values(workspace).forEach((fn) => fn.mockReset())

  workspace.myDataScope.mockResolvedValue({
    tenantId: '229667689788309501',
    tenantCode: 'test1',
    isControlTenant: false,
    canMaintainPlatformPublic: false,
    userId: '9001',
    username: 'test1-admin',
    realName: '测试一管理员',
    superAdmin: true,
    orgId: 10,
    deptId: 20,
    roleCodes: ['TENANT_ADMIN'],
    menuScopes: {},
  })
  workspace.listKnowledgeBases.mockResolvedValue({
    items: [privateKbFixture(), publicKbFixture()],
    total: 2,
  })
  workspace.models.mockResolvedValue({items: []})
  workspace.listCategories.mockResolvedValue({items: [], total: 0})
  workspace.listFolders.mockResolvedValue({items: [], total: 0})
  workspace.fetchAssetBlob.mockResolvedValue(new Blob(['png'], {type: 'image/png'}))

  vi.stubGlobal('matchMedia', vi.fn().mockImplementation(() => ({
    matches: false,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })))
})

afterEach(() => {
  cleanup()
})

describe('Multi-tenant & Multimodal Workspace Pages', () => {
  it('does not mark intentionally disabled reranking as a provider failure', () => {
    wrap(<RagDiagnostics report={{status: 'SUCCESS', degraded: false, failedChannels: [],
      executedChannels: ['VECTOR'], stopReason: null, rerankBackend: 'NONE', rerankReason: 'DISABLED'}} />)
    expect(screen.getByText('本次请求未启用精排').closest('[role="alert"]')).toHaveClass('ant-alert-info')
    expect(screen.queryByText('检索已降级')).not.toBeInTheDocument()
  })
  it('requires retrieval page and action permissions before mounting the lab', async () => {
    workspace.myDataScope.mockResolvedValue({superAdmin: false, tenantAdmin: false,
      pageCodes: ['yaoguang.page.knowledge'], actionCodes: ['yaoguang:rag:retrieve'], menuScopes: {}})
    const view = wrap(<RetrievalLabPage />)
    expect(await screen.findByText('缺少页面权限：yaoguang.page.retrieval')).toBeInTheDocument()
    expect(workspace.listKnowledgeBases).not.toHaveBeenCalled()
    expect(workspace.retrieve).not.toHaveBeenCalled()
    view.unmount()
  })

  it('requires the ask action and does not derive it from knowledge read access', async () => {
    workspace.myDataScope.mockResolvedValue({superAdmin: false, tenantAdmin: false,
      pageCodes: ['yaoguang.page.assistant'], actionCodes: [], menuScopes: {}})
    wrap(<AssistantWorkspacePage />)
    expect(await screen.findByText('缺少操作权限：yaoguang:rag:ask')).toBeInTheDocument()
    expect(workspace.answer).not.toHaveBeenCalled()
    expect(workspace.listKnowledgeBases).not.toHaveBeenCalled()
  })

  it('permits tenant administrators and shows authorization query failures with retry', async () => {
    workspace.myDataScope.mockRejectedValueOnce(new GatewayApiError(403, 'DATA_SCOPE_FORBIDDEN', '无权读取当前权限'))
      .mockResolvedValue({tenantCode: 'test1', username: 'admin', realName: 'Admin', tenantAdmin: true,
        superAdmin: false, pageCodes: [], actionCodes: [], menuScopes: {}})
    wrap(<RetrievalLabPage />)
    expect(await screen.findByText('无权读取当前权限')).toBeInTheDocument()
    expect(workspace.listKnowledgeBases).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', {name: '重 试'}))
    expect(await screen.findByText('执行召回')).toBeInTheDocument()
  })

  it('hides official public KB creation switch for non-control tenants and exposes it for control tenant', async () => {
    const first = wrap(<KnowledgeBasesPage />)

    expect(await screen.findByText('租户专属产品知识库')).toBeInTheDocument()
    expect(screen.getByText('星垣官方公共能力向量库')).toBeInTheDocument()
    expect(screen.getByText('官方公共')).toBeInTheDocument()
    expect(screen.getByText('全平台租户只读')).toBeInTheDocument()
    expect(screen.getByText('浏览工作区')).toBeInTheDocument()

    fireEvent.click(screen.getByText('新建知识库'))
    expect(await screen.findByText('默认文档切分策略')).toBeInTheDocument()
    expect(screen.queryByText(/设为官方公共能力向量库/)).toBeNull()
    first.unmount()

    workspace.myDataScope.mockResolvedValue({
      tenantId: '119667689788309504',
      tenantCode: 'control',
      isControlTenant: true,
      canMaintainPlatformPublic: true,
      userId: '1001',
      username: 'stellar-admin',
      realName: '星垣超管',
      superAdmin: true,
      orgId: 1,
      deptId: 1,
      roleCodes: ['SUPER_ADMIN'],
      menuScopes: {},
    })

    wrap(<KnowledgeBasesPage />)
    expect(await screen.findByText('租户专属产品知识库')).toBeInTheDocument()
    await waitFor(() => expect(workspace.myDataScope).toHaveBeenCalledTimes(2))

    fireEvent.click(screen.getByText('新建知识库'))
    expect(await screen.findByText(/设为官方公共能力向量库/)).toBeInTheDocument()
  })

  it('supports image-to-knowledge hybrid retrieval in RetrievalLabPage with Cross-Encoder & multimodal hit cards', async () => {
    workspace.retrieveByImage.mockResolvedValue({
      searchMode: 'HYBRID',
      modalityFilter: 'ALL',
      reranked: true,
      extractedQuery: '瑶光网关到 CNPG pgvector 混合检索拓扑图',
      visionMs: 128,
      embeddingMs: 34,
      searchMs: 12,
      authorizedDocCount: 16,
      total: 1,
      hits: [
        {
          chunkId: 'c-img-1',
          chunkIndex: 2,
          documentId: 'd-pub-1',
          kbId: 'kb-public-1',
          kbName: '星垣官方公共能力向量库',
          kbScope: 'PLATFORM_PUBLIC',
          officialPublic: true,
          title: '星垣平台多模态检索规范',
          fileName: 'rag-arch.pdf',
          sourceType: 'FILE',
          folderId: null,
          folderName: '根目录',
          categoryId: null,
          categoryName: '',
          modality: 'IMAGE',
          pageNo: 5,
          headingPath: '第5页架构图',
          assetId: 'asset-501',
          assetUrl: '/api/v1/yuheng/admin/workspace/assets/asset-501/content?kbId=kb-public-1',
          excerpt: '【图片资产】rag-arch.png | 第 5 页\n视觉摘要: 瑶光混合检索 RRF 双路召回架构',
          contentHash: 'b'.repeat(64),
          score: 0.942,
          vectorScore: 0.891,
          ftsScore: 0.612,
          keywordMatched: true,
        },
      ],
    })

    const {container} = wrap(<RetrievalLabPage />)
    expect(await screen.findByText('test1')).toBeInTheDocument()
    await waitFor(() => expect(workspace.listKnowledgeBases).toHaveBeenCalled())

    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement
    const imageFile = new File(['fake-png'], 'query-topology.png', {type: 'image/png'})
    fireEvent.change(fileInput, {target: {files: [imageFile]}})

    expect(await screen.findByText(/已选择以图检索图片：query-topology\.png/)).toBeInTheDocument()
    fireEvent.click(screen.getByText('执行召回'))

    await waitFor(() => {
      expect(workspace.retrieveByImage).toHaveBeenCalledWith(expect.objectContaining({
        image: imageFile,
        kbIds: ['kb-private-1'],
        searchMode: 'HYBRID',
      }))
    })
    expect(await screen.findByText(/以图检索提取语义：瑶光网关到 CNPG pgvector 混合检索拓扑图/)).toBeInTheDocument()
    expect(screen.getByText('精排已生效')).toBeInTheDocument()
    expect(screen.getByText('星垣平台多模态检索规范')).toBeInTheDocument()
    expect(screen.getByText('P.5')).toBeInTheDocument()
    expect(workspace.fetchAssetBlob).toHaveBeenCalledWith('kb-public-1', 'asset-501', expect.anything())
  })

  it('sends score-specific thresholds and displays degraded retrieval without calling it an empty match', async () => {
    workspace.retrieve.mockResolvedValue({
      searchMode: 'HYBRID', hits: [], embeddingMs: 0, searchMs: 9, authorizedDocCount: 2,
      retrievalReport: {status: 'DEGRADED', degraded: true, executedChannels: ['LEXICAL'], failedChannels: ['VECTOR'], stopReason: 'EMBEDDING_UNAVAILABLE'},
      query: {original: '如何配置？', rewritten: '如何配置连接池？'},
    })
    wrap(<RetrievalLabPage />)
    await screen.findByText('test1')
    fireEvent.change(screen.getByPlaceholderText(/输入检索语句/), {target: {value: '如何配置？'}})
    fireEvent.change(screen.getByRole('spinbutton', {name: '最低向量相似度'}), {target: {value: '0.6'}})
    fireEvent.click(screen.getByRole('button', {name: '执行召回'}))
    await waitFor(() => expect(workspace.retrieve).toHaveBeenCalledWith(expect.objectContaining({
      minVectorScore: 0.6, searchMode: 'HYBRID', minScore: 0,
    })))
    expect(await screen.findByText(/检索已降级/)).toBeInTheDocument()
    expect(screen.getByText(/VECTOR/)).toBeInTheDocument()
    expect(screen.getByText(/如何配置连接池/)).toBeInTheDocument()
  })

  it('compares real retrieval modes and excludes failures from relevance averages', async () => {
    workspace.retrieve.mockImplementation(async ({searchMode}: {searchMode: string}) => {
      if (searchMode === 'VECTOR') throw new Error('Embedding service unavailable')
      return {searchMode, hits: [{documentId: 'doc-a'}, {documentId: 'doc-a'}], embeddingMs: 1, searchMs: 2, authorizedDocCount: 2}
    })
    wrap(<RetrievalLabPage />)
    await screen.findByText('test1')
    fireEvent.click(await screen.findByText('检索模式评测'))
    fireEvent.change(await screen.findByRole('textbox', {name: '评测题集 JSON'}), {
      target: {value: '[{"question":"测试检索","expectedDocumentIds":["doc-a"]}]'},
    })
    fireEvent.click(screen.getByRole('button', {name: '运行三种检索模式'}))
    expect(await screen.findByText('已完成')).toBeInTheDocument()
    expect(workspace.retrieve).toHaveBeenCalledTimes(3)
    for (const mode of ['VECTOR', 'KEYWORD', 'HYBRID']) {
      expect(workspace.retrieve).toHaveBeenCalledWith(expect.objectContaining({
        query: '测试检索', searchMode: mode, topK: 8, rerankEnabled: false, queryRewriteEnabled: false,
      }), expect.any(AbortSignal))
    }
    expect(screen.getByText('Embedding service unavailable')).toBeInTheDocument()
    expect(screen.getAllByText('1.000').length).toBeGreaterThan(0)
  })

  it('provides the previous question to contextual query rewriting', async () => {
    workspace.retrieve.mockResolvedValue({searchMode: 'HYBRID', hits: [], embeddingMs: 0, searchMs: 1, authorizedDocCount: 1})
    wrap(<RetrievalLabPage />)
    await screen.findByText('test1')
    fireEvent.click(screen.getByRole('switch', {name: '查询改写'}))
    fireEvent.change(await screen.findByRole('textbox', {name: '上一个问题'}), {target: {value: ' 如何配置数据库连接池？ '}})
    fireEvent.change(screen.getByPlaceholderText(/输入检索语句/), {target: {value: '它的默认超时是多少？'}})
    fireEvent.click(screen.getByRole('button', {name: '执行召回'}))
    await waitFor(() => expect(workspace.retrieve).toHaveBeenCalledWith(expect.objectContaining({
      queryRewriteEnabled: true,
      history: [{question: '如何配置数据库连接池？', answer: ''}],
      query: '它的默认超时是多少？',
    })))
  })

  it('requests cloud rerank without inventing an effective provider and shows the server fallback reason', async () => {
    workspace.retrieve.mockResolvedValue({searchMode: 'HYBRID', hits: [], authorizedDocCount: 1, embeddingMs: 1, searchMs: 1,
      retrievalReport: {status: 'DEGRADED', degraded: true, executedChannels: ['VECTOR'], failedChannels: ['RERANK'],
        stopReason: null, rerankMode: 'CLOUD', rerankBackend: 'NONE', rerankReason: 'CLOUD_BLOCKED'}})
    wrap(<RetrievalLabPage />)
    await screen.findByText('test1')
    fireEvent.click(screen.getByRole('switch', {name: '启用精排'}))
    fireEvent.mouseDown(screen.getByRole('combobox', {name: '精排策略'}))
    fireEvent.click(await screen.findByText('CLOUD（云端结构化精排）'))
    fireEvent.change(screen.getByPlaceholderText(/输入检索语句/), {target: {value: '本地文档'}})
    fireEvent.click(screen.getByRole('button', {name: '执行召回'}))
    expect(await screen.findByText('知识库策略禁止云端精排')).toBeInTheDocument()
    expect(screen.getByText('生效精排 · NONE')).toBeInTheDocument()
    expect(screen.queryByText('精排已生效')).not.toBeInTheDocument()
    expect(workspace.retrieve).toHaveBeenCalledWith(expect.objectContaining({rerankEnabled: true, rerankMode: 'CLOUD'}))
  })

  it('keeps 64-bit knowledge identifiers intact in retrieval requests', async () => {
    workspace.listKnowledgeBases.mockResolvedValue({items: [privateKbFixture({id: '9223372036854775806'})], total: 1})
    workspace.retrieve.mockResolvedValue({searchMode: 'HYBRID', hits: [], authorizedDocCount: 1, embeddingMs: 1, searchMs: 1})
    wrap(<RetrievalLabPage />)
    await screen.findByText(/\[本租户\] 租户专属产品知识库/)
    fireEvent.change(screen.getByPlaceholderText(/输入检索语句/), {target: {value: '知识查询'}})
    fireEvent.click(screen.getByRole('button', {name: '执行召回'}))
    await waitFor(() => expect(workspace.retrieve).toHaveBeenCalledWith(expect.objectContaining({kbIds: ['9223372036854775806']})))
  })

  it('cancels a running evaluation and clears its scope when topK changes', async () => {
    let pendingSignal: AbortSignal | undefined
    workspace.retrieve.mockImplementation((_body: unknown, signal?: AbortSignal) => {
      pendingSignal = signal
      return new Promise(() => {})
    })
    wrap(<RetrievalLabPage />)
    await screen.findByText('test1')
    fireEvent.click(await screen.findByText('检索模式评测'))
    fireEvent.change(await screen.findByRole('textbox', {name: '评测题集 JSON'}), {
      target: {value: '[{"question":"测试检索","expectedDocumentIds":["doc-a"]}]'},
    })
    fireEvent.click(screen.getByRole('button', {name: '运行三种检索模式'}))
    await waitFor(() => expect(workspace.retrieve).toHaveBeenCalledTimes(1))
    fireEvent.change(screen.getByRole('spinbutton', {name: 'TopK'}), {target: {value: '9'}})
    await waitFor(() => expect(pendingSignal?.aborted).toBe(true))
    expect(screen.queryByText('运行中')).not.toBeInTheDocument()
    fireEvent.click(await screen.findByText('检索模式评测'))
    expect(screen.getByRole('textbox', {name: '评测题集 JSON'})).toHaveValue('')
    expect(workspace.retrieve).toHaveBeenCalledTimes(1)
  })

  it('preserves sparse server citation numbering and labels extractive fallback accurately', async () => {
    workspace.answer.mockResolvedValue({
      outcome: 'EXTRACTIVE_FALLBACK', answer: '按原文执行 [4]', model: 'chat-main',
      authorizedDocCount: 1, embeddingMs: 1, searchMs: 1, generateMs: 1,
      citations: [{citationIndex: 4, chunkId: 'c4', kbId: 'kb-private-1', documentId: 'd4',
        documentRevisionId: 'r4', title: '有效来源', fileName: 'source.md', kbName: '知识库', folderName: '根目录',
        sourceType: 'FILE', excerpt: '真实依据', score: 0.8, vectorScore: 0.8}],
    })
    const {container} = wrap(<AssistantWorkspacePage />)
    await screen.findByText(/联合检索范围/)
    fireEvent.change(await screen.findByPlaceholderText(/输入问题/), {target: {value: '如何处理？'}})
    fireEvent.click(screen.getByText('发送提问'))
    expect(await screen.findByText('已返回原文摘录')).toBeInTheDocument()
    expect(container.querySelector('.yg-citation-index')).toHaveTextContent('4')
    expect(screen.queryByText(/模型不可用/)).not.toBeInTheDocument()
  })

  it('stops the evaluation immediately when the authorization expires', async () => {
    workspace.retrieve.mockRejectedValue(new GatewayApiError(403, 'ACCESS_DENIED', '当前账号无权限'))
    wrap(<RetrievalLabPage />)
    await screen.findByText('test1')
    fireEvent.click(await screen.findByText('检索模式评测'))
    fireEvent.change(await screen.findByRole('textbox', {name: '评测题集 JSON'}), {
      target: {value: '[{"question":"测试检索","expectedDocumentIds":["doc-a"]}]'},
    })
    fireEvent.click(screen.getByRole('button', {name: '运行三种检索模式'}))
    expect(await screen.findByText('已停止')).toBeInTheDocument()
    expect(workspace.retrieve).toHaveBeenCalledTimes(1)
    expect(screen.getByText('当前账号无权限')).toBeInTheDocument()
  })

  it('stops an evaluation without starting the remaining modes', async () => {
    let pendingSignal: AbortSignal | undefined
    workspace.retrieve.mockImplementation((_body: unknown, signal?: AbortSignal) => {
      pendingSignal = signal
      return new Promise(() => {})
    })
    wrap(<RetrievalLabPage />)
    await screen.findByText('test1')
    fireEvent.click(await screen.findByText('检索模式评测'))
    fireEvent.change(await screen.findByRole('textbox', {name: '评测题集 JSON'}), {
      target: {value: '[{"question":"测试检索","expectedDocumentIds":["doc-a"]}]'},
    })
    fireEvent.click(screen.getByRole('button', {name: '运行三种检索模式'}))
    await waitFor(() => expect(workspace.retrieve).toHaveBeenCalledTimes(1))
    fireEvent.click(screen.getByRole('button', {name: '停止评测'}))
    expect(await screen.findByText('已停止')).toBeInTheDocument()
    expect(pendingSignal?.aborted).toBe(true)
  })

  it('submits multimodal VQA with attached screenshot in AssistantWorkspacePage and renders image citations', async () => {
    workspace.answerMultimodal.mockResolvedValue({
      outcome: 'ANSWERED',
      answer: '根据上传的报错截图与官方公共向量库比对，该 403 来自跨租户公共库写保护围栏。',
      model: 'vision-main',
      searchMode: 'HYBRID',
      multimodalUsed: true,
      embeddingMs: 25,
      searchMs: 9,
      generateMs: 420,
      authorizedDocCount: 16,
      citations: [
        {
          chunkId: 'c-pub-9',
          chunkIndex: 0,
          documentId: 'd-pub-9',
          kbId: 'kb-public-1',
          kbName: '星垣官方公共能力向量库',
          kbScope: 'PLATFORM_PUBLIC',
          officialPublic: true,
          title: '多租户安全边界手册',
          fileName: 'tenant-fence.pdf',
          sourceType: 'FILE',
          folderId: null,
          folderName: '根目录',
          categoryId: null,
          categoryName: '',
          modality: 'IMAGE',
          pageNo: 2,
          headingPath: '2.1 写围栏',
          assetId: 'asset-902',
          assetUrl: '/api/v1/yuheng/admin/workspace/assets/asset-902/content?kbId=kb-public-1',
          excerpt: '非 control 租户对 PLATFORM_PUBLIC 库执行写操作将返回 403',
          contentHash: 'c'.repeat(64),
          score: 0.965,
          vectorScore: 0.912,
          ftsScore: 0.701,
          keywordMatched: true,
        },
      ],
    })

    const {container} = wrap(<AssistantWorkspacePage />)
    await screen.findByText(/联合检索范围/)
    await waitFor(() => expect(workspace.listKnowledgeBases).toHaveBeenCalled())

    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement
    const screenshot = new File(['err-png'], 'error-403.png', {type: 'image/png'})
    fireEvent.change(fileInput, {target: {files: [screenshot]}})

    expect(await screen.findByText('提问附图：error-403.png')).toBeInTheDocument()
    const textarea = screen.getByPlaceholderText(/输入问题/)
    fireEvent.change(textarea, {target: {value: '为什么这里会触发 403？'}})
    fireEvent.click(screen.getByText('发送提问'))

    await waitFor(() => {
      expect(workspace.answerMultimodal).toHaveBeenCalledWith(expect.objectContaining({
        image: screenshot,
        question: '为什么这里会触发 403？',
        kbIds: ['kb-private-1'],
        searchMode: 'HYBRID',
      }))
    })

    expect(await screen.findByText(/该 403 来自跨租户公共库写保护围栏/)).toBeInTheDocument()
    expect(screen.getByText('看图多模态推理')).toBeInTheDocument()
    expect(screen.getByText('附图: error-403.png')).toBeInTheDocument()
    expect(screen.getByText('多租户安全边界手册')).toBeInTheDocument()
    expect(workspace.fetchAssetBlob).toHaveBeenCalledWith('kb-public-1', 'asset-902', expect.anything())
  })
})
