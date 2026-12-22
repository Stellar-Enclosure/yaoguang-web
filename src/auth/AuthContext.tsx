import {runtimePermissionScope} from '../runtimeConfig'
import {createContext, type PropsWithChildren, useCallback, useContext, useEffect, useMemo, useRef, useState} from 'react'
import type {PublicOAuthIdentity} from '@stellar-enclosure/stellar-enclosure-web-shared'
import {useQueryClient} from '@tanstack/react-query'
import {isPermissionSnapshot, snapshotContext, type PermissionSnapshot, type PermissionSnapshotContext} from '@stellar-enclosure/stellar-enclosure-web-shared/permissions'
import type {WorkspaceResource} from './workspaceResource'
import {
  isTianquanSessionActive,
  setTianquanSessionActive,
  subscribeAuthorizationFailure,
  workspaceAuth,
  workspaceOAuth,
  workspaceTransport,
} from './authTransport'
import {
  ensureTianquanAccessToken,
  TIANQUAN_SESSION_ISSUER,
} from './tianquanSession'

export const gatewayAuth = workspaceAuth.yaoguang
export const httpClient = workspaceTransport.yaoguang
export interface WorkspaceAuthorization {
  readonly identity: PublicOAuthIdentity
  readonly snapshot: PermissionSnapshot
  readonly binding: PermissionSnapshotContext
  readonly user: {readonly id: string; readonly tenantId: string; readonly identitySub: string}
}
type AuthState = {
  workspace: WorkspaceResource
  loading: boolean
  authorization?: WorkspaceAuthorization
  error?: string
  readonly permissionExpired: boolean
  login: (returnTo?: string) => Promise<void>
  logout: (sso?: boolean) => Promise<void>
  refreshAuthorization: () => Promise<void>
}
const AuthContext = createContext<AuthState | undefined>(undefined)
const PERMISSION_SNAPSHOT_EXPIRED = '页面权限已过期'
const SILENT_RENEW_LEAD_MS = 15_000

async function loadTianquanSessionAuthorization(
  requestEpoch: number,
  signal?: AbortSignal,
): Promise<WorkspaceAuthorization | null> {
  const token = await ensureTianquanAccessToken(signal)
  if (!token) return null
  const resp = await fetch('/tianquan/api/v1/tianquan/me/permissions', {
    headers: {Authorization: `Bearer ${token}`, Accept: 'application/json'},
    signal,
  })
  if (!resp.ok) return null
  const json = (await resp.json()) as {
    success?: boolean
    data?: {
      tenantId?: number
      tenantCode?: string
      superAdmin?: boolean
      userId?: number
      username?: string
      realName?: string
      subscribedApps?: string[]
    }
  }
  const me = json.data
  if (!json.success || !me || !me.tenantId) return null
  const canEnterYaoguang = Boolean(me.superAdmin) || (me.subscribedApps ?? []).includes('yaoguang')
  if (!canEnterYaoguang) return null
  const tenantId = String(me.tenantId)
  const scopeResponse = await fetch('/tianquan/api/v1/tianquan/me/data-scope?appCode=yaoguang', {
    headers: {Authorization: `Bearer ${token}`, Accept: 'application/json'},
    signal,
  })
  if (!scopeResponse.ok) throw new Error('当前应用权限不可用')
  const permissionView = (await scopeResponse.json()) as {
    success?: boolean
    data?: {tenantId?: number | string; username?: string; pageCodes?: string[]; actionCodes?: string[]}
  }
  const grant = permissionView.data
  if (!permissionView.success || !grant || String(grant.tenantId) !== tenantId
      || grant.username !== me.username || !Array.isArray(grant.pageCodes) || !Array.isArray(grant.actionCodes)) {
    throw new Error('当前应用权限与登录身份不匹配')
  }
  const permissionCodes = [...new Set([
    ...grant.pageCodes.filter(code => typeof code === 'string' && code.startsWith('yaoguang.page.')),
    ...grant.actionCodes.filter(code => typeof code === 'string' && code.startsWith('yaoguang:')),
  ])]
  const subject = (me.username || me.realName || (me.userId ? `user-${me.userId}` : 'user')).trim().slice(0, 256) || 'user'
  const expiresAt = Date.now() + 8 * 3600 * 1000
  const scope = runtimePermissionScope(import.meta.env.VITE_PERMISSION_NAMESPACE, import.meta.env.VITE_PERMISSION_ENVIRONMENT)
  const identity: PublicOAuthIdentity = {
    issuer: TIANQUAN_SESSION_ISSUER,
    subject,
    tenantId,
    clientId: 'yaoguang-web',
    resource: window.location.origin,
    accessExpiresAt: expiresAt,
  }
  const snapshot: PermissionSnapshot = {
    issuer: TIANQUAN_SESSION_ISSUER,
    subject,
    catalogScope: {
      catalogScopeId: tenantId,
      tenantId,
      businessCode: 'xingyuan',
      applicationCode: 'yaoguang',
      namespaceCode: scope.namespace || 'default',
      environment: scope.environment || 'test',
    },
    catalogVersion: '1',
    authVersion: '1',
    policyVersion: '1',
    activeRoleContext: {applicationCode: 'yaoguang', rootRoleIds: ['1'], effectiveRoleIds: ['1']},
    permissionCodes,
    snapshotExpiresAt: new Date(expiresAt).toISOString(),
  }
  return {
    identity,
    snapshot,
    binding: snapshotContext(snapshot, requestEpoch),
    user: {id: subject, tenantId, identitySub: subject},
  }
}

