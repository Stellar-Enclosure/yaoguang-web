import {DashboardLoading} from '@stellar-enclosure/stellar-enclosure-web-shared'
import {Result, Spin} from 'antd'
import {Navigate, useLocation} from 'react-router-dom'
import type {PropsWithChildren} from 'react'
import {useAuth} from './AuthContext'
import {LoginPage} from './LoginPage'
import {workspaceAuth} from './authTransport'
import {workspaceLoginPath} from './workspaceResource'
import {type Capability, useCapability} from '../app/capabilities'
import {useYaoguangPageI18n} from '../i18n/tianshuI18n'

const GUARD_FALLBACK = {
  'zh-CN': {
    verifyingSession: '校验登录态',
    missingCapability: '当前账号缺少 {capability} 能力',
  },
  'en-US': {
    verifyingSession: 'Verifying session',
    missingCapability: 'Current account lacks capability: {capability}',
  },
} as const

const isDashboardPath = (pathname: string): boolean => {
  const normalized = pathname.replace(/\/+$/, '') || '/'
  return normalized === '/' || normalized === '/workbench' || normalized === '/dashboard' || normalized === '/overview'
}

export const RequireAuth = ({ children }: PropsWithChildren) => {
  const {t} = useYaoguangPageI18n('auth', GUARD_FALLBACK)
  const auth = useAuth()
  const location = useLocation()
  if (auth.loading) {
    const description = t('verifyingSession')
    if (isDashboardPath(location.pathname)) {
      return (
        <div style={{width: '100%', height: '100%', padding: 12, boxSizing: 'border-box', overflowY: 'auto'}}>
          <DashboardLoading
            loading
            description={description}
            kpiCount={6}
            chartColumns={[14, 10]}
            tableColumns={[12, 12]}
          />
        </div>
      )
    }
    return (
      <div
        role="status"
        aria-live="polite"
        style={{
          flex: '1 1 0%',
          width: '100%',
          height: '100%',
          minHeight: 320,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24,
          boxSizing: 'border-box',
        }}
      >
        <Spin size="large" description={description} />
      </div>
    )
  }
  if (!auth.authorization) {
    if (workspaceAuth[auth.workspace].isEmbedded()) return <LoginPage />
    return <Navigate replace to={workspaceLoginPath(auth.workspace)} state={{ from: location.pathname }} />
  }
  return children
}

export const RequireCapability = ({
  capability,
  children,
}: PropsWithChildren<{ capability: Capability }>) => {
  const {t} = useYaoguangPageI18n('auth', GUARD_FALLBACK)
  const allowed = useCapability(capability)
  if (!allowed) {
    return (
      <Result
        status="403"
        title="403"
        subTitle={t('missingCapability', {capability})}
      />
    )
  }
  return children
}
