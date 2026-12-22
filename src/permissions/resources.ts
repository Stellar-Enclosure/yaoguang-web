import {defineResources, defineMessages} from '@stellar-enclosure/stellar-enclosure-web-shared/permissions'

export const resources = defineResources([
  {
    "key": "yaoguang.app.console",
    "type": "APP",
    "target": {
      "applicationCode": "yaoguang"
    },
    "requirement": {
      "mode": "ANY",
      "codes": [
        "yuheng:knowledge:read",
        "yaoguang.page.dashboard",
        "yaoguang.page.knowledge",
        "yaoguang.page.categories",
        "yaoguang.page.wiki",
        "yaoguang.page.assistant",
        "yaoguang.page.retrieval",
        "yaoguang.page.jobs",
        "yaoguang.page.graph",
        "yaoguang.page.datasources",
        "yaoguang.page.catalog",
        "yaoguang.page.datasets",
        "yaoguang.page.metrics",
        "yaoguang.page.terms",
        "yaoguang.page.ask",
        "yaoguang.page.ask.eval",
        "yaoguang.page.ask.audit"
      ]
    },
    "i18n": {
      "pageCode": "yaoguang.web.permissions",
      "labelKey": "yaoguang.app.console"
    }
  },
  {
    "key": "yaoguang.page.login",
    "type": "PAGE",
    "target": {
      "route": "/login"
    },
    "access": "PUBLIC",
    "i18n": {
      "pageCode": "yaoguang.web.permissions",
      "labelKey": "yaoguang.page.login"
    }
  },
  {
    "key": "yaoguang.button.KnowledgeBasePage.canWrite",
    "type": "BUTTON",
    "target": {
      "component": "src/features/knowledge/KnowledgeBasePage.tsx",
      "action": "canWrite"
    },
    "requirement": {
      "mode": "ANY",
      "codes": [
        "yuheng:knowledge:write",
        "yaoguang:kb:write"
      ]
    },
    "i18n": {
      "pageCode": "yaoguang.web.permissions",
      "labelKey": "yaoguang.button.KnowledgeBasePage.canWrite"
    }
  },
  {
    "key": "yaoguang.button.KnowledgeBasePage.canAdmin",
    "type": "BUTTON",
    "target": {
      "component": "src/features/knowledge/KnowledgeBasePage.tsx",
      "action": "canAdmin"
    },
    "requirement": {
      "mode": "ANY",
      "codes": [
        "yuheng:knowledge:admin",
        "yaoguang:kb:manage"
      ]
    },
    "i18n": {
      "pageCode": "yaoguang.web.permissions",
      "labelKey": "yaoguang.button.KnowledgeBasePage.canAdmin"
    }
  },
  {
    "key": "yaoguang.button.KnowledgeBasesPage.canCreate",
    "type": "BUTTON",
    "target": {
      "component": "src/features/knowledge/KnowledgeBasesPage.tsx",
      "action": "canCreate"
    },
    "requirement": {
      "mode": "ANY",
      "codes": [
        "yuheng:knowledge:write",
        "yaoguang:kb:create",
        "yaoguang:kb:write"
      ]
    },
    "i18n": {
      "pageCode": "yaoguang.web.permissions",
      "labelKey": "yaoguang.button.KnowledgeBasesPage.canCreate"
    }
  },
  {
    "key": "yaoguang.button.KnowledgeJobsPanel.canRetry",
    "type": "BUTTON",
    "target": {
      "component": "src/features/knowledge/KnowledgeJobsPanel.tsx",
      "action": "canRetry"
    },
    "requirement": {
      "mode": "ANY",
      "codes": [
        "yuheng:knowledge:write",
        "yaoguang:job:retry",
        "yaoguang:kb:index"
      ]
    },
    "i18n": {
      "pageCode": "yaoguang.web.permissions",
      "labelKey": "yaoguang.button.KnowledgeJobsPanel.canRetry"
    }
  },
  {
    "key": "yaoguang.button.WikiPage.canWrite",
    "type": "BUTTON",
    "target": {
      "component": "src/features/wiki/WikiPage.tsx",
      "action": "canWrite"
    },
    "requirement": {
      "mode": "ANY",
      "codes": [
        "yuheng:knowledge:write",
        "yaoguang:wiki:write"
      ]
    },
    "i18n": {
      "pageCode": "yaoguang.web.permissions",
      "labelKey": "yaoguang.button.WikiPage.canWrite"
    }
  },
  {
    "key": "yaoguang.menu.knowledge",
    "type": "MENU",
    "target": {
      "route": "/knowledge"
    },
    "requirement": {
      "mode": "ANY",
      "codes": [
        "yuheng:knowledge:read",
        "yaoguang.page.knowledge"
      ]
    },
    "i18n": {
      "pageCode": "yaoguang.web.permissions",
      "labelKey": "yaoguang.menu.knowledge"
    }
  },
  {
    "key": "yaoguang.page.knowledge",
    "type": "PAGE",
    "target": {
      "route": "/knowledge"
    },
    "requirement": {
      "mode": "ANY",
      "codes": [
        "yuheng:knowledge:read",
        "yaoguang.page.knowledge"
      ]
    },
    "i18n": {
      "pageCode": "yaoguang.web.permissions",
      "labelKey": "yaoguang.page.knowledge"
    }
  },
  {
    "key": "yaoguang.page.knowledge.kbId",
    "type": "PAGE",
    "target": {
      "route": "/knowledge/:kbId"
    },
    "requirement": {
      "mode": "ANY",
      "codes": [
        "yuheng:knowledge:read",
        "yaoguang.page.knowledge"
      ]
    },
    "i18n": {
      "pageCode": "yaoguang.web.permissions",
      "labelKey": "yaoguang.page.knowledge.kbId"
    }
  },
  {
    "key": "yaoguang.page.knowledge.kbId.wiki.pageId",
    "type": "PAGE",
    "target": {
      "route": "/knowledge/:kbId/wiki/:pageId"
    },
    "requirement": {
      "mode": "ANY",
      "codes": [
        "yuheng:knowledge:read",
        "yaoguang.page.wiki",
        "yaoguang.page.knowledge"
      ]
    },
    "i18n": {
      "pageCode": "yaoguang.web.permissions",
      "labelKey": "yaoguang.page.knowledge.kbId.wiki.pageId"
    }
  },
  {
    "key": "yaoguang.menu.group1",
    "type": "MENU",
    "target": {
      "component": "AdminLayout",
      "group": "1"
    },
    "requirement": {
      "mode": "ANY",
      "codes": [
        "yuheng:knowledge:read",
        "yaoguang.page.dashboard",
        "yaoguang.page.knowledge",
        "yaoguang.page.categories",
        "yaoguang.page.wiki",
        "yaoguang.page.assistant",
        "yaoguang.page.retrieval",
        "yaoguang.page.jobs",
        "yaoguang.page.graph",
        "yaoguang.page.datasources",
        "yaoguang.page.catalog",
        "yaoguang.page.datasets",
        "yaoguang.page.metrics",
        "yaoguang.page.terms",
        "yaoguang.page.ask",
        "yaoguang.page.ask.eval",
        "yaoguang.page.ask.audit"
      ]
    },
    "i18n": {
      "pageCode": "yaoguang.web.permissions",
      "labelKey": "yaoguang.menu.group1"
    }
  },
  {
    "key": "yaoguang.page.dashboard",
    "type": "PAGE",
    "target": {
      "route": "/workbench"
    },
    "requirement": {
      "mode": "ANY",
      "codes": [
        "yuheng:knowledge:read",
        "yaoguang.page.dashboard"
      ]
    },
    "i18n": {
      "pageCode": "yaoguang.web.permissions",
      "labelKey": "yaoguang.page.dashboard"
    }
  },
  {
    "key": "yaoguang.page.categories",
    "type": "PAGE",
    "target": {
      "route": "/categories"
    },
    "requirement": {
      "mode": "ANY",
      "codes": [
        "yuheng:knowledge:read",
        "yaoguang.page.categories"
      ]
    },
    "i18n": {
      "pageCode": "yaoguang.web.permissions",
      "labelKey": "yaoguang.page.categories"
    }
  },
  {
    "key": "yaoguang.page.wiki",
    "type": "PAGE",
    "target": {
      "route": "/wiki"
    },
    "requirement": {
      "mode": "ANY",
      "codes": [
        "yuheng:knowledge:read",
        "yaoguang.page.wiki"
      ]
    },
    "i18n": {
      "pageCode": "yaoguang.web.permissions",
      "labelKey": "yaoguang.page.wiki"
    }
  },
  {
    "key": "yaoguang.page.assistant",
    "type": "PAGE",
    "target": {
      "route": "/assistant"
    },
    "requirement": {
      "mode": "ANY",
      "codes": [
        "yuheng:knowledge:read",
        "yaoguang.page.assistant"
      ]
    },
    "i18n": {
      "pageCode": "yaoguang.web.permissions",
      "labelKey": "yaoguang.page.assistant"
    }
  },
  {
    "key": "yaoguang.page.retrieval",
    "type": "PAGE",
    "target": {
      "route": "/retrieval"
    },
    "requirement": {
      "mode": "ANY",
      "codes": [
        "yuheng:knowledge:read",
        "yaoguang.page.retrieval"
      ]
    },
    "i18n": {
      "pageCode": "yaoguang.web.permissions",
      "labelKey": "yaoguang.page.retrieval"
    }
  },
  {
    "key": "yaoguang.page.jobs",
    "type": "PAGE",
    "target": {
      "route": "/jobs"
    },
    "requirement": {
      "mode": "ANY",
      "codes": [
        "yuheng:knowledge:read",
        "yaoguang.page.jobs"
      ]
    },
    "i18n": {
      "pageCode": "yaoguang.web.permissions",
      "labelKey": "yaoguang.page.jobs"
    }
  },
  {
    "key": "yaoguang.page.graph",
    "type": "PAGE",
    "target": {
      "route": "/graph"
    },
    "requirement": {
      "mode": "ANY",
      "codes": [
        "yuheng:knowledge:read",
        "yaoguang.page.graph"
      ]
    },
    "i18n": {
      "pageCode": "yaoguang.web.permissions",
      "labelKey": "yaoguang.page.graph"
    }
  },
  {
    "key": "yaoguang.page.datasources",
    "type": "PAGE",
    "target": {
      "route": "/datasources"
    },
    "requirement": {
      "mode": "ANY",
      "codes": [
        "yuheng:knowledge:read",
        "yaoguang.page.datasources"
      ]
    },
    "i18n": {
      "pageCode": "yaoguang.web.permissions",
      "labelKey": "yaoguang.page.datasources"
    }
  },
  {
    "key": "yaoguang.page.catalog",
    "type": "PAGE",
    "target": {
      "route": "/catalog"
    },
    "requirement": {
      "mode": "ANY",
      "codes": [
        "yuheng:knowledge:read",
        "yaoguang.page.catalog"
      ]
    },
    "i18n": {
      "pageCode": "yaoguang.web.permissions",
      "labelKey": "yaoguang.page.catalog"
    }
  },
  {
    "key": "yaoguang.page.datasets",
    "type": "PAGE",
    "target": {
      "route": "/datasets"
    },
    "requirement": {
      "mode": "ANY",
      "codes": [
        "yuheng:knowledge:read",
        "yaoguang.page.datasets"
      ]
    },
    "i18n": {
      "pageCode": "yaoguang.web.permissions",
      "labelKey": "yaoguang.page.datasets"
    }
  },
  {
    "key": "yaoguang.page.metrics",
    "type": "PAGE",
    "target": {
      "route": "/metrics"
    },
    "requirement": {
      "mode": "ANY",
      "codes": [
        "yuheng:knowledge:read",
        "yaoguang.page.metrics"
      ]
    },
    "i18n": {
      "pageCode": "yaoguang.web.permissions",
      "labelKey": "yaoguang.page.metrics"
    }
  },
  {
    "key": "yaoguang.page.terms",
    "type": "PAGE",
    "target": {
      "route": "/terms"
    },
    "requirement": {
      "mode": "ANY",
      "codes": [
        "yuheng:knowledge:read",
        "yaoguang.page.terms"
      ]
    },
    "i18n": {
      "pageCode": "yaoguang.web.permissions",
      "labelKey": "yaoguang.page.terms"
    }
  },
  {
    "key": "yaoguang.page.ask",
    "type": "PAGE",
    "target": {
      "route": "/ask"
    },
    "requirement": {
      "mode": "ANY",
      "codes": [
        "yuheng:knowledge:read",
        "yaoguang.page.ask"
      ]
    },
    "i18n": {
      "pageCode": "yaoguang.web.permissions",
      "labelKey": "yaoguang.page.ask"
    }
  },
  {
    "key": "yaoguang.page.ask.eval",
    "type": "PAGE",
    "target": {
      "route": "/ask-eval"
    },
    "requirement": {
      "mode": "ANY",
      "codes": [
        "yuheng:knowledge:read",
        "yaoguang.page.ask.eval"
      ]
    },
    "i18n": {
      "pageCode": "yaoguang.web.permissions",
      "labelKey": "yaoguang.page.ask.eval"
    }
  },
  {
    "key": "yaoguang.page.ask.audit",
    "type": "PAGE",
    "target": {
      "route": "/ask-audit"
    },
    "requirement": {
      "mode": "ANY",
      "codes": [
        "yuheng:knowledge:read",
        "yaoguang.page.ask.audit"
      ]
    },
    "i18n": {
      "pageCode": "yaoguang.web.permissions",
      "labelKey": "yaoguang.page.ask.audit"
    }
  },
  {
    "key": "yaoguang.button.DatasourcesPage.probe",
    "type": "BUTTON",
    "target": {
      "component": "src/features/lakehouse/DatasourcesPage.tsx",
      "action": "probe"
    },
    "requirement": {
      "mode": "ANY",
      "codes": [
        "yuheng:knowledge:write",
        "yaoguang:dw:datasource:probe"
      ]
    },
    "i18n": {
      "pageCode": "yaoguang.web.permissions",
      "labelKey": "yaoguang.button.DatasourcesPage.probe"
    }
  },
  {
    "key": "yaoguang.button.DataCatalogPage.sync",
    "type": "BUTTON",
    "target": {
      "component": "src/features/lakehouse/DataCatalogPage.tsx",
      "action": "sync"
    },
    "requirement": {
      "mode": "ANY",
      "codes": [
        "yuheng:knowledge:write",
        "yaoguang:dw:catalog:sync"
      ]
    },
    "i18n": {
      "pageCode": "yaoguang.web.permissions",
      "labelKey": "yaoguang.button.DataCatalogPage.sync"
    }
  },
  {
    "key": "yaoguang.button.DataCatalogPage.write",
    "type": "BUTTON",
    "target": {
      "component": "src/features/lakehouse/DataCatalogPage.tsx",
      "action": "write"
    },
    "requirement": {
      "mode": "ANY",
      "codes": [
        "yuheng:knowledge:write",
        "yaoguang:dw:catalog:write"
      ]
    },
    "i18n": {
      "pageCode": "yaoguang.web.permissions",
      "labelKey": "yaoguang.button.DataCatalogPage.write"
    }
  },
  {
    "key": "yaoguang.button.DataCatalogPage.sample",
    "type": "BUTTON",
    "target": {
      "component": "src/features/lakehouse/DataCatalogPage.tsx",
      "action": "sample"
    },
    "requirement": {
      "mode": "ANY",
      "codes": [
        "yuheng:knowledge:write",
        "yaoguang:dw:catalog:sample"
      ]
    },
    "i18n": {
      "pageCode": "yaoguang.web.permissions",
      "labelKey": "yaoguang.button.DataCatalogPage.sample"
    }
  },
  {
    "key": "yaoguang.button.DatasetsPage.write",
    "type": "BUTTON",
    "target": {
      "component": "src/features/lakehouse/DatasetsPage.tsx",
      "action": "write"
    },
    "requirement": {
      "mode": "ANY",
      "codes": [
        "yuheng:knowledge:write",
        "yaoguang:dw:dataset:write"
      ]
    },
    "i18n": {
      "pageCode": "yaoguang.web.permissions",
      "labelKey": "yaoguang.button.DatasetsPage.write"
    }
  },
  {
    "key": "yaoguang.button.MetricsPage.write",
    "type": "BUTTON",
    "target": {
      "component": "src/features/lakehouse/MetricsPage.tsx",
      "action": "write"
    },
    "requirement": {
      "mode": "ANY",
      "codes": [
        "yuheng:knowledge:write",
        "yaoguang:dw:metric:write"
      ]
    },
    "i18n": {
      "pageCode": "yaoguang.web.permissions",
      "labelKey": "yaoguang.button.MetricsPage.write"
    }
  },
  {
    "key": "yaoguang.button.MetricsPage.publish",
    "type": "BUTTON",
    "target": {
      "component": "src/features/lakehouse/MetricsPage.tsx",
      "action": "publish"
    },
    "requirement": {
      "mode": "ANY",
      "codes": [
        "yuheng:knowledge:write",
        "yaoguang:dw:metric:publish"
      ]
    },
    "i18n": {
      "pageCode": "yaoguang.web.permissions",
      "labelKey": "yaoguang.button.MetricsPage.publish"
    }
  },
  {
    "key": "yaoguang.button.MetricsPage.preview",
    "type": "BUTTON",
    "target": {
      "component": "src/features/lakehouse/MetricsPage.tsx",
      "action": "preview"
    },
    "requirement": {
      "mode": "ANY",
      "codes": [
        "yuheng:knowledge:write",
        "yaoguang:dw:metric:preview"
      ]
    },
    "i18n": {
      "pageCode": "yaoguang.web.permissions",
      "labelKey": "yaoguang.button.MetricsPage.preview"
    }
  },
  {
    "key": "yaoguang.button.TermsPage.write",
    "type": "BUTTON",
    "target": {
      "component": "src/features/lakehouse/TermsPage.tsx",
      "action": "write"
    },
    "requirement": {
      "mode": "ANY",
      "codes": [
        "yuheng:knowledge:write",
        "yaoguang:dw:term:write"
      ]
    },
    "i18n": {
      "pageCode": "yaoguang.web.permissions",
      "labelKey": "yaoguang.button.TermsPage.write"
    }
  },
  {
    "key": "yaoguang.button.AskDataWorkspacePage.query",
    "type": "BUTTON",
    "target": {
      "component": "src/features/lakehouse/AskDataWorkspacePage.tsx",
      "action": "query"
    },
    "requirement": {
      "mode": "ANY",
      "codes": [
        "yuheng:knowledge:write",
        "yaoguang:dw:ask:query"
      ]
    },
    "i18n": {
      "pageCode": "yaoguang.web.permissions",
      "labelKey": "yaoguang.button.AskDataWorkspacePage.query"
    }
  },
  {
    "key": "yaoguang.button.AskEvalPage.run",
    "type": "BUTTON",
    "target": {
      "component": "src/features/lakehouse/AskEvalPage.tsx",
      "action": "run"
    },
    "requirement": {
      "mode": "ANY",
      "codes": [
        "yuheng:knowledge:write",
        "yaoguang:dw:ask:eval_run"
      ]
    },
    "i18n": {
      "pageCode": "yaoguang.web.permissions",
      "labelKey": "yaoguang.button.AskEvalPage.run"
    }
  },
  {
    "key": "yaoguang.button.AskAuditPage.read",
    "type": "BUTTON",
    "target": {
      "component": "src/features/lakehouse/AskAuditPage.tsx",
      "action": "read"
    },
    "requirement": {
      "mode": "ANY",
      "codes": [
        "yuheng:knowledge:read",
        "yaoguang:dw:ask:audit_read"
      ]
    },
    "i18n": {
      "pageCode": "yaoguang.web.permissions",
      "labelKey": "yaoguang.button.AskAuditPage.read"
    }
  }
] as const)

