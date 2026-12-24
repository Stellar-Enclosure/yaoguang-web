import {QueryClient, QueryClientProvider} from '@tanstack/react-query'
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react'
import {MemoryRouter} from 'react-router-dom'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import {
  LOCALE_CHANGE_EVENT,
  LOCALE_STORAGE_KEY,
  resetYaoguangI18nForTest,
  useYaoguangLocale,
  useYaoguangPageI18n,
  type TianshuLocaleHost,
} from './tianshuI18n'
import {buildYaoguangCatalogPages} from '../workbench/routes'
import {CategoriesPage} from '../features/workspace/CategoriesPage'
import {RagRerankControl} from '../features/workspace/RagRerankControl'
import {GlobalJobsPage} from '../features/workspace/GlobalJobsPage'

const workspaceMocks = vi.hoisted(() => ({
  listCategories: vi.fn(),
  listKnowledgeBases: vi.fn(),
  listGlobalJobs: vi.fn(),
}))

vi.mock('../api/workspace', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('../api/workspace')
  return {
    ...actual,
    workspaceApi: {
      ...(actual.workspaceApi as Record<string, unknown>),
      listCategories: workspaceMocks.listCategories,
      listKnowledgeBases: workspaceMocks.listKnowledgeBases,
      listGlobalJobs: workspaceMocks.listGlobalJobs,
    },
  }
})

const TEST_FALLBACK = {
  'zh-CN': {
    title: '测试标题',
    greeting: '你好，{name}',
    refresh: '刷新',
  },
  'en-US': {
    title: 'Test Title',
    greeting: 'Hello, {name}',
    refresh: 'Refresh',
  },
} as const

function I18nProbe({pageCode = 'probe_page'}: {readonly pageCode?: string}) {
  const {locale, isEn, toggleLocale} = useYaoguangLocale()
  const {t} = useYaoguangPageI18n(pageCode, TEST_FALLBACK)
  return (
    <div>
      <span data-testid="locale">{locale}</span>
      <span data-testid="is-en">{String(isEn)}</span>
      <span data-testid="title">{t('title')}</span>
      <span data-testid="greeting">{t('greeting', {name: 'Yaoguang'})}</span>
      <span data-testid="refresh">{t('refresh')}</span>
      <button type="button" onClick={toggleLocale}>Toggle</button>
    </div>
  )
}

interface TestWujieWindow extends Window {
  $wujie?: {
    props?: {
      tianshuLocaleHost?: TianshuLocaleHost
    }
  }
}

const storageMap = new Map<string, string>()
const mockLocalStorage: Storage = {
  getItem: (key: string) => storageMap.get(key) ?? null,
  setItem: (key: string, value: string) => { storageMap.set(key, value) },
  removeItem: (key: string) => { storageMap.delete(key) },
  clear: () => { storageMap.clear() },
  key: (index: number) => Array.from(storageMap.keys())[index] ?? null,
  get length() { return storageMap.size },
}

beforeEach(() => {
  storageMap.clear()
  vi.stubGlobal('localStorage', mockLocalStorage)
  delete (window as TestWujieWindow).$wujie
  resetYaoguangI18nForTest()
  workspaceMocks.listCategories.mockReset().mockResolvedValue({items: [], total: 0})
  workspaceMocks.listKnowledgeBases.mockReset().mockResolvedValue({items: [], total: 0})
  workspaceMocks.listGlobalJobs.mockReset().mockResolvedValue({items: [], total: 0})
  vi.stubGlobal('matchMedia', vi.fn().mockImplementation(() => ({
    matches: false,
    media: '',
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })))
})

