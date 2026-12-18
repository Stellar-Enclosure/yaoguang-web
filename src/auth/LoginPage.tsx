import {Alert, Button, Card, Result, Spin, Typography} from 'antd'
import {Navigate, useLocation} from 'react-router-dom'
import {useState} from 'react'
import {useYaoguangPageI18n} from '../i18n/tianshuI18n'
import {useAuth} from './AuthContext'
import {workspaceAuth} from './authTransport'
import {workspaceResource} from './workspaceResource'

const LOGIN_FALLBACK = {
  'zh-CN': {
    permissionExpired: '页面权限已过期',
    refreshPermission: '刷新权限',
    enteringApp: '正在进入应用',
    accessDenied: '当前身份无权访问',
    sessionExpired: '当前登录已失效',
    temporarilyUnavailable: '暂时无法打开应用',
    reloginInPortal: '请返回门户重新登录。',
    retry: '重试',
    yaoguangTitle: '知识库与 Wiki',
    yuhengTitle: 'Yuheng Admin',
    ssoPrompt: '使用统一身份登录当前工作区。',
    ssoLoginBtn: '使用统一身份登录',
    recheckPermissions: '重新检查权限',
    openStandaloneAuth: '打开独立授权入口',
  },
  'en-US': {
    permissionExpired: 'Page permissions have expired',
    refreshPermission: 'Refresh Permissions',
    enteringApp: 'Opening application...',
    accessDenied: 'Access denied for current identity',
    sessionExpired: 'Your session has expired',
    temporarilyUnavailable: 'Unable to open application right now',
    reloginInPortal: 'Please return to Portal and sign in again.',
    retry: 'Retry',
    yaoguangTitle: 'Knowledge & Wiki',
    yuhengTitle: 'Yuheng Admin',
    ssoPrompt: 'Sign in to this workspace with SSO.',
    ssoLoginBtn: 'Sign in with SSO',
    recheckPermissions: 'Recheck Permissions',
    openStandaloneAuth: 'Open Standalone Authorization',
  },
} as const

export const LoginPage = () => {
  const {t} = useYaoguangPageI18n('auth', LOGIN_FALLBACK)
  const auth = useAuth()
  const location = useLocation()
  const [pending, setPending] = useState(false)
  const from: unknown = location.state?.from
  const destination = typeof from === 'string' && /^\/[A-Za-z0-9/._~-]*$/.test(from)
    && !from.startsWith('//') && !from.split('/').some(segment => segment === '.' || segment === '..')
    && from !== '/login' && workspaceResource(from) === auth.workspace
    ? from : auth.workspace === 'yaoguang' ? '/knowledge' : '/dashboard'
  if (auth.authorization && !auth.loading) return <Navigate replace to={destination} />
  const login = async () => {
    setPending(true)
    try { await auth.login(destination) } finally { setPending(false) }
  }
  if (auth.permissionExpired) return <Result status="warning" title={t('permissionExpired')}
    extra={<Button type="primary" onClick={() => void auth.refreshAuthorization().catch(() => undefined)}>{t('refreshPermission')}</Button>} />
  const grant = workspaceAuth[auth.workspace]
  if (grant.isEmbedded()) {
    if (auth.loading) return <Spin fullscreen description={t('enteringApp')} />
    const denied = auth.error === 'AUTHORIZATION_REJECTED' || auth.error === '当前身份无权访问此工作区'
    const expired = !auth.error || auth.error === 'AUTHORIZATION_REQUIRED'
    return <Result status={denied ? '403' : 'warning'}
      title={denied ? t('accessDenied') : expired ? t('sessionExpired') : t('temporarilyUnavailable')}
      subTitle={expired ? t('reloginInPortal') : undefined}
      extra={!denied && !expired && <Button onClick={() => void auth.refreshAuthorization().catch(() => undefined)}>{t('retry')}</Button>} />
  }
  const standaloneUrl = grant.standaloneUrl()
  return (
    <main className="login-shell">
      <Card className="login-card">
        <Typography.Title level={2}>{auth.workspace === 'yaoguang' ? t('yaoguangTitle') : t('yuhengTitle')}</Typography.Title>
        <Typography.Paragraph type="secondary">
          {t('ssoPrompt')}
        </Typography.Paragraph>
        {auth.error && <Alert type="warning" showIcon title={auth.error} />}
        <Button block type="primary" loading={auth.loading || pending} onClick={() => void login()}>
          {t('ssoLoginBtn')}
        </Button>
        {auth.error && <Button type="link" onClick={() => void auth.refreshAuthorization().catch(() => undefined)}>{t('recheckPermissions')}</Button>}
        {standaloneUrl && <Button type="link" href={standaloneUrl} target="_blank" rel="noopener">{t('openStandaloneAuth')}</Button>}
      </Card>
    </main>
  )
}
