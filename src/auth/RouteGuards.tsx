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

export const RequireAuth = ({ children }: PropsWithChildren) => {
  const {t} = useYaoguangPageI18n('auth', GUARD_FALLBACK)
  const auth = useAuth()
  const location = useLocation()
  if (auth.loading) return <div role="status" aria-live="polite" style={{padding: 24}}><Spin description={t('verifyingSession')} /></div>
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
