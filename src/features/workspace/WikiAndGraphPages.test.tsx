import {QueryClient, QueryClientProvider} from '@tanstack/react-query'
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react'
import {MemoryRouter} from 'react-router-dom'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import type {WorkspaceKnowledgeBase} from '../../api/workspace'
import {KnowledgeGraphPage} from './KnowledgeGraphPage'
import {WikiCenterPage} from './WikiCenterPage'

const workspace = vi.hoisted(() => ({
  listKnowledgeBases: vi.fn(),
  listCategories: vi.fn(),
  createManualWikiPage: vi.fn(),
}))

const wiki = vi.hoisted(() => ({
  pages: vi.fn(),
  graph: vi.fn(),
}))

vi.mock('../../api/workspace', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('../../api/workspace')
  return {...actual, workspaceApi: {...(actual.workspaceApi as Record<string, unknown>), ...workspace}}
})

vi.mock('../../api/wiki', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('../../api/wiki')
  return {...actual, wikiApi: {...(actual.wikiApi as Record<string, unknown>), ...wiki}}
})

const kbFixture = (overrides: Partial<WorkspaceKnowledgeBase> = {}): WorkspaceKnowledgeBase => ({
  id: '127064617314279424',
  tenantId: '119667689788309504',
  kbScope: 'TENANT_PRIVATE',
  officialPublic: false,
  readOnly: false,
  name: '星垣架构规范库',
  description: '企业级研发架构文档',
  ownerActorId: 'stellar-admin',
  egressPolicy: 'LOCAL_ONLY',
  chatModel: 'chat-main',
  visionModel: null,
  embeddingModel: 'bge-m3',
  embeddingSpaceId: 'bge-m3:1024',
  dimensions: 1024,
  chunkStrategy: 'AUTO',
  chunkSize: 800,
  chunkOverlap: 120,
  revision: 1,
  orgId: 101,
  deptId: 101,
  visibility: 'PRIVATE',
  myRole: 'OWNER',
  effectiveRole: 'MANAGER',
  documentCount: 3,
  chunkCount: 12,
  folderCount: 1,
  assetCount: 0,
  createdAt: '2026-12-19T00:00:00Z',
  updatedAt: '2026-12-19T00:00:00Z',
  ...overrides,
})

const wrap = (node: React.ReactNode, initialEntries = ['/']) => {
  const queryClient = new QueryClient({
    defaultOptions: {queries: {retry: false}, mutations: {retry: false}},
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={initialEntries}>{node}</MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  workspace.listKnowledgeBases.mockReset()
  workspace.listCategories.mockReset().mockResolvedValue({items: [], total: 0})
  workspace.createManualWikiPage.mockReset()
  wiki.pages.mockReset()
  wiki.graph.mockReset()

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

describe('Separated Enterprise Wiki and Knowledge Graph Pages', () => {
  it('requests includeDraft=false and disables Wiki creation on read-only official public KBs', async () => {
    workspace.listKnowledgeBases.mockResolvedValue({
      items: [kbFixture({id: 'kb-pub', kbScope: 'PLATFORM_PUBLIC', officialPublic: true, readOnly: true, myRole: 'READER', effectiveRole: 'READER', name: '官方公共库'})],
      total: 1,
    })
    wiki.pages.mockResolvedValue({items: [], page: 1, size: 20, total: 0})

    wrap(<WikiCenterPage />)

    await waitFor(() => {
      expect(wiki.pages).toHaveBeenCalledWith('kb-pub', {includeDraft: false, search: undefined}, expect.anything())
    })
    expect(screen.getByRole('button', {name: /新建 Wiki/})).toBeDisabled()
    expect(screen.getByRole('button', {name: /查看知识图谱/})).toBeEnabled()
  })

  it('requests includeDraft=true on editable KBs without embedding a graph tab', async () => {
    workspace.listKnowledgeBases.mockResolvedValue({
      items: [kbFixture()],
      total: 1,
    })
    wiki.pages.mockResolvedValue({
      items: [
        {
          id: 'p-1',
          kbId: '127064617314279424',
          slug: 'arch-overview',
          title: '系统架构总览',
          draftRevisionId: null,
          publishedRevisionId: 'r-1',
          publicationStatus: 'PUBLISHED',
          reviewStatus: 'NOT_REQUIRED',
          publicationPolicySnapshot: 'DIRECT',
          publicationVersion: 1,
          publicationErrorCode: null,
          contentRevisionId: 'r-1',
          markdown: '# 架构',
          tags: [],
          links: [],
          sources: [],
          stale: false,
          revision: 1,
        },
      ],
      page: 1,
      size: 20,
      total: 1,
    })

    wrap(<WikiCenterPage />)

    expect(await screen.findByText('系统架构总览')).toBeInTheDocument()
    expect(wiki.pages).toHaveBeenCalledWith('127064617314279424', {includeDraft: true, search: undefined}, expect.anything())
    expect(screen.queryByRole('tab', {name: /知识双链图谱/})).toBeNull()
  })

  it('renders dedicated KnowledgeGraphPage with interactive SVG nodes, edges, and node inspector', async () => {
    workspace.listKnowledgeBases.mockResolvedValue({
      items: [kbFixture()],
      total: 1,
    })
    wiki.graph.mockResolvedValue({
      nodes: [
        {id: 'p-1', title: '系统架构总览'},
        {id: 'p-2', title: '多租户权限设计'},
      ],
      edges: [{source: 'p-1', target: 'p-2'}],
      truncated: false,
    })

    wrap(<KnowledgeGraphPage />)

    expect(await screen.findByText('节点 2 · 关联 1')).toBeInTheDocument()
    expect(screen.getByText('全部已发布节点 (2)')).toBeInTheDocument()

    // Select node from directory to inspect outgoing/incoming links
    const nodeButtons = screen.getAllByText('系统架构总览')
    fireEvent.click(nodeButtons[nodeButtons.length - 1]!)

    expect(await screen.findByText('节点详情')).toBeInTheDocument()
    expect(screen.getByText('出链引用 (1)')).toBeInTheDocument()
    expect(screen.getByRole('button', {name: /打开 Wiki 页面/})).toBeInTheDocument()
  })
})
