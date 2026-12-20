import {FieldCatalogProvider} from '../permissions/FieldCatalog'
import {QueryClient, QueryClientProvider} from '@tanstack/react-query'
import {
  bridgeFail,
  bridgeOk,
  EmbeddedWorkbench,
  type WorkbenchHost,
} from '@stellar-enclosure/stellar-enclosure-web-shared'
import {allowsSnapshotRequirement} from '@stellar-enclosure/stellar-enclosure-web-shared/permissions'
import {Button, ConfigProvider, Result} from 'antd'
import enUS from 'antd/locale/en_US'
import zhCN from 'antd/locale/zh_CN'
import {lazy, Suspense, useCallback, useEffect, useMemo, useState, type ReactNode} from 'react'
import {
  createBrowserRouter,
  createMemoryRouter,
  Link,
  Navigate,
  Outlet,
  RouterProvider,
  useNavigate,
  useParams,
} from 'react-router-dom'
import {CapabilityProvider, type Capability} from './capabilities'
import {AuthProvider, useAuth} from '../auth/AuthContext'
import {LoginPage} from '../auth/LoginPage'
import {LOGIN_CALLBACK, POPUP_CALLBACK, STANDALONE_LOGIN, workspaceOAuth} from '../auth/authTransport'
import {RequireAuth, RequireCapability} from '../auth/RouteGuards'
import {LoadingBlock} from '../components/QueryState'
import {useYaoguangLocale, useYaoguangPageI18n} from '../i18n/tianshuI18n'
import {AdminLayout} from '../layouts/AdminLayout'
import {resources} from '../permissions/resources'
import {
  buildYaoguangCatalogPages,
  canAccessYaoguangRoute,
  matchYaoguangRoute,
} from '../workbench/routes'

interface WujieWorkbenchWindow extends Window {
  $wujie?: {
    props?: {
      embedded?: boolean
      workbenchHost?: WorkbenchHost
    }
  }
}

