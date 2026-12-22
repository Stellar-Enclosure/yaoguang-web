import {
  type AppPageDescriptor,
} from '@stellar-enclosure/stellar-enclosure-web-shared'
import {
  allowsSnapshotRequirement,
  type PermissionRequirement,
  type PermissionSnapshot,
  type PermissionSnapshotBinding,
} from '@stellar-enclosure/stellar-enclosure-web-shared/permissions'
import { resources } from '../permissions/resources'
import type { YaoguangLocale } from '../i18n/tianshuI18n'

type ResourceEntry = (typeof resources)[number]

export interface YaoguangPermissionChecker {
  readonly allows: (requirement: unknown) => boolean
}

export interface YaoguangWorkbenchRouteDescriptor {
  readonly id: string
  readonly resourceKey: string
  readonly pattern: string
  readonly title: string
  readonly titleEn: string
  readonly group?: string
  readonly groupLabel?: string
  readonly groupLabelEn?: string
  readonly navVisible: boolean
  readonly identityParams: readonly string[]
  readonly queryKeys: readonly string[]
  readonly requirement: PermissionRequirement
}

export interface YaoguangRouteMatch {
  readonly route: YaoguangWorkbenchRouteDescriptor
  readonly params: Record<string, string>
}

export type YaoguangAuthorizationSource =
  | YaoguangPermissionChecker
  | { readonly snapshot: PermissionSnapshot | null; readonly binding: PermissionSnapshotBinding | null }

const findResource = (key: string): ResourceEntry => {
  const entry = resources.find((candidate) => candidate.key === key)
  if (!entry) {
    throw new Error(`Missing permission resource for workbench route: ${key}`)
  }
  return entry
}