type WorkspaceAuthProps = PropsWithChildren<{resource?: WorkspaceResource}>
export const AuthProvider = ({children, resource = 'yaoguang'}: WorkspaceAuthProps) =>
  <WorkspaceAuthProvider key={resource} resource={resource}>{children}</WorkspaceAuthProvider>

const WorkspaceAuthProvider = ({children, resource}: PropsWithChildren<{resource: WorkspaceResource}>) => {
  const authClient = workspaceAuth[resource]
  const [loading, setLoading] = useState(true)
  const [authorization, setAuthorization] = useState<WorkspaceAuthorization>()
  const [error, setError] = useState<string>()
  const generation = useRef(0)
  const pending = useRef<AbortController | null>(null)
  const pendingLogin = useRef<AbortController | null>(null)
  const queryClient = useQueryClient()
  const clearAuthorization = useCallback(() => {
    generation.current += 1
    pending.current?.abort()
    setTianquanSessionActive(false)
    queryClient.clear()
    setAuthorization(undefined)
    setLoading(false)
    return generation.current
  }, [queryClient])
  const refreshAuthorization = useCallback(async () => {
    const serial = clearAuthorization()
    const controller = new AbortController()
    pending.current = controller
    setLoading(true)
    setError(undefined)
    const capture = authClient.context.capture(controller.signal)
    try {
      if (resource === 'yaoguang') {
        try {
          const tianquan = await loadTianquanSessionAuthorization(capture.epoch, capture.signal)
          capture.assertCurrent()
          if (tianquan && serial === generation.current) {
            setTianquanSessionActive(true)
            setAuthorization(tianquan)
            return
          }
        } catch (tianquanFailure) {
          if (tianquanFailure instanceof DOMException && tianquanFailure.name === 'AbortError') {
            throw tianquanFailure
          }
          // Fall back to standard OAuth2 gateway auth below
        }
      }
      const identity = await authClient.identity(capture.signal)
      capture.assertCurrent()
      if (serial !== generation.current || !identity) return
      const envelope = await workspaceTransport[resource].request<unknown>('/api/v1/authorization/effective-permissions', {signal: capture.signal})
      capture.assertCurrent()
      const snapshot = typeof envelope === 'object' && envelope !== null && 'success' in envelope
        ? (envelope as {success: unknown; data?: unknown}).success === true ? (envelope as {data?: unknown}).data : null : envelope
      const scope = runtimePermissionScope(import.meta.env.VITE_PERMISSION_NAMESPACE, import.meta.env.VITE_PERMISSION_ENVIRONMENT)
      if (!isPermissionSnapshot(snapshot) || snapshot.issuer !== identity.issuer || snapshot.subject !== identity.subject
        || snapshot.catalogScope.tenantId !== identity.tenantId || snapshot.catalogScope.businessCode !== 'xingyuan'
        || snapshot.catalogScope.applicationCode !== resource
        || snapshot.catalogScope.namespaceCode !== scope.namespace
        || snapshot.catalogScope.environment !== scope.environment
        || !(Date.parse(snapshot.snapshotExpiresAt) > Date.now())) throw new Error('当前权限快照与应用身份或部署范围不一致')
      if (serial !== generation.current) return
      setAuthorization({identity, snapshot, binding: snapshotContext(snapshot, capture.epoch),
        user: {id: identity.subject, tenantId: identity.tenantId, identitySub: identity.subject}})
    } catch (failure) {
      if (serial === generation.current) {
        setAuthorization(undefined)
        setError(failure instanceof Error ? failure.message : '权限视图不可用')
      }
      throw failure
    } finally {
      if (pending.current === controller) pending.current = null
      if (serial === generation.current) setLoading(false)
    }
  }, [authClient, resource, clearAuthorization])
  const login = useCallback(async (returnTo = resource === 'yaoguang' ? '/knowledge' : '/dashboard') => {
    if (pendingLogin.current) return
    const operation = new AbortController()
    pendingLogin.current = operation
    clearAuthorization()
    setError(undefined)
    try {
      if (await authClient.login(returnTo, operation.signal)) await refreshAuthorization()
    } catch (failure) {
      if (!operation.signal.aborted) setError(failure instanceof Error ? failure.message : '登录失败')
    } finally {
      if (pendingLogin.current === operation) pendingLogin.current = null
    }
  }, [authClient, clearAuthorization, refreshAuthorization, resource])
  const logout = useCallback(async (sso = false) => {
    const serial = clearAuthorization()
    pendingLogin.current?.abort()
    setError(undefined)
    try {
      workspaceOAuth.logout(sso)
    } catch (failure) {
      if (serial === generation.current) setError(failure instanceof Error ? failure.message : '统一身份退出失败')
    }
  }, [clearAuthorization])
  useEffect(() => {
    const unsubscribeFailure = subscribeAuthorizationFailure(resource, status => {
      clearAuthorization()
      setError(status === 403 ? '当前身份无权访问此工作区' : undefined)
    })
    const unsubscribeEpoch = authClient.context.subscribe(() => {
      clearAuthorization()
      setError(undefined)
    })
    let active = true
    queueMicrotask(() => { if (active) void refreshAuthorization().catch(() => undefined) })
    return () => {
      active = false
      unsubscribeFailure()
      unsubscribeEpoch()
      generation.current += 1
      pending.current?.abort()
      pendingLogin.current?.abort()
      authClient.context.invalidate()
      queryClient.clear()
    }
  }, [refreshAuthorization, clearAuthorization, authClient, queryClient, resource])
  const latestExpiresAt = useRef(0)
  const silentRefreshAuthorization = useCallback(async (expectedGeneration: number, expectedEpoch: number) => {
    const controller = new AbortController()
    const capture = authClient.context.capture(controller.signal)
    if (capture.epoch !== expectedEpoch) return
    try {
      if (resource === 'yaoguang' && isTianquanSessionActive()) {
        const tianquan = await loadTianquanSessionAuthorization(capture.epoch, capture.signal)
        capture.assertCurrent()
        if (expectedGeneration !== generation.current || !tianquan) return
        latestExpiresAt.current = Date.parse(tianquan.snapshot.snapshotExpiresAt)
        setAuthorization(tianquan)
        return
      }
      const identity = await authClient.identity(capture.signal)
      capture.assertCurrent()
      if (expectedGeneration !== generation.current || !identity) return
      const envelope = await workspaceTransport[resource].request<unknown>('/api/v1/authorization/effective-permissions', {signal: capture.signal})
      capture.assertCurrent()
      const snapshot = typeof envelope === 'object' && envelope !== null && 'success' in envelope
        ? (envelope as {success: unknown; data?: unknown}).success === true ? (envelope as {data?: unknown}).data : null : envelope
      const scope = runtimePermissionScope(import.meta.env.VITE_PERMISSION_NAMESPACE, import.meta.env.VITE_PERMISSION_ENVIRONMENT)
      if (!isPermissionSnapshot(snapshot) || snapshot.issuer !== identity.issuer || snapshot.subject !== identity.subject
        || snapshot.catalogScope.tenantId !== identity.tenantId || snapshot.catalogScope.businessCode !== 'xingyuan'
        || snapshot.catalogScope.applicationCode !== resource
        || snapshot.catalogScope.namespaceCode !== scope.namespace
        || snapshot.catalogScope.environment !== scope.environment
        || !(Date.parse(snapshot.snapshotExpiresAt) > Date.now())) throw new Error('当前权限快照与应用身份或部署范围不一致')
      if (expectedGeneration !== generation.current) return
      latestExpiresAt.current = Date.parse(snapshot.snapshotExpiresAt)
      setAuthorization({identity, snapshot, binding: snapshotContext(snapshot, capture.epoch),
        user: {id: identity.subject, tenantId: identity.tenantId, identitySub: identity.subject}})
    } catch {
      // If silent renewal fails, the hard expiry timer below will surface the error cleanly.
    }
  }, [authClient, resource])
  useEffect(() => {
    if (!authorization) return
    const currentGeneration = generation.current
    const expectedEpoch = authorization.binding.requestEpoch
    const expiresAt = Date.parse(authorization.snapshot.snapshotExpiresAt)
    latestExpiresAt.current = expiresAt
    const remaining = expiresAt - Date.now()
    let renewing = false
    const triggerSilentRefresh = () => {
      if (renewing || generation.current !== currentGeneration || authClient.context.epoch !== expectedEpoch) return
      renewing = true
      void silentRefreshAuthorization(currentGeneration, expectedEpoch).finally(() => { renewing = false })
    }
    const silentDelay = Math.max(1_000, Math.min(remaining - SILENT_RENEW_LEAD_MS, 2_147_483_647))
    const silentRenew = setTimeout(triggerSilentRefresh, silentDelay)
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible' && Date.now() >= expiresAt - SILENT_RENEW_LEAD_MS) {
        triggerSilentRefresh()
      }
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    const deadline = setTimeout(() => {
      if (generation.current !== currentGeneration || authClient.context.epoch !== expectedEpoch || Date.now() < latestExpiresAt.current) return
      clearAuthorization()
      setError(PERMISSION_SNAPSHOT_EXPIRED)
    }, Math.max(1, Math.min(remaining, 2_147_483_647)))
    return () => {
      clearTimeout(silentRenew)
      clearTimeout(deadline)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [authorization, authClient, clearAuthorization, silentRefreshAuthorization])
  const value = useMemo(() => ({workspace: resource, loading, authorization, error,
    permissionExpired: error === PERMISSION_SNAPSHOT_EXPIRED, login, logout, refreshAuthorization}),
    [resource, loading, authorization, error, login, logout, refreshAuthorization])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
export const useAuth = (): AuthState => {
  const value = useContext(AuthContext)
  if (!value) throw new Error('AuthProvider is required')
  return value
}
