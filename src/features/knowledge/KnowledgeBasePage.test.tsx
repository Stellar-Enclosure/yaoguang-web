vi.mock('../../permissions/FieldCatalog', () => ({useWritableFields: () => true, useUploadFieldsWritable: () => true}))
import {authorizationFixture} from '../../test/permissionFixtures'
import {QueryClient, QueryClientProvider} from '@tanstack/react-query'
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react'
import {MemoryRouter, Route, Routes} from 'react-router-dom'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import type {WorkspaceChunk, WorkspaceDocument, WorkspaceFolder, WorkspaceKnowledgeBase} from '../../api/workspace'
import {CapabilityProvider} from '../../app/capabilities'
import {KnowledgeBasePage} from './KnowledgeBasePage'

const KB_ID = '71001'
vi.setConfig({testTimeout: 20_000, hookTimeout: 20_000})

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

const knowledge = vi.hoisted(() => ({
  knowledgeBases: vi.fn(),
  knowledgeBase: vi.fn(),
  createKnowledgeBase: vi.fn(),
  replaceKnowledgeBase: vi.fn(),
  members: vi.fn(),
  replaceMembers: vi.fn(),
  documents: vi.fn(),
  uploadDocument: vi.fn(),
  documentRevision: vi.fn(),
  deleteDocument: vi.fn(),
  createReindexJob: vi.fn(),
  job: vi.fn(),
  jobs: vi.fn(),
  retryJob: vi.fn(),
  createAnswer: vi.fn(),
}))

const wiki = vi.hoisted(() => ({
  pages: vi.fn(),
  page: vi.fn(),
  graph: vi.fn(),
  replaceDraft: vi.fn(),
  publish: vi.fn(),
  unpublish: vi.fn(),
  createGenerationJob: vi.fn(),
}))

vi.mock('../../api/workspace', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('../../api/workspace')
  return {...actual, workspaceApi: workspace}
})

vi.mock('../../api/knowledge', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('../../api/knowledge')
  return {...actual, knowledgeApi: knowledge}
})

vi.mock('../../api/wiki', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('../../api/wiki')
  return {...actual, wikiApi: wiki}
})

const kbFixture = (overrides: Partial<WorkspaceKnowledgeBase> = {}): WorkspaceKnowledgeBase => ({
  id: KB_ID,
  tenantId: '229667689788309501',
  kbScope: 'TENANT_PRIVATE',
  officialPublic: false,
  readOnly: false,
  name: '企业运维多模态知识库',
  description: '运维与架构图文手册集合',
  ownerActorId: 'test1-admin',
  egressPolicy: 'LOCAL_ONLY',
  chatModel: 'chat-main',
  visionModel: 'vision-main',
  embeddingModel: 'bge-m3',
  embeddingSpaceId: 'bge-m3:1024',
  dimensions: 1024,
  chunkStrategy: 'AUTO',
  chunkSize: 800,
  chunkOverlap: 120,
  revision: 2,
  orgId: 10,
  deptId: 20,
  visibility: 'PRIVATE',
  myRole: 'EDITOR',
  effectiveRole: 'EDITOR',
  documentCount: 1,
  chunkCount: 2,
  folderCount: 1,
  assetCount: 1,
  createdAt: '2026-12-15T00:00:00Z',
  updatedAt: '2026-12-15T00:00:00Z',
  ...overrides,
})

const folderFixture = (overrides: Partial<WorkspaceFolder> = {}): WorkspaceFolder => ({
  id: '81001',
  kbId: KB_ID,
  parentId: null,
  treePath: '/81001/',
  name: '核心架构图集',
  sortOrder: 10,
  accessMode: 'INHERIT',
  orgId: 10,
  deptId: 20,
  effectiveRole: 'EDITOR',
  documentCount: 1,
  ...overrides,
})

const documentFixture = (overrides: Partial<WorkspaceDocument> = {}): WorkspaceDocument => ({
  id: '74001',
  kbId: KB_ID,
  kbScope: 'TENANT_PRIVATE',
  fileName: '系统架构规范.pdf',
  title: '系统架构规范',
  sourceType: 'FILE',
  folderId: '81001',
  folderName: '核心架构图集',
  categoryId: null,
  categoryName: '',
  tags: ['架构'],
  ragEnabled: true,
  accessMode: 'INHERIT',
  orgId: 10,
  deptId: 20,
  assetCount: 1,
  chunkStrategy: 'AUTO',
  activeRevisionId: '75001',
  latestJobId: '78001',
  jobStage: 'DONE',
  revision: 5,
  status: 'READY',
  chunkCount: 2,
  effectiveRole: 'EDITOR',
  createUserId: 'test1-admin',
  createdAt: '2026-12-15T00:00:00Z',
  updatedAt: '2026-12-15T00:01:00Z',
  ...overrides,
})

