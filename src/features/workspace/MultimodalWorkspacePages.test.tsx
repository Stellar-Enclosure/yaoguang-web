vi.mock('../../permissions/FieldCatalog', () => ({
  useWritableFields: () => true,
  useUploadFieldsWritable: () => true,
}))
import {QueryClient, QueryClientProvider} from '@tanstack/react-query'
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react'
import {MemoryRouter} from 'react-router-dom'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import type {WorkspaceKnowledgeBase} from '../../api/workspace'
import {CapabilityProvider} from '../../app/capabilities'
import {authorizationFixture} from '../../test/permissionFixtures'
import {KnowledgeBasesPage} from '../knowledge/KnowledgeBasesPage'
import {AssistantWorkspacePage} from './AssistantWorkspacePage'
import {RetrievalLabPage} from './RetrievalLabPage'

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
    expect(screen.getByText('Cross-Encoder 已精排')).toBeInTheDocument()
    expect(screen.getByText('星垣平台多模态检索规范')).toBeInTheDocument()
    expect(screen.getByText('P.5')).toBeInTheDocument()
    expect(workspace.fetchAssetBlob).toHaveBeenCalledWith('kb-public-1', 'asset-501', expect.anything())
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