const configuredBase: string = import.meta.env.VITE_BASE_PATH ?? '/'
if (!configuredBase.startsWith('/') || configuredBase.startsWith('//')
  || /[\\?#%]/.test(configuredBase) || Array.from(configuredBase).some((character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127) || /\/{2,}/.test(configuredBase)
  || configuredBase.split('/').some((segment) => segment === '.' || segment === '..')) {
  throw new Error('Invalid VITE_BASE_PATH')
}
const basePath = configuredBase === '/' ? '/' : configuredBase.replace(/\/?$/, '/')

const DashboardPage = lazy(() =>
  import('../features/workspace/DashboardPage').then((module) => ({default: module.DashboardPage})),
)
const KnowledgeBasesPage = lazy(() =>
  import('../features/knowledge/KnowledgeBasesPage').then((module) => ({default: module.KnowledgeBasesPage})),
)
const KnowledgeBasePage = lazy(() =>
  import('../features/knowledge/KnowledgeBasePage').then((module) => ({default: module.KnowledgeBasePage})),
)
const WikiPage = lazy(() =>
  import('../features/wiki/WikiPage').then((module) => ({default: module.WikiPage})),
)
const KnowledgeAssistantPage = lazy(() =>
  import('../features/knowledge/KnowledgeAssistantPage').then((module) => ({default: module.KnowledgeAssistantPage})),
)
const CategoriesPage = lazy(() =>
  import('../features/workspace/CategoriesPage').then((module) => ({default: module.CategoriesPage})),
)
const WikiCenterPage = lazy(() =>
  import('../features/workspace/WikiCenterPage').then((module) => ({default: module.WikiCenterPage})),
)
const KnowledgeGraphPage = lazy(() =>
  import('../features/workspace/KnowledgeGraphPage').then((module) => ({default: module.KnowledgeGraphPage})),
)
const AssistantWorkspacePage = lazy(() =>
  import('../features/workspace/AssistantWorkspacePage').then((module) => ({default: module.AssistantWorkspacePage})),
)
const RetrievalLabPage = lazy(() =>
  import('../features/workspace/RetrievalLabPage').then((module) => ({default: module.RetrievalLabPage})),
)
const GlobalJobsPage = lazy(() =>
  import('../features/workspace/GlobalJobsPage').then((module) => ({default: module.GlobalJobsPage})),
)
const DatasourcesPage = lazy(() =>
  import('../features/lakehouse/DatasourcesPage').then((module) => ({default: module.DatasourcesPage})),
)
const DataCatalogPage = lazy(() =>
  import('../features/lakehouse/DataCatalogPage').then((module) => ({default: module.DataCatalogPage})),
)
const DatasetsPage = lazy(() =>
  import('../features/lakehouse/DatasetsPage').then((module) => ({default: module.DatasetsPage})),
)
const MetricsPage = lazy(() =>
  import('../features/lakehouse/MetricsPage').then((module) => ({default: module.MetricsPage})),
)
const TermsPage = lazy(() =>
  import('../features/lakehouse/TermsPage').then((module) => ({default: module.TermsPage})),
)
const AskDataWorkspacePage = lazy(() =>
  import('../features/lakehouse/AskDataWorkspacePage').then((module) => ({default: module.AskDataWorkspacePage})),
)
const AskEvalPage = lazy(() =>
  import('../features/lakehouse/AskEvalPage').then((module) => ({default: module.AskEvalPage})),
)
const AskAuditPage = lazy(() =>
  import('../features/lakehouse/AskAuditPage').then((module) => ({default: module.AskAuditPage})),
)
const guarded = (capability: Capability, node: ReactNode) => (
  <RequireCapability capability={capability}>{node}</RequireCapability>
)
const WorkspaceAuthBoundary = () => {
  return (
    <AuthProvider resource="yaoguang">
      <FieldCatalogProvider><CapabilityProvider><Outlet /></CapabilityProvider></FieldCatalogProvider>
    </AuthProvider>
  )
}
const APP_SHELL_FALLBACK = {
  'zh-CN': {
    oauthFailed: '统一身份回调失败',
    oauthDone: '授权完成，可以关闭此窗口',
    oauthPending: '正在完成统一身份授权',
    backToYaoguang: '返回摇光',
    standaloneLoginFailed: '统一身份登录失败',
    standaloneLoginTitle: '登录摇光工作区',
    ssoLoginBtn: '使用统一身份登录',
    pageLoadFailed: '页面加载失败',
    pageLoadFailedSub: '请返回上一页或刷新。',
    notFoundSub: '页面不存在',
  },
  'en-US': {
    oauthFailed: 'SSO callback failed',
    oauthDone: 'Authorization completed. You may close this window.',
    oauthPending: 'Completing SSO authorization...',
    backToYaoguang: 'Back to Yaoguang',
    standaloneLoginFailed: 'SSO sign-in failed',
    standaloneLoginTitle: 'Sign in to Yaoguang Workspace',
    ssoLoginBtn: 'Sign in with SSO',
    pageLoadFailed: 'Failed to load page',
    pageLoadFailedSub: 'Please go back or refresh.',
    notFoundSub: 'Page not found',
  },
} as const

function RouteErrorResult() {
  const {t} = useYaoguangPageI18n('app_shell', APP_SHELL_FALLBACK)
  return <Result status="error" title={t('pageLoadFailed')} subTitle={t('pageLoadFailedSub')} />
}

function NotFoundResult() {
  const {t} = useYaoguangPageI18n('app_shell', APP_SHELL_FALLBACK)
  return <Result status="404" title="404" subTitle={t('notFoundSub')} />
}

function OAuthCallback({popup = false}: {readonly popup?: boolean}) {
  const {t} = useYaoguangPageI18n('app_shell', APP_SHELL_FALLBACK)
  const [url] = useState(() => window.location.href)
  const [status, setStatus] = useState<'pending' | 'done' | 'failed'>('pending')
  const navigate = useNavigate()
  useEffect(() => {
    let active = true
    void workspaceOAuth.completeCallback(url, popup).then(returnTo => {
      if (!active) return
      if (returnTo) void navigate(returnTo, {replace: true})
      else setStatus('done')
    }, () => {if (active) setStatus('failed')})
    return () => {active = false}
  }, [url, popup, navigate])
  const title = status === 'failed' ? t('oauthFailed') : status === 'done' ? t('oauthDone') : t('oauthPending')
  return <Result status={status === 'failed' ? 'error' : 'info'} title={title}
    extra={status === 'failed' && !popup ? <Link to="/login">{t('backToYaoguang')}</Link> : undefined} />
}

function StandaloneLogin() {
  const {t} = useYaoguangPageI18n('app_shell', APP_SHELL_FALLBACK)
  const {registrationId = ''} = useParams()
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)
  const start = async () => {
    setFailed(false)
    setPending(true)
    try { await workspaceOAuth.loginStandalone(registrationId) }
    catch { setFailed(true) }
    finally { setPending(false) }
  }
  return <Result status={failed ? 'error' : 'info'} title={failed ? t('standaloneLoginFailed') : t('standaloneLoginTitle')}
    extra={<Button type="primary" loading={pending} onClick={() => void start()}>{t('ssoLoginBtn')}</Button>} />
}