const chunkFixture = (overrides: Partial<WorkspaceChunk> = {}): WorkspaceChunk => ({
  id: '91001',
  chunkIndex: 0,
  modality: 'IMAGE',
  pageNo: 3,
  headingPath: '第3页图片',
  assetId: '99001',
  assetUrl: `/api/v1/yuheng/admin/workspace/assets/99001/content?kbId=${KB_ID}`,
  ocrText: 'Gateway -> Yaoguang -> CNPG pgvector',
  visualSummary: '展示瑶光多租户混合检索调用拓扑图',
  content: '【图片资产】arch.png | 第 3 页\n视觉摘要: 展示瑶光多租户混合检索调用拓扑图',
  charCount: 48,
  contentHash: 'a'.repeat(64),
  embeddingSpaceId: 'bge-m3:1024',
  dimensions: 1024,
  createdAt: '2026-12-15T00:01:00Z',
  ...overrides,
})

const renderPage = (entry = `/knowledge/${KB_ID}`) => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {retry: false},
      mutations: {retry: false},
    },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <CapabilityProvider>
        <MemoryRouter initialEntries={[entry]}>
          <Routes>
            <Route path="/knowledge/:kbId" element={<KnowledgeBasePage />} />
          </Routes>
        </MemoryRouter>
      </CapabilityProvider>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  mockState.authorization = authorizationFixture('yaoguang', ['yuheng:knowledge:read', 'yuheng:knowledge:write'])
  Object.values(workspace).forEach((fn) => fn.mockReset())
  Object.values(knowledge).forEach((fn) => fn.mockReset())
  Object.values(wiki).forEach((fn) => fn.mockReset())

  workspace.getKnowledgeBase.mockResolvedValue(kbFixture())
  workspace.listFolders.mockResolvedValue({items: [folderFixture()], total: 1})
  workspace.listCategories.mockResolvedValue({items: [], total: 0})
  workspace.listDocuments.mockResolvedValue({items: [documentFixture()], page: 1, size: 50, total: 1})
  workspace.listDocumentChunks.mockResolvedValue({items: [chunkFixture()], page: 1, size: 100, total: 1})
  workspace.uploadFileDocument.mockResolvedValue({
    documentId: '74002',
    revisionId: '75002',
    jobId: '78002',
    status: 'QUEUED',
  })
  workspace.fetchAssetBlob.mockResolvedValue(new Blob(['img'], {type: 'image/png'}))
  wiki.pages.mockResolvedValue({items: [], page: 1, size: 20, total: 0})
  knowledge.members.mockResolvedValue({members: [], revision: 1})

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

describe('KnowledgeBasePage multi-tenant & multimodal workspace', () => {
  it('renders tenant-private KB workspace with folder tree, multimodal asset count, and 5 tabs', async () => {
    renderPage()

    expect(await screen.findByText('企业运维多模态知识库')).toBeInTheDocument()
    expect(screen.getByText('本租户私有库')).toBeInTheDocument()
    expect(screen.getByText('我的角色：EDITOR')).toBeInTheDocument()
    expect(screen.getByText('视觉：vision-main')).toBeInTheDocument()
    expect(await screen.findByText('系统架构规范')).toBeInTheDocument()
    expect(screen.getByText('1 图')).toBeInTheDocument()

    for (const label of ['知识目录与内容', 'Wiki 主题', '知识问答', '处理任务', '知识库设置']) {
      expect(screen.getByRole('tab', {name: label})).toBeInTheDocument()
    }
  })

  it('enforces read-only UI when a non-control tenant browses an official PLATFORM_PUBLIC vector KB', async () => {
    workspace.getKnowledgeBase.mockResolvedValue(kbFixture({
      kbScope: 'PLATFORM_PUBLIC',
      officialPublic: true,
      readOnly: true,
      myRole: 'READER',
      effectiveRole: 'READER',
      name: '星垣官方公共能力向量库',
    }))
    workspace.listDocuments.mockResolvedValue({
      items: [documentFixture({kbScope: 'PLATFORM_PUBLIC', effectiveRole: 'READER'})],
      page: 1,
      size: 50,
      total: 1,
    })

    renderPage()

    expect(await screen.findByText('官方公共能力向量库（只读模式）')).toBeInTheDocument()
    expect(screen.getByText('官方公共库 (control)')).toBeInTheDocument()
    expect(screen.queryByText('上传文件 / 图片')).toBeNull()
    expect(screen.queryByText('在线填写知识')).toBeNull()
    expect(screen.queryByText('知识库数据权限')).toBeNull()
    expect(screen.queryByRole('tab', {name: '处理任务'})).toBeNull()
  })

  it('opens multimodal chunk drawer showing modality, page number, and OCR/visual summary', async () => {
    renderPage()
    await screen.findByText('系统架构规范')

    fireEvent.click(screen.getByText('分块与多模态'))

    await waitFor(() => {
      expect(workspace.listDocumentChunks).toHaveBeenCalledWith(KB_ID, '74001', 1, 100, expect.anything())
    })
    expect(await screen.findByText('图片视觉')).toBeInTheDocument()
    expect(screen.getByText('第 3 页')).toBeInTheDocument()
    expect(screen.getByText(/展示瑶光多租户混合检索调用拓扑图/)).toBeInTheDocument()
  })
})
