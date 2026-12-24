import {
  TIANQUAN_SESSION_HINT_KEY,
  TIANQUAN_SESSION_ISSUER,
  TIANQUAN_TOKEN_KEY,
  clearStandaloneTianquanToken,
  ensureTianquanAccessToken,
  readTianquanAccessToken,
  resetTianquanSessionForTest,
  type StellarTianquanAuthBridge,
} from '@stellar-enclosure/stellar-enclosure-web-shared'
import type { PermissionSnapshot } from '@stellar-enclosure/stellar-enclosure-web-shared/permissions'

export {
  TIANQUAN_SESSION_HINT_KEY,
  TIANQUAN_SESSION_ISSUER,
  TIANQUAN_TOKEN_KEY,
  clearStandaloneTianquanToken,
  ensureTianquanAccessToken,
  readTianquanAccessToken,
  resetTianquanSessionForTest,
  type StellarTianquanAuthBridge,
}

export function isTianquanSessionSnapshot(snapshot?: PermissionSnapshot | null): boolean {
  return snapshot?.issuer === TIANQUAN_SESSION_ISSUER
}