const router = createBrowserRouter([
  {path: LOGIN_CALLBACK, caseSensitive: true, element: <OAuthCallback />},
  {path: POPUP_CALLBACK, caseSensitive: true, element: <OAuthCallback popup />},
  {path: STANDALONE_LOGIN, caseSensitive: true, element: <StandaloneLogin />},
  {element: <WorkspaceAuthBoundary />, children: [
  {path: '/login', element: <LoginPage />},
  {
    path: '/',
    element: <AdminLayout><RequireAuth><Outlet /></RequireAuth></AdminLayout>,
    errorElement: <RouteErrorResult />,
    children: [
      {index: true, element: <Navigate replace to="/workbench" />},
      {path: 'dashboard', element: <Navigate replace to="/workbench" />},
      {path: 'workbench', element: guarded('yaoguang.page.knowledge', <DashboardPage />)},
      {path: 'knowledge', element: guarded('yaoguang.page.knowledge', <KnowledgeBasesPage />)},
      {path: 'knowledge/:kbId', element: guarded('yaoguang.page.knowledge.kbId', <KnowledgeBasePage />)},
      {path: 'knowledge/:kbId/wiki/:pageId', element: guarded('yaoguang.page.knowledge.kbId.wiki.pageId', <WikiPage />)},
      {path: 'categories', element: guarded('yaoguang.page.knowledge', <CategoriesPage />)},
      {path: 'wiki', element: guarded('yaoguang.page.knowledge', <WikiCenterPage />)},
      {path: 'graph', element: guarded('yaoguang.page.knowledge', <KnowledgeGraphPage />)},
      {path: 'assistant', element: guarded('yaoguang.page.knowledge', <AssistantWorkspacePage />)},
      {path: 'retrieval', element: guarded('yaoguang.page.knowledge', <RetrievalLabPage />)},
      {path: 'jobs', element: guarded('yaoguang.page.knowledge', <GlobalJobsPage />)},
      {path: 'datasources', element: guarded('yaoguang.page.knowledge', <DatasourcesPage />)},
      {path: 'catalog', element: guarded('yaoguang.page.knowledge', <DataCatalogPage />)},
      {path: 'datasets', element: guarded('yaoguang.page.knowledge', <DatasetsPage />)},
      {path: 'metrics', element: guarded('yaoguang.page.knowledge', <MetricsPage />)},
      {path: 'terms', element: guarded('yaoguang.page.knowledge', <TermsPage />)},
      {path: 'ask', element: guarded('yaoguang.page.knowledge', <AskDataWorkspacePage />)},
      {path: 'ask-eval', element: guarded('yaoguang.page.knowledge', <AskEvalPage />)},
      {path: 'ask-audit', element: guarded('yaoguang.page.knowledge', <AskAuditPage />)},
      {path: 'assistant/knowledge', element: guarded('yaoguang.page.knowledge', <KnowledgeAssistantPage />)},
      {path: '*', element: <NotFoundResult />},
    ],
  },
]}], {basename: basePath})

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error) => {
        const status = (error as { status?: number }).status
        return failureCount < 2 && (status === 429 || status === undefined || status >= 500)
      },
      staleTime: 15_000,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
    },
    mutations: { retry: false },
  },
})

const appConsoleRequirement =
  resources.find((entry) => entry.key === 'yaoguang.app.console')?.requirement
  ?? {mode: 'ALL' as const, codes: ['yuheng:knowledge:read']}

const YaoguangWorkbenchBridge = ({workbenchHost}: {readonly workbenchHost: WorkbenchHost}) => {
  const auth = useAuth()
  const navigate = useNavigate()
  const {locale} = useYaoguangLocale()

  const pages = useMemo(() => {
    if (!auth.authorization) return []
    const {snapshot, binding} = auth.authorization
    return buildYaoguangCatalogPages(
      {
        allows: (requirement: unknown) => allowsSnapshotRequirement(snapshot, binding, requirement),
      },
      locale,
    )
  }, [auth.authorization, locale])

  const status = useMemo(() => {
    if (auth.loading || auth.permissionExpired) return 'authorizing' as const
    if (auth.error) return 'failed' as const
    if (!auth.authorization) return 'denied' as const
    const {snapshot, binding} = auth.authorization
    return allowsSnapshotRequirement(snapshot, binding, appConsoleRequirement)
      ? ('ready' as const)
      : ('denied' as const)
  }, [auth.authorization, auth.error, auth.loading, auth.permissionExpired])

  const handlePresent = useCallback(async (presentation: Parameters<
    NonNullable<Parameters<typeof EmbeddedWorkbench>[0]['onPresent']>
  >[0]) => {
    if (presentation.mode !== 'show') {
      return bridgeOk()
    }
    const rawPath = presentation.target.path
    const targetPath =
      !rawPath || rawPath === '/' || rawPath === '/dashboard' || rawPath === '/workbench'
        ? '/workbench'
        : rawPath
    const matched = matchYaoguangRoute(targetPath)
    if (!matched) {
      return bridgeFail('NOT_FOUND')
    }
    if (!auth.authorization || !canAccessYaoguangRoute(auth.authorization, matched.route)) {
      return bridgeFail('DENIED')
    }
    await navigate(`${targetPath}${presentation.target.search ?? ''}`, {replace: true})
    return bridgeOk()
  }, [auth.authorization, navigate])

  return (
    <EmbeddedWorkbench
      host={workbenchHost}
      status={status}
      pages={pages}
      onPresent={handlePresent}
    >
      <Outlet />
    </EmbeddedWorkbench>
  )
}

