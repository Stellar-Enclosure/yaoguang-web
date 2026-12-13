import type {PermissionSnapshot} from '@stellar-enclosure/stellar-enclosure-web-shared/permissions'

export const TIANQUAN_SESSION_ISSUER = 'https://tianquan.stellar.internal/session'
export const TIANQUAN_TOKEN_KEY = 'stellar.tianquan.access_token'
export const TIANQUAN_YAOGUANG_PERMS = [
  'yuheng:knowledge:read',
  'yuheng:knowledge:write',
  'yuheng:knowledge:admin',
] as const

export function readTianquanAccessToken(): string | null {
  try {
    const direct = localStorage.getItem(TIANQUAN_TOKEN_KEY)
    if (direct) return direct
  } catch {
    // Ignore storage restrictions
  }
  try {
    if (typeof window !== 'undefined' && window.parent && window.parent !== window) {
      return window.parent.localStorage.getItem(TIANQUAN_TOKEN_KEY)
    }
  } catch {
    // Ignore cross-origin parent restrictions
  }
  return null
}

export function isTianquanSessionSnapshot(snapshot?: PermissionSnapshot | null): boolean {
  return snapshot?.issuer === TIANQUAN_SESSION_ISSUER
}