const routeMeta = [
  {
    id: 'yaoguang.page.dashboard',
    key: 'yaoguang.page.dashboard',
    pattern: '/workbench',
    title: '知识库总览报表',
    titleEn: 'Knowledge Overview',
    group: undefined as string | undefined,
    groupLabel: undefined as string | undefined,
    groupLabelEn: undefined as string | undefined,
    navVisible: true,
    identityParams: [] as readonly string[],
    queryKeys: [] as readonly string[],
  },
  {
    id: 'yaoguang.page.knowledge',
    key: 'yaoguang.page.knowledge',
    pattern: '/knowledge',
    title: '知识库工作区',
    titleEn: 'Knowledge Bases',
    group: 'knowledge',
    groupLabel: '知识管理',
    groupLabelEn: 'Knowledge Management',
    navVisible: true,
    identityParams: [] as readonly string[],
    queryKeys: [] as readonly string[],
  },
  {
    id: 'yaoguang.page.categories',
    key: 'yaoguang.page.categories',
    pattern: '/categories',
    title: '知识分类字典',
    titleEn: 'Categories',
    group: 'knowledge',
    groupLabel: '知识管理',
    groupLabelEn: 'Knowledge Management',
    navVisible: true,
    identityParams: [] as readonly string[],
    queryKeys: [] as readonly string[],
  },
  {
    id: 'yaoguang.page.wiki',
    key: 'yaoguang.page.wiki',
    pattern: '/wiki',
    title: '企业 Wiki',
    titleEn: 'Enterprise Wiki',
    group: 'knowledge',
    groupLabel: '知识管理',
    groupLabelEn: 'Knowledge Management',
    navVisible: true,
    identityParams: [] as readonly string[],
    queryKeys: ['kbId'] as readonly string[],
  },
  {
    id: 'yaoguang.page.graph',
    key: 'yaoguang.page.graph',
    pattern: '/graph',
    title: '知识图谱',
    titleEn: 'Knowledge Graph',
    group: 'knowledge',
    groupLabel: '知识管理',
    groupLabelEn: 'Knowledge Management',
    navVisible: true,
    identityParams: [] as readonly string[],
    queryKeys: ['kbId', 'pageId'] as readonly string[],
  },
  {
    id: 'yaoguang.page.assistant',
    key: 'yaoguang.page.assistant',
    pattern: '/assistant',
    title: '知识问答助手',
    titleEn: 'Knowledge Assistant',
    group: 'retrieval',
    groupLabel: '检索与问答',
    groupLabelEn: 'Retrieval & Q&A',
    navVisible: true,
    identityParams: [] as readonly string[],
    queryKeys: ['kbId'] as readonly string[],
  },
  {
    id: 'yaoguang.page.retrieval',
    key: 'yaoguang.page.retrieval',
    pattern: '/retrieval',
    title: '召回与权限测试',
    titleEn: 'Retrieval Lab',
    group: 'retrieval',
    groupLabel: '检索与问答',
    groupLabelEn: 'Retrieval & Q&A',
    navVisible: true,
    identityParams: [] as readonly string[],
    queryKeys: ['kbId'] as readonly string[],
  },
  {
    id: 'yaoguang.page.jobs',
    key: 'yaoguang.page.jobs',
    pattern: '/jobs',
    title: '索引任务监控',
    titleEn: 'Indexing Jobs',
    group: 'ops',
    groupLabel: '运行治理',
    groupLabelEn: 'Operations',
    navVisible: true,
    identityParams: [] as readonly string[],
    queryKeys: ['kbId'] as readonly string[],
  },
  {
    id: 'yaoguang.page.datasources',
    key: 'yaoguang.page.datasources',
    pattern: '/datasources',
    title: '数据源',
    titleEn: 'Datasources',
    group: 'data-assets',
    groupLabel: '数据资产',
    groupLabelEn: 'Data Assets',
    navVisible: true,
    identityParams: [] as readonly string[],
    queryKeys: [] as readonly string[],
  },
  {
    id: 'yaoguang.page.catalog',
    key: 'yaoguang.page.catalog',
    pattern: '/catalog',
    title: '数据目录',
    titleEn: 'Data Catalog',
    group: 'data-assets',
    groupLabel: '数据资产',
    groupLabelEn: 'Data Assets',
    navVisible: true,
    identityParams: [] as readonly string[],
    queryKeys: [] as readonly string[],
  },
  {
    id: 'yaoguang.page.datasets',
    key: 'yaoguang.page.datasets',
    pattern: '/datasets',
    title: '数据集',
    titleEn: 'Datasets',
    group: 'semantic',
    groupLabel: '指标语义',
    groupLabelEn: 'Semantic Metrics',
    navVisible: true,
    identityParams: [] as readonly string[],
    queryKeys: [] as readonly string[],
  },
  {
    id: 'yaoguang.page.metrics',
    key: 'yaoguang.page.metrics',
    pattern: '/metrics',
    title: '指标库',
    titleEn: 'Metric Library',
    group: 'semantic',
    groupLabel: '指标语义',
    groupLabelEn: 'Semantic Metrics',
    navVisible: true,
    identityParams: [] as readonly string[],
    queryKeys: [] as readonly string[],
  },
  {
    id: 'yaoguang.page.terms',
    key: 'yaoguang.page.terms',
    pattern: '/terms',
    title: '业务术语',
    titleEn: 'Business Glossary',
    group: 'semantic',
    groupLabel: '指标语义',
    groupLabelEn: 'Semantic Metrics',
    navVisible: true,
    identityParams: [] as readonly string[],
    queryKeys: [] as readonly string[],
  },
  {
    id: 'yaoguang.page.ask',
    key: 'yaoguang.page.ask',
    pattern: '/ask',
    title: '问数助手',
    titleEn: 'Ask Data',
    group: 'ask-data',
    groupLabel: '智能问数',
    groupLabelEn: 'Intelligent Data Q&A',
    navVisible: true,
    identityParams: [] as readonly string[],
    queryKeys: [] as readonly string[],
  },
  {
    id: 'yaoguang.page.ask.eval',
    key: 'yaoguang.page.ask.eval',
    pattern: '/ask-eval',
    title: '问数评测',
    titleEn: 'Ask Evaluation',
    group: 'ask-data',
    groupLabel: '智能问数',
    groupLabelEn: 'Intelligent Data Q&A',
    navVisible: true,
    identityParams: [] as readonly string[],
    queryKeys: [] as readonly string[],
  },
  {
    id: 'yaoguang.page.ask.audit',
    key: 'yaoguang.page.ask.audit',
    pattern: '/ask-audit',
    title: '查询审计',
    titleEn: 'Query Audit',
    group: 'ask-data',
    groupLabel: '智能问数',
    groupLabelEn: 'Intelligent Data Q&A',
    navVisible: true,
    identityParams: [] as readonly string[],
    queryKeys: [] as readonly string[],
  },
  {
    id: 'yaoguang.page.knowledge.kbId',
    key: 'yaoguang.page.knowledge.kbId',
    pattern: '/knowledge/:kbId',
    title: '知识库工作区',
    titleEn: 'Knowledge Base',
    group: 'knowledge',
    groupLabel: '知识管理',
    groupLabelEn: 'Knowledge Management',
    navVisible: false,
    identityParams: ['kbId'] as readonly string[],
    queryKeys: ['tab'] as readonly string[],
  },
  {
    id: 'yaoguang.page.knowledge.kbId.wiki.pageId',
    key: 'yaoguang.page.knowledge.kbId.wiki.pageId',
    pattern: '/knowledge/:kbId/wiki/:pageId',
    title: 'Wiki 页面',
    titleEn: 'Wiki Page',
    group: 'knowledge',
    groupLabel: '知识管理',
    groupLabelEn: 'Knowledge Management',
    navVisible: false,
    identityParams: ['kbId', 'pageId'] as readonly string[],
    queryKeys: ['revision'] as readonly string[],
  },
] as const

