import type {PropsWithChildren} from 'react'
import {useQuery} from '@tanstack/react-query'
import {Alert, Button} from 'antd'
import {workspaceApi} from '../../api/workspace'
import {LoadingBlock, QueryFailure} from '../../components/QueryState'
import {useYaoguangPageI18n} from '../../i18n/tianshuI18n'

const MESSAGES = {
  'zh-CN': {page: '缺少页面权限：{code}', action: '缺少操作权限：{code}', retry: '重试'},
  'en-US': {page: 'Missing page permission: {code}', action: 'Missing action permission: {code}', retry: 'Retry'},
} as const

// The general knowledge capability grants entry to the app. RAG execution uses
// the current tenant's authoritative page/action grants, never inferred roles.
export const WorkspaceRagGate = ({kind, children}: PropsWithChildren<{readonly kind: 'retrieval' | 'assistant'}>) => {
  const {t} = useYaoguangPageI18n('rag_access', MESSAGES)
  const scope = useQuery({queryKey: ['workspace', 'my-data-scope'],
    queryFn: ({signal}) => workspaceApi.myDataScope(signal), retry: false})
  if (scope.isPending) return <LoadingBlock />
  if (scope.isError) return <QueryFailure error={scope.error} retry={() => void scope.refetch()} />
  const pageCode = `yaoguang.page.${kind}`
  const actionCode = kind === 'retrieval' ? 'yaoguang:rag:retrieve' : 'yaoguang:rag:ask'
  const admin = scope.data.superAdmin || scope.data.tenantAdmin
  const missing = !admin && !scope.data.pageCodes?.includes(pageCode) ? 'page'
    : !admin && !scope.data.actionCodes?.includes(actionCode) ? 'action' : undefined
  if (missing) return <Alert showIcon type="warning" title={t(missing, {code: missing === 'page' ? pageCode : actionCode})}
    action={<Button onClick={() => void scope.refetch()}>{t('retry')}</Button>} />
  return children
}
