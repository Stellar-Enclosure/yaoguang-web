import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { workspaceApi } from '../../api/workspace'
import { DashboardPage } from './DashboardPage'

function renderDashboard() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/workbench']}>
        <DashboardPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('Yaoguang DashboardPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    )
  })

  it('renders KB KPIs, scale bars, switchable donut, category ranking, and job/KB tables', async () => {
    vi.spyOn(workspaceApi, 'listKnowledgeBases').mockResolvedValue({
      items: [
        {
          id: 'kb-1',
          kbScope: 'TENANT_PRIVATE',
          name: '研发规范知识库',
          description: '',
          ownerActorId: 'u1',
          egressPolicy: 'LOCAL_ONLY',
          chatModel: 'qwen-32b',
          embeddingModel: 'bge-m3',
          embeddingSpaceId: 'space-1',
          dimensions: 1024,
          chunkStrategy: 'MARKDOWN_HEADING',
          revision: 1,
          orgId: 1,
          deptId: null,
          visibility: 'PUBLIC_TENANT',
          myRole: 'MANAGER',
          effectiveRole: 'MANAGER',
          documentCount: 42,
          chunkCount: 1280,
          folderCount: 6,
          assetCount: 14,
          createdAt: '2026-12-01T00:00:00Z',
          updatedAt: '2026-12-18T00:00:00Z',
        },
        {
          id: 'kb-2',
          kbScope: 'PLATFORM_PUBLIC',
          officialPublic: true,
          name: '平台公共帮助文档',
          description: '',
          ownerActorId: 'u1',
          egressPolicy: 'LOCAL_ONLY',
          chatModel: 'qwen-32b',
          embeddingModel: 'bge-m3',
          embeddingSpaceId: 'space-1',
          dimensions: 1024,
          chunkStrategy: 'RECURSIVE',
          revision: 1,
          orgId: null,
          deptId: null,
          visibility: 'RESTRICTED',
          myRole: 'READER',
          effectiveRole: 'READER',
          documentCount: 18,
          chunkCount: 540,
          folderCount: 3,
          assetCount: 4,
          createdAt: '2026-12-02T00:00:00Z',
          updatedAt: '2026-12-17T00:00:00Z',
        },
      ],
      total: 2,
    })
    vi.spyOn(workspaceApi, 'listCategories').mockResolvedValue({
      items: [
        {
          id: 'cat-1',
          parentId: null,
          treePath: '/cat-1',
          code: 'ARCH',
          name: '架构规范',
          description: '',
          sortOrder: 1,
          status: 'ACTIVE',
          orgId: null,
          deptId: null,
          documentCount: 25,
          canEdit: true,
          createdAt: '2026-12-01T00:00:00Z',
        },
      ],
      total: 1,
    })
    vi.spyOn(workspaceApi, 'listGlobalJobs').mockResolvedValue({
      items: [
        {
          id: 'job-1',
          kbId: 'kb-1',
          kbName: '研发规范知识库',
          type: 'INDEX',
          resourceId: 'doc-1',
          status: 'SUCCEEDED',
          stage: 'EMBEDDING',
          attempt: 1,
          errorCode: '',
          retryOfJobId: null,
          revision: 1,
          createdAt: '2026-12-18T01:00:00Z',
          updatedAt: '2026-12-18T01:01:00Z',
        },
      ],
      page: 1,
      size: 100,
      total: 1,
    })
    vi.spyOn(workspaceApi, 'models').mockResolvedValue({
      items: [{ modelKey: 'qwen-32b', kind: 'CHAT' }],
    })

    renderDashboard()

    await waitFor(() => {
      expect(screen.getByTestId('yaoguang-dashboard-page')).toBeInTheDocument()
      expect(screen.getAllByText('研发规范知识库').length).toBeGreaterThan(0)
    })
    expect(screen.getByText('架构规范')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /知识与索引结构分布/ })).toBeInTheDocument()

    // Switch donut dimension to chunking strategy
    fireEvent.click(screen.getByText('分片策略'))
    await waitFor(() => {
      expect(screen.getByText('MARKDOWN_HEADING')).toBeInTheDocument()
    })
  })

  it('renders error alert when KB listing fails', async () => {
    vi.spyOn(workspaceApi, 'listKnowledgeBases').mockRejectedValue(new Error('Workspace unavailable'))
    vi.spyOn(workspaceApi, 'listCategories').mockResolvedValue({ items: [], total: 0 })
    vi.spyOn(workspaceApi, 'listGlobalJobs').mockResolvedValue({ items: [], page: 1, size: 100, total: 0 })
    vi.spyOn(workspaceApi, 'models').mockResolvedValue({ items: [] })

    renderDashboard()

    await waitFor(() => {
      expect(screen.getByText(/知识库总览报表加载失败/)).toBeInTheDocument()
    })
  })
})