export const yaoguangWorkbenchRoutes: readonly YaoguangWorkbenchRouteDescriptor[] = routeMeta.map((meta) => {
  const entry = findResource(meta.key)
  const requirement: PermissionRequirement = 'requirement' in entry
    ? entry.requirement
    : { mode: 'ALL', codes: [] }
  return {
    id: meta.id,
    resourceKey: meta.key,
    pattern: meta.pattern,
    title: meta.title,
    titleEn: meta.titleEn,
    group: meta.group,
    groupLabel: meta.groupLabel,
    groupLabelEn: meta.groupLabelEn,
    navVisible: meta.navVisible,
    identityParams: meta.identityParams,
    queryKeys: meta.queryKeys,
    requirement,
  }
})

export const yaoguangAssistantRoute: YaoguangWorkbenchRouteDescriptor = {
  id: 'yaoguang.assistant.knowledge',
  resourceKey: 'yaoguang.page.assistant',
  pattern: '/assistant/knowledge',
  title: '知识问答助手',
  titleEn: 'Knowledge Assistant',
  group: 'assistant',
  groupLabel: '知识问答助手',
  groupLabelEn: 'Knowledge Assistant',
  navVisible: false,
  identityParams: [],
  queryKeys: ['kbId'],
  requirement: yaoguangWorkbenchRoutes.find(route => route.id === 'yaoguang.page.assistant')!.requirement,
}

export const canAccessYaoguangRoute = (
  checker: YaoguangAuthorizationSource,
  route: YaoguangWorkbenchRouteDescriptor,
): boolean => {
  if ('allows' in checker) {
    return checker.allows(route.requirement)
  }
  return allowsSnapshotRequirement(checker.snapshot, checker.binding, route.requirement)
}

export const buildYaoguangCatalogPages = (
  checker: YaoguangAuthorizationSource,
  locale: YaoguangLocale = 'zh-CN',
): AppPageDescriptor[] => {
  const isEn = locale === 'en-US'
  return yaoguangWorkbenchRoutes
    .filter((route) => route.navVisible && canAccessYaoguangRoute(checker, route))
    .map((route) => ({
      pageId: route.id,
      pattern: route.pattern,
      label: isEn ? route.titleEn : route.title,
      ...(route.group
        ? {
            groupKey: route.group,
            groupLabel: isEn ? route.groupLabelEn : route.groupLabel,
          }
        : {}),
      identityParams: route.identityParams,
      queryKeys: route.queryKeys,
    }))
}

export const matchYaoguangRoute = (path: string): YaoguangRouteMatch | null => {
  const raw = path.split('?')[0] ?? path
  const normalized = raw === '/' || raw === '/dashboard' ? '/workbench' : raw
  for (const route of [...yaoguangWorkbenchRoutes, yaoguangAssistantRoute]) {
    const routeSegments = route.pattern.split('/').filter(Boolean)
    const pathSegments = normalized.split('/').filter(Boolean)
    if (routeSegments.length !== pathSegments.length) continue
    const params: Record<string, string> = {}
    let matched = true
    for (let index = 0; index < routeSegments.length; index += 1) {
      const routeSegment = routeSegments[index]!
      const pathSegment = pathSegments[index]!
      if (routeSegment.startsWith(':')) {
        params[routeSegment.slice(1)] = decodeURIComponent(pathSegment)
      } else if (routeSegment !== pathSegment) {
        matched = false
        break
      }
    }
    if (matched) {
      return { route, params }
    }
  }
  return null
}
