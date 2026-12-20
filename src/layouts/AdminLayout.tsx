import {usePermission} from '@stellar-enclosure/stellar-enclosure-web-shared/react-permissions'
import {resources} from '../permissions/resources'
import {
  AuditOutlined,
  BarChartOutlined,
  BookOutlined,
  DashboardOutlined,
  DatabaseOutlined,
  DeploymentUnitOutlined,
  ExperimentOutlined,
  FileTextOutlined,
  LogoutOutlined,
  MessageOutlined,
  ReadOutlined,
  TagsOutlined,
} from '@ant-design/icons'
import {Badge, Button, Space} from 'antd'
import {useMemo, type PropsWithChildren} from 'react'
import {
    EnterpriseLayout,
    type EnterpriseLayoutConfig,
    type EnterpriseNavigationItem,
} from '@stellar-enclosure/stellar-enclosure-web-shared'
import {Outlet, useNavigate} from 'react-router-dom'
import {version} from '../../package.json'
import {useAuth} from '../auth/AuthContext'
import {type Capability} from '../app/capabilities'
import {useYaoguangPageI18n} from '../i18n/tianshuI18n'

// 平台自己的导航树，由 capability 递归剪枝后交给 shared 左侧树。
interface GatewayNavItem {
  key: string
  icon: React.ReactNode
  label: string
  capability: Capability
  path?: string
  activePathPrefixes?: readonly string[]
  children?: readonly GatewayNavItem[]
}

interface WujieRuntimeWindow extends Window {
  $wujie?: { props?: { embedded?: boolean } }
}

const LAYOUT_FALLBACK = {
  'zh-CN': {
    platformName: 'Yaoguang Admin',
    navDashboard: '知识库总览报表',
    navGroupKnowledge: '知识管理',
    navKnowledge: '知识库工作区',
    navCategories: '知识分类字典',
    navWiki: '企业 Wiki',
    navGraph: '知识图谱',
    navGroupRetrieval: '检索与问答',
    navAssistant: '知识问答助手',
    navRetrieval: '召回与权限测试',
    navGroupOps: '运行治理',
    navJobs: '索引任务监控',
    navGroupDataAssets: '数据资产',
    navDatasources: '数据源',
    navCatalog: '数据目录',
    navGroupSemantic: '指标语义',
    navDatasets: '数据集',
    navMetrics: '指标库',
    navTerms: '业务术语',
    navGroupAskData: '智能问数',
    navAsk: '问数助手',
    navAskEval: '问数评测',
    navAskAudit: '查询审计',
    knowledgeApi: 'Knowledge API',
    logout: '退出摇光',
    logoutSso: '退出统一身份',
    switchLang: 'EN',
  },
  'en-US': {
    platformName: 'Yaoguang Admin',
    navDashboard: 'Knowledge Overview',
    navGroupKnowledge: 'Knowledge Management',
    navKnowledge: 'Knowledge Bases',
    navCategories: 'Categories',
    navWiki: 'Enterprise Wiki',
    navGraph: 'Knowledge Graph',
    navGroupRetrieval: 'Retrieval & Q&A',
    navAssistant: 'Knowledge Assistant',
    navRetrieval: 'Retrieval Lab',
    navGroupOps: 'Operations',
    navJobs: 'Indexing Jobs',
    navGroupDataAssets: 'Data Assets',
    navDatasources: 'Datasources',
    navCatalog: 'Data Catalog',
    navGroupSemantic: 'Semantic Metrics',
    navDatasets: 'Datasets',
    navMetrics: 'Metric Library',
    navTerms: 'Business Glossary',
    navGroupAskData: 'Intelligent Data Q&A',
    navAsk: 'Ask Data',
    navAskEval: 'Ask Evaluation',
    navAskAudit: 'Query Audit',
    knowledgeApi: 'Knowledge API',
    logout: 'Sign Out of Yaoguang',
    logoutSso: 'Sign Out of SSO',
    switchLang: '中文',
  },
} as const

