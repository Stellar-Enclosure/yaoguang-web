import {QueryClient, QueryClientProvider} from '@tanstack/react-query'
import {cleanup, render, screen, waitFor} from '@testing-library/react'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import {AuthProvider, useAuth} from './AuthContext'
import {createWorkspaceTransport, isTianquanSessionActive, setTianquanSessionActive} from './authTransport'
import {TIANQUAN_SESSION_ISSUER, TIANQUAN_TOKEN_KEY, type StellarTianquanAuthBridge} from './tianquanSession'
import {apiRequest} from '../api/client'
import {FieldCatalogProvider} from '../permissions/FieldCatalog'
import {App} from '../app/App'
import type {AppCatalogUpdate, WorkbenchHost, WorkbenchPort} from '@stellar-enclosure/stellar-enclosure-web-shared'

const Probe = () => {
  const auth = useAuth()
  return (
    <div>
      <p data-testid="user">{auth.authorization?.user.id ?? 'none'}</p>
      <p data-testid="issuer">{auth.authorization?.snapshot.issuer ?? 'none'}</p>
      <p data-testid="grants">{auth.authorization?.snapshot.permissionCodes.join(',')}</p>
    </div>
  )
}

const storage = new Map<string, string>()
const mockLocalStorage = {
  getItem: (key: string) => storage.get(key) ?? null,
  setItem: (key: string, value: string) => { storage.set(key, value) },
  removeItem: (key: string) => { storage.delete(key) },
  clear: () => { storage.clear() },
  key: (index: number) => Array.from(storage.keys())[index] ?? null,
  get length() { return storage.size },
}