const YaoguangWorkbenchRouter = ({workbenchHost}: {readonly workbenchHost: WorkbenchHost}) => {
  const [workbenchRouter] = useState(() => createMemoryRouter([
    {
      element: <WorkspaceAuthBoundary />,
      children: [
        {
          element: <YaoguangWorkbenchBridge workbenchHost={workbenchHost} />,
          errorElement: <RouteErrorResult />,
          children: [
            {path: '/login', element: <LoginPage />},
            {
              path: '/',
              element: <AdminLayout workbenchEmbedded><RequireAuth><Outlet /></RequireAuth></AdminLayout>,
              children: [
                {index: true, element: <Navigate replace to="/workbench" />},
                {path: 'dashboard', element: <Navigate replace to="/workbench" />},
                {path: 'workbench', element: guarded('yaoguang.page.knowledge', <DashboardPage />)},
                {path: '__workbench/idle', element: null},
                {path: 'knowledge', element: guarded('yaoguang.page.knowledge', <KnowledgeBasesPage />)},
                {path: 'knowledge/:kbId', element: guarded('yaoguang.page.knowledge.kbId', <KnowledgeBasePage />)},
                {path: 'knowledge/:kbId/wiki/:pageId', element: guarded('yaoguang.page.knowledge.kbId.wiki.pageId', <WikiPage />)},
                {path: 'categories', element: guarded('yaoguang.page.knowledge', <CategoriesPage />)},
                {path: 'wiki', element: guarded('yaoguang.page.knowledge', <WikiCenterPage />)},
                {path: 'graph', element: guarded('yaoguang.page.knowledge', <KnowledgeGraphPage />)},
                {path: 'assistant', element: guarded('yaoguang.page.knowledge', <AssistantWorkspacePage />)},
                {path: 'retrieval', element: guarded('yaoguang.page.knowledge', <RetrievalLabPage />)},
                {path: 'jobs', element: guarded('yaoguang.page.knowledge', <GlobalJobsPage />)},
                {path: 'datasources', element: guarded('yaoguang.page.knowledge', <DatasourcesPage />)},
                {path: 'catalog', element: guarded('yaoguang.page.knowledge', <DataCatalogPage />)},
                {path: 'datasets', element: guarded('yaoguang.page.knowledge', <DatasetsPage />)},
                {path: 'metrics', element: guarded('yaoguang.page.knowledge', <MetricsPage />)},
                {path: 'terms', element: guarded('yaoguang.page.knowledge', <TermsPage />)},
                {path: 'ask', element: guarded('yaoguang.page.knowledge', <AskDataWorkspacePage />)},
                {path: 'ask-eval', element: guarded('yaoguang.page.knowledge', <AskEvalPage />)},
                {path: 'ask-audit', element: guarded('yaoguang.page.knowledge', <AskAuditPage />)},
                {path: 'assistant/knowledge', element: guarded('yaoguang.page.knowledge', <KnowledgeAssistantPage />)},
                {path: '*', element: <NotFoundResult />},
              ],
            },
          ],
        },
      ],
    },
  ], {initialEntries: ['/__workbench/idle']}))

  return <RouterProvider router={workbenchRouter} />
}

export const App = ({workbenchHost}: {readonly workbenchHost?: WorkbenchHost} = {}) => {
  const {isEn} = useYaoguangLocale()
  const resolvedWorkbenchHost = workbenchHost ?? (window as WujieWorkbenchWindow).$wujie?.props?.workbenchHost

  return (
    <ConfigProvider
      locale={isEn ? enUS : zhCN}
      theme={{
        token: {
          colorPrimary: '#3157d5',
          borderRadius: 8,
          colorBgLayout: '#f4f6fa',
        },
      }}
    >
      <QueryClientProvider client={queryClient}>
        <Suspense fallback={<LoadingBlock />}>
          {resolvedWorkbenchHost
            ? <YaoguangWorkbenchRouter workbenchHost={resolvedWorkbenchHost} />
            : <RouterProvider router={router} />}
        </Suspense>
      </QueryClientProvider>
    </ConfigProvider>
  )
}