export const AdminLayout = ({children, workbenchEmbedded = false}: PropsWithChildren<{readonly workbenchEmbedded?: boolean}> = {}) => {
  const navigate = useNavigate()
  const auth = useAuth()
  const {t, toggleLocale} = useYaoguangPageI18n('layout', LAYOUT_FALLBACK)
  const permission = usePermission(auth.authorization?.snapshot ?? null, auth.authorization?.binding ?? null)
  const content = children ?? <Outlet />

  const navigation = useMemo<readonly GatewayNavItem[]>(() => [
    {
      key: '/workbench',
      path: '/workbench',
      activePathPrefixes: ['/workbench', '/dashboard'],
      icon: <DashboardOutlined />,
      label: t('navDashboard'),
      capability: 'yaoguang.menu.knowledge',
    },
    {
      key: 'knowledge',
      icon: <ReadOutlined />,
      label: t('navGroupKnowledge'),
      capability: 'yaoguang.menu.group1',
      children: [
        {key: '/knowledge', path: '/knowledge', activePathPrefixes: ['/knowledge'], icon: <BookOutlined />, label: t('navKnowledge'), capability: 'yaoguang.menu.knowledge'},
        {key: '/categories', path: '/categories', activePathPrefixes: ['/categories'], icon: <TagsOutlined />, label: t('navCategories'), capability: 'yaoguang.menu.knowledge'},
        {key: '/wiki', path: '/wiki', activePathPrefixes: ['/wiki'], icon: <FileTextOutlined />, label: t('navWiki'), capability: 'yaoguang.menu.knowledge'},
        {key: '/graph', path: '/graph', activePathPrefixes: ['/graph'], icon: <DeploymentUnitOutlined />, label: t('navGraph'), capability: 'yaoguang.menu.knowledge'},
      ],
    },
    {
      key: 'retrieval',
      icon: <MessageOutlined />,
      label: t('navGroupRetrieval'),
      capability: 'yaoguang.menu.group1',
      children: [
        {key: '/assistant', path: '/assistant', activePathPrefixes: ['/assistant'], icon: <MessageOutlined />, label: t('navAssistant'), capability: 'yaoguang.menu.knowledge'},
        {key: '/retrieval', path: '/retrieval', activePathPrefixes: ['/retrieval'], icon: <ExperimentOutlined />, label: t('navRetrieval'), capability: 'yaoguang.menu.knowledge'},
      ],
    },
    {
      key: 'ops',
      icon: <DashboardOutlined />,
      label: t('navGroupOps'),
      capability: 'yaoguang.menu.group1',
      children: [
        {key: '/jobs', path: '/jobs', activePathPrefixes: ['/jobs'], icon: <DashboardOutlined />, label: t('navJobs'), capability: 'yaoguang.menu.knowledge'},
      ],
    },
    {
      key: 'data-assets',
      icon: <DatabaseOutlined />,
      label: t('navGroupDataAssets'),
      capability: 'yaoguang.menu.group1',
      children: [
        {key: '/datasources', path: '/datasources', activePathPrefixes: ['/datasources'], icon: <DatabaseOutlined />, label: t('navDatasources'), capability: 'yaoguang.menu.knowledge'},
        {key: '/catalog', path: '/catalog', activePathPrefixes: ['/catalog'], icon: <BookOutlined />, label: t('navCatalog'), capability: 'yaoguang.menu.knowledge'},
      ],
    },
    {
      key: 'semantic',
      icon: <BarChartOutlined />,
      label: t('navGroupSemantic'),
      capability: 'yaoguang.menu.group1',
      children: [
        {key: '/datasets', path: '/datasets', activePathPrefixes: ['/datasets'], icon: <DatabaseOutlined />, label: t('navDatasets'), capability: 'yaoguang.menu.knowledge'},
        {key: '/metrics', path: '/metrics', activePathPrefixes: ['/metrics'], icon: <BarChartOutlined />, label: t('navMetrics'), capability: 'yaoguang.menu.knowledge'},
        {key: '/terms', path: '/terms', activePathPrefixes: ['/terms'], icon: <TagsOutlined />, label: t('navTerms'), capability: 'yaoguang.menu.knowledge'},
      ],
    },
    {
      key: 'ask-data',
      icon: <MessageOutlined />,
      label: t('navGroupAskData'),
      capability: 'yaoguang.menu.group1',
      children: [
        {key: '/ask', path: '/ask', activePathPrefixes: ['/ask'], icon: <MessageOutlined />, label: t('navAsk'), capability: 'yaoguang.menu.knowledge'},
        {key: '/ask-eval', path: '/ask-eval', activePathPrefixes: ['/ask-eval'], icon: <ExperimentOutlined />, label: t('navAskEval'), capability: 'yaoguang.menu.knowledge'},
        {key: '/ask-audit', path: '/ask-audit', activePathPrefixes: ['/ask-audit'], icon: <AuditOutlined />, label: t('navAskAudit'), capability: 'yaoguang.menu.knowledge'},
      ],
    },
  ], [t])

  if (workbenchEmbedded) {
    return (
      <div
        className="yaoguang-workbench-outlet"
        style={{
          width: '100%',
          height: '100%',
          minWidth: 0,
          minHeight: 0,
          padding: 16,
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {content}
      </div>
    )
  }

  const embedded = (window as WujieRuntimeWindow).$wujie?.props?.embedded === true
  const items: EnterpriseNavigationItem[] = auth.authorization
    ? filterNavigation(navigation, Object.fromEntries(resources.map(resource => [resource.key, permission.allows('requirement' in resource ? resource.requirement : {access: resource.access})])))
    : []

  const config: EnterpriseLayoutConfig = {
    platformName: t('platformName'),
    navigation: items,
    actions: (
      <Space size="middle" wrap>
        <Badge status="processing" text={t('knowledgeApi')} />
        <Button size="small" type="text" onClick={toggleLocale}>
          {t('switchLang')}
        </Button>
      </Space>
    ),
      user: auth.authorization
      ? {
              name: auth.authorization.user.identitySub,
          menu: [
            {
              key: 'logout',
              label: t('logout'),
              icon: <LogoutOutlined />,
              onClick: () => {
                void auth.logout()
                navigate('/login', { replace: true })
              },
            },
            {
              key: 'logout-sso',
              label: t('logoutSso'),
              onClick: () => { void auth.logout(true) },
            },
          ],
        }
      : undefined,
    footer: { version },
  }
  const layoutConfig: EnterpriseLayoutConfig = embedded
    ? {...config, hideHeader: true, hideFooter: true}
    : config

  return (
    <EnterpriseLayout config={layoutConfig}>
      {content}
    </EnterpriseLayout>
  )
}

const filterNavigation = (
  entries: readonly GatewayNavItem[],
  granted: Partial<Record<Capability, boolean>>,
): EnterpriseNavigationItem[] => entries.flatMap((item): EnterpriseNavigationItem[] => {
  // 未在本页显式订阅的能力一律按“无权限”处理，导航不放宽。
  if (!granted[item.capability]) return []
  const children = item.children ? filterNavigation(item.children, granted) : []
  if (item.children && children.length === 0) return []
  return [{
    key: item.key,
    label: item.label,
    path: item.path,
    icon: item.icon,
    activePathPrefixes: item.activePathPrefixes,
    children: children.length > 0 ? children : undefined,
  }]
})