beforeEach(() => {
  storage.clear()
  vi.stubGlobal('localStorage', mockLocalStorage)
  setTianquanSessionActive(false)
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
  delete (window as Window & {__STELLAR_TIANQUAN_AUTH__?: StellarTianquanAuthBridge}).__STELLAR_TIANQUAN_AUTH__
  cleanup()
  storage.clear()
  setTianquanSessionActive(false)
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('Yaoguang Tianquan session bridge', () => {
  it('gets the current host grant before a workspace request and never replays a denied mutation', async () => {
    const ensureFreshAccessToken = vi.fn().mockResolvedValue('fresh-test-grant')
    ;(window as Window & {__STELLAR_TIANQUAN_AUTH__?: StellarTianquanAuthBridge}).__STELLAR_TIANQUAN_AUTH__ = {
      getAccessToken: () => 'expired-test-grant', ensureFreshAccessToken, getTenantCode: () => 'test1',
    }
    setTianquanSessionActive(true)
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response('{}', {status: 401}))
    const controller = new AbortController()
    await expect(createWorkspaceTransport('yaoguang', fetcher).request('/api/v1/yuheng/admin/workspace/retrieve', {
      method: 'POST', signal: controller.signal,
    })).rejects.toMatchObject({status: 401})
    expect(ensureFreshAccessToken).toHaveBeenCalledWith(controller.signal)
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(new Headers(fetcher.mock.calls[0][1]?.headers).get('Authorization')).toBe('Bearer fresh-test-grant')
  })

  it('bootstraps from stellar.tianquan.access_token, skips field-catalog, and sends Bearer token on API calls', async () => {
    localStorage.setItem(TIANQUAN_TOKEN_KEY, 'tq_test_yaoguang_token')
    vi.stubEnv('VITE_BASE_PATH', '/yaoguang/')

    const fetcher = vi.fn<typeof fetch>(async (input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
      if (url === '/tianquan/api/v1/tianquan/me/permissions') {
        return Response.json({
          success: true,
          code: 200,
          data: {
            tenantId: 1,
            tenantCode: 'control',
            superAdmin: true,
            userId: 1001,
            username: 'stellar-tester',
            realName: 'Stellar Tester',
            subscribedApps: ['yaoguang'],
          },
        })
      }
      if (url === '/tianquan/api/v1/tianquan/me/data-scope?appCode=yaoguang') {
        return Response.json({success: true, data: {tenantId: 1, username: 'stellar-tester',
          pageCodes: ['yaoguang.page.knowledge'], actionCodes: []}})
      }
      if (url === '/yaoguang/api/v1/yuheng/admin/knowledge-bases') {
        return Response.json({items: [], total: 0})
      }
      throw new Error(`Unexpected fetch URL: ${url}`)
    })
    vi.stubGlobal('fetch', fetcher)

    const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}}})
    render(
      <QueryClientProvider client={queryClient}>
        <AuthProvider resource="yaoguang">
          <FieldCatalogProvider>
            <Probe />
          </FieldCatalogProvider>
        </AuthProvider>
      </QueryClientProvider>,
    )

    await waitFor(() => {
      expect(screen.getByTestId('user')).toHaveTextContent('stellar-tester')
    })
    expect(screen.getByTestId('issuer')).toHaveTextContent(TIANQUAN_SESSION_ISSUER)
    expect(isTianquanSessionActive()).toBe(true)
    expect(screen.getByTestId('grants')).toHaveTextContent(/^yaoguang\.page\.knowledge$/)

    const result = await apiRequest<{items: unknown[]; total: number}>('/api/v1/yuheng/admin/knowledge-bases')
    expect(result).toEqual({items: [], total: 0})

    const apiCall = fetcher.mock.calls.find(([url]) => url === '/yaoguang/api/v1/yuheng/admin/knowledge-bases')
    expect(apiCall).toBeDefined()
    expect(new Headers(apiCall![1]?.headers).get('Authorization')).toBe('Bearer tq_test_yaoguang_token')
    expect(fetcher.mock.calls.some(([url]) => String(url).includes('field-catalog'))).toBe(false)
  })

  it('renders analytics report directly on /workbench presentation inside Portal EmbeddedWorkbench', async () => {
    localStorage.setItem(TIANQUAN_TOKEN_KEY, 'tq_test_yaoguang_workbench')
    const fetcher = vi.fn<typeof fetch>(async (input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
      if (url === '/tianquan/api/v1/tianquan/me/permissions') {
        return Response.json({
          success: true,
          code: 200,
          data: {
            tenantId: 1,
            tenantCode: 'control',
            superAdmin: true,
            userId: 1001,
            username: 'stellar-tester',
            realName: 'Stellar Tester',
            subscribedApps: ['yaoguang'],
          },
        })
      }
      if (url === '/tianquan/api/v1/tianquan/me/data-scope?appCode=yaoguang') {
        return Response.json({success: true, data: {tenantId: 1, username: 'stellar-tester',
          pageCodes: ['yaoguang.page.dashboard', 'yaoguang.page.knowledge'], actionCodes: []}})
      }
      if (url.includes('/api/v1/yuheng/admin/workspace/knowledge-bases')) {
        return Response.json({items: [], total: 0})
      }
      if (url.includes('/api/v1/yuheng/admin/workspace/categories')) {
        return Response.json({items: [], total: 0})
      }
      if (url.includes('/api/v1/yuheng/admin/workspace/jobs')) {
        return Response.json({items: [], page: 1, size: 100, total: 0})
      }
      if (url.includes('/api/v1/yuheng/admin/workspace/models')) {
        return Response.json({items: []})
      }
      if (url.includes('/api/v1/yuheng/admin/knowledge-bases')) {
        return Response.json({items: [], total: 0})
      }
      throw new Error(`Unexpected fetch URL: ${url}`)
    })
    vi.stubGlobal('fetch', fetcher)

    let attachedPort: WorkbenchPort | undefined
    const updates: AppCatalogUpdate[] = []
    const host: WorkbenchHost = {
      attach: (port) => {
        attachedPort = port
        return {ok: true}
      },
      reportCatalog: (update) => {
        updates.push(update)
        return {ok: true}
      },
      requestNavigation: () => ({ok: true}),
    }

    render(<App workbenchHost={host} />)

    await waitFor(() => {
      expect(attachedPort).toBeDefined()
      expect(updates.some((u) => u.status === 'ready')).toBe(true)
    })

    const presentResult = await attachedPort!.present({
      mode: 'show',
      navigationId: 1,
      target: {path: '/workbench', search: ''},
      tabKey: '["yaoguang","workbench"]',
      signal: new AbortController().signal,
    })
    expect(presentResult).toEqual({ok: true})
    expect(await screen.findByTestId('yaoguang-dashboard-page')).toBeInTheDocument()
  })
})