afterEach(() => {
  cleanup()
  storageMap.clear()
  delete (window as TestWujieWindow).$wujie
  resetYaoguangI18nForTest()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('tianshuI18n runtime integration', () => {
  it('defaults to zh-CN, switches via toggleLocale and stellar:locale-change, and persists to localStorage', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      Response.json({success: true, code: 200, data: {pages: {}, elements: {}}}),
    )
    vi.stubGlobal('fetch', fetcher)

    render(<I18nProbe />)
    expect(screen.getByTestId('locale')).toHaveTextContent('zh-CN')
    expect(screen.getByTestId('title')).toHaveTextContent('测试标题')
    expect(screen.getByTestId('greeting')).toHaveTextContent('你好，Yaoguang')

    fireEvent.click(screen.getByRole('button', {name: 'Toggle'}))

    expect(screen.getByTestId('locale')).toHaveTextContent('en-US')
    expect(screen.getByTestId('is-en')).toHaveTextContent('true')
    expect(screen.getByTestId('title')).toHaveTextContent('Test Title')
    expect(screen.getByTestId('greeting')).toHaveTextContent('Hello, Yaoguang')
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('en-US')

    act(() => {
      window.dispatchEvent(new CustomEvent(LOCALE_CHANGE_EVENT, {detail: 'zh-CN'}))
    })
    expect(screen.getByTestId('locale')).toHaveTextContent('zh-CN')
    expect(screen.getByTestId('title')).toHaveTextContent('测试标题')
  })

  it('connects window.$wujie.props.tianshuLocaleHost and responds to Portal changeLocale calls', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockRejectedValue(new Error('offline')))

    let hostChangeLocale: ((locale: string) => Promise<boolean>) | undefined
    const disconnect = vi.fn()
    ;(window as TestWujieWindow).$wujie = {
      props: {
        tianshuLocaleHost: {
          getPreferredLocale: () => 'en-US',
          connect: (conn) => {
            hostChangeLocale = conn.changeLocale
            return disconnect
          },
        },
      },
    }

    const view = render(<I18nProbe />)
    expect(screen.getByTestId('locale')).toHaveTextContent('en-US')
    expect(screen.getByTestId('title')).toHaveTextContent('Test Title')
    expect(hostChangeLocale).toBeDefined()

    await act(async () => {
      const ok = await hostChangeLocale!('zh-CN')
      expect(ok).toBe(true)
    })

    expect(screen.getByTestId('locale')).toHaveTextContent('zh-CN')
    expect(screen.getByTestId('title')).toHaveTextContent('测试标题')

    view.unmount()
    expect(disconnect).toHaveBeenCalledTimes(1)
  })

  it('preserves the rerank action when the common dictionary also has an enabled key', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockResolvedValue(Response.json({
      success: true, code: 200, data: {pages: {common: {enabled: '启用', mode: '模式', auto: '自动'},
        rag_rerank: {title: '精排词典已加载'}}, elements: {}},
    })))
    render(<>
      <I18nProbe pageCode="rag_rerank" />
      <RagRerankControl mode="AUTO" enabled onEnabledChange={vi.fn()} onModeChange={vi.fn()} />
    </>)
    await screen.findByText('精排词典已加载')
    expect(screen.getByRole('switch', {name: '启用精排'})).toBeChecked()
    expect(screen.getByRole('combobox', {name: '精排策略'})).toBeInTheDocument()
    expect(screen.getByText('AUTO（按知识库策略）')).toBeInTheDocument()
  })

  it('fetches Tianshu v2 runtime overrides in one call with 30s in-memory cache and graceful fallback', async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en-US')
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      Response.json({
        success: true,
        code: 200,
        data: {
          locale: 'en-US',
          defaultLocale: 'zh-CN',
          pages: {
            common: {refresh: 'Reload Now'},
            probe_page: {title: 'Remote Override Title'},
          },
          elements: {},
        },
      }),
    )
    vi.stubGlobal('fetch', fetcher)

    const first = render(<I18nProbe pageCode="probe_page" />)
    // Renders local fallback immediately without blocking
    expect(screen.getByTestId('title')).toHaveTextContent('Test Title')

    await waitFor(() => {
      expect(screen.getByTestId('title')).toHaveTextContent('Remote Override Title')
    })
    expect(screen.getByTestId('refresh')).toHaveTextContent('Reload Now')

    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(fetcher.mock.calls[0]![0]).toBe(
      '/tianshu/api/v1/tianshu/i18n/runtime/pages?pageCodes=common%2Cprobe_page&locale=en-US&appCode=yaoguang',
    )

    // Re-mounting within 30s hits the in-memory cache without another network call
    first.unmount()
    render(<I18nProbe pageCode="probe_page" />)
    expect(screen.getByTestId('title')).toHaveTextContent('Remote Override Title')
    expect(fetcher).toHaveBeenCalledTimes(1)
  })

  it('builds localized workbench catalog pages for both zh-CN and en-US', () => {
    const checker = {allows: () => true}
    const zhPages = buildYaoguangCatalogPages(checker, 'zh-CN')
    const enPages = buildYaoguangCatalogPages(checker, 'en-US')

    expect(zhPages.map((p) => p.label)).toContain('知识库工作区')
    expect(zhPages.map((p) => p.groupLabel)).toContain('知识管理')
    expect(enPages.map((p) => p.label)).toEqual([
      'Knowledge Overview',
      'Knowledge Bases',
      'Categories',
      'Enterprise Wiki',
      'Knowledge Graph',
      'Knowledge Assistant',
      'Retrieval Lab',
      'Indexing Jobs',
      'Datasources',
      'Data Catalog',
      'Datasets',
      'Metric Library',
      'Business Glossary',
      'Ask Data',
      'Ask Evaluation',
      'Query Audit',
    ])
    expect(enPages.map((p) => p.groupLabel)).toContain('Knowledge Management')
    expect(enPages.map((p) => p.groupLabel)).toContain('Retrieval & Q&A')
    expect(enPages.map((p) => p.groupLabel)).toContain('Operations')
    expect(enPages.map((p) => p.groupLabel)).toContain('Data Assets')
    expect(enPages.map((p) => p.groupLabel)).toContain('Semantic Metrics')
    expect(enPages.map((p) => p.groupLabel)).toContain('Intelligent Data Q&A')
  })

  it('renders CategoriesPage and GlobalJobsPage in English when locale is en-US', async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'en-US')
    vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockRejectedValue(new Error('offline')))

    const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}}})
    const first = render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <CategoriesPage />
        </MemoryRouter>
      </QueryClientProvider>,
    )

    expect(await screen.findByText('Categories')).toBeInTheDocument()
    expect(screen.getByRole('button', {name: /New Category/})).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Category name or code')).toBeInTheDocument()
    first.unmount()

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <GlobalJobsPage />
        </MemoryRouter>
      </QueryClientProvider>,
    )
    expect(await screen.findByText('Indexing Jobs')).toBeInTheDocument()
    expect((await screen.findAllByText('Job ID')).length).toBeGreaterThan(0)
    expect(screen.getAllByText('Knowledge Base').length).toBeGreaterThan(0)
  })
})