export const messages = defineMessages([
  {
    "pageCode": "yaoguang.web.permissions",
    "key": "yaoguang.app.console",
    "defaultLocale": "en-US",
    "defaults": {
      "en-US": "Administration console"
    }
  },
  {
    "pageCode": "yaoguang.web.permissions",
    "key": "yaoguang.page.login",
    "defaultLocale": "en-US",
    "defaults": {
      "en-US": "Sign in"
    }
  },
  {
    "pageCode": "yaoguang.web.permissions",
    "key": "yaoguang.button.KnowledgeBasePage.canWrite",
    "defaultLocale": "en-US",
    "defaults": {
      "en-US": "canWrite"
    }
  },
  {
    "pageCode": "yaoguang.web.permissions",
    "key": "yaoguang.button.KnowledgeBasePage.canAdmin",
    "defaultLocale": "en-US",
    "defaults": {
      "en-US": "canAdmin"
    }
  },
  {
    "pageCode": "yaoguang.web.permissions",
    "key": "yaoguang.button.KnowledgeBasesPage.canCreate",
    "defaultLocale": "en-US",
    "defaults": {
      "en-US": "canCreate"
    }
  },
  {
    "pageCode": "yaoguang.web.permissions",
    "key": "yaoguang.button.KnowledgeJobsPanel.canRetry",
    "defaultLocale": "en-US",
    "defaults": {
      "en-US": "canRetry"
    }
  },
  {
    "pageCode": "yaoguang.web.permissions",
    "key": "yaoguang.button.WikiPage.canWrite",
    "defaultLocale": "en-US",
    "defaults": {
      "en-US": "canWrite"
    }
  },
  {
    "pageCode": "yaoguang.web.permissions",
    "key": "yaoguang.menu.knowledge",
    "defaultLocale": "en-US",
    "defaults": {
      "en-US": "knowledge"
    }
  },
  {
    "pageCode": "yaoguang.web.permissions",
    "key": "yaoguang.page.knowledge",
    "defaultLocale": "en-US",
    "defaults": {
      "en-US": "KnowledgeBasesPage"
    }
  },
  {
    "pageCode": "yaoguang.web.permissions",
    "key": "yaoguang.page.knowledge.kbId",
    "defaultLocale": "en-US",
    "defaults": {
      "en-US": "KnowledgeBasePage"
    }
  },
  {
    "pageCode": "yaoguang.web.permissions",
    "key": "yaoguang.page.knowledge.kbId.wiki.pageId",
    "defaultLocale": "en-US",
    "defaults": {
      "en-US": "WikiPage"
    }
  },
  {
    "pageCode": "yaoguang.web.permissions",
    "key": "yaoguang.menu.group1",
    "defaultLocale": "en-US",
    "defaults": {
      "en-US": "Navigation group 1"
    }
  },
  {
    "pageCode": "yaoguang.web.permissions",
    "key": "yaoguang.page.dashboard",
    "defaultLocale": "en-US",
    "defaults": {
      "en-US": "知识库总览报表"
    }
  },
  {
    "pageCode": "yaoguang.web.permissions",
    "key": "yaoguang.page.categories",
    "defaultLocale": "en-US",
    "defaults": {
      "en-US": "知识分类字典"
    }
  },
  {
    "pageCode": "yaoguang.web.permissions",
    "key": "yaoguang.page.wiki",
    "defaultLocale": "en-US",
    "defaults": {
      "en-US": "企业 Wiki"
    }
  },
  {
    "pageCode": "yaoguang.web.permissions",
    "key": "yaoguang.page.assistant",
    "defaultLocale": "en-US",
    "defaults": {
      "en-US": "知识问答助手"
    }
  },
  {
    "pageCode": "yaoguang.web.permissions",
    "key": "yaoguang.page.retrieval",
    "defaultLocale": "en-US",
    "defaults": {
      "en-US": "召回与权限测试"
    }
  },
  {
    "pageCode": "yaoguang.web.permissions",
    "key": "yaoguang.page.jobs",
    "defaultLocale": "en-US",
    "defaults": {
      "en-US": "索引任务监控"
    }
  },
  {
    "pageCode": "yaoguang.web.permissions",
    "key": "yaoguang.page.graph",
    "defaultLocale": "en-US",
    "defaults": {
      "en-US": "知识图谱"
    }
  },
  {
    "pageCode": "yaoguang.web.permissions",
    "key": "yaoguang.page.datasources",
    "defaultLocale": "en-US",
    "defaults": {
      "en-US": "数据源"
    }
  },
  {
    "pageCode": "yaoguang.web.permissions",
    "key": "yaoguang.page.catalog",
    "defaultLocale": "en-US",
    "defaults": {
      "en-US": "数据目录"
    }
  },
  {
    "pageCode": "yaoguang.web.permissions",
    "key": "yaoguang.page.datasets",
    "defaultLocale": "en-US",
    "defaults": {
      "en-US": "数据集"
    }
  },
  {
    "pageCode": "yaoguang.web.permissions",
    "key": "yaoguang.page.metrics",
    "defaultLocale": "en-US",
    "defaults": {
      "en-US": "指标库"
    }
  },
  {
    "pageCode": "yaoguang.web.permissions",
    "key": "yaoguang.page.terms",
    "defaultLocale": "en-US",
    "defaults": {
      "en-US": "业务术语"
    }
  },
  {
    "pageCode": "yaoguang.web.permissions",
    "key": "yaoguang.page.ask",
    "defaultLocale": "en-US",
    "defaults": {
      "en-US": "问数助手"
    }
  },
  {
    "pageCode": "yaoguang.web.permissions",
    "key": "yaoguang.page.ask.eval",
    "defaultLocale": "en-US",
    "defaults": {
      "en-US": "问数评测"
    }
  },
  {
    "pageCode": "yaoguang.web.permissions",
    "key": "yaoguang.page.ask.audit",
    "defaultLocale": "en-US",
    "defaults": {
      "en-US": "查询审计"
    }
  },
  {
    "pageCode": "yaoguang.web.permissions",
    "key": "yaoguang.button.DatasourcesPage.probe",
    "defaultLocale": "en-US",
    "defaults": {
      "en-US": "probe"
    }
  },
  {
    "pageCode": "yaoguang.web.permissions",
    "key": "yaoguang.button.DataCatalogPage.sync",
    "defaultLocale": "en-US",
    "defaults": {
      "en-US": "sync"
    }
  },
  {
    "pageCode": "yaoguang.web.permissions",
    "key": "yaoguang.button.DataCatalogPage.write",
    "defaultLocale": "en-US",
    "defaults": {
      "en-US": "write"
    }
  },
  {
    "pageCode": "yaoguang.web.permissions",
    "key": "yaoguang.button.DataCatalogPage.sample",
    "defaultLocale": "en-US",
    "defaults": {
      "en-US": "sample"
    }
  },
  {
    "pageCode": "yaoguang.web.permissions",
    "key": "yaoguang.button.DatasetsPage.write",
    "defaultLocale": "en-US",
    "defaults": {
      "en-US": "write"
    }
  },
  {
    "pageCode": "yaoguang.web.permissions",
    "key": "yaoguang.button.MetricsPage.write",
    "defaultLocale": "en-US",
    "defaults": {
      "en-US": "write"
    }
  },
  {
    "pageCode": "yaoguang.web.permissions",
    "key": "yaoguang.button.MetricsPage.publish",
    "defaultLocale": "en-US",
    "defaults": {
      "en-US": "publish"
    }
  },
  {
    "pageCode": "yaoguang.web.permissions",
    "key": "yaoguang.button.MetricsPage.preview",
    "defaultLocale": "en-US",
    "defaults": {
      "en-US": "preview"
    }
  },
  {
    "pageCode": "yaoguang.web.permissions",
    "key": "yaoguang.button.TermsPage.write",
    "defaultLocale": "en-US",
    "defaults": {
      "en-US": "write"
    }
  },
  {
    "pageCode": "yaoguang.web.permissions",
    "key": "yaoguang.button.AskDataWorkspacePage.query",
    "defaultLocale": "en-US",
    "defaults": {
      "en-US": "query"
    }
  },
  {
    "pageCode": "yaoguang.web.permissions",
    "key": "yaoguang.button.AskEvalPage.run",
    "defaultLocale": "en-US",
    "defaults": {
      "en-US": "run"
    }
  },
  {
    "pageCode": "yaoguang.web.permissions",
    "key": "yaoguang.button.AskAuditPage.read",
    "defaultLocale": "en-US",
    "defaults": {
      "en-US": "read"
    }
  }
] as const)
