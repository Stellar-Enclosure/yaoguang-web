import {changeLanguage} from '@stellar-enclosure/stellar-enclosure-web-shared'
import i18next from 'i18next'
import {useCallback, useEffect, useMemo, useState, useSyncExternalStore} from 'react'

export type YaoguangLocale = 'zh-CN' | 'en-US'

export const LOCALE_STORAGE_KEY = 'stellar.portal.tianshu.locale'
export const LOCALE_CHANGE_EVENT = 'stellar:locale-change'
export const SUPPORTED_LOCALES: readonly YaoguangLocale[] = ['zh-CN', 'en-US']
const RUNTIME_CACHE_TTL_MS = 30_000
const RUNTIME_FAILURE_BACKOFF_MS = 5_000

export interface TianshuLocaleHost {
  readonly getPreferredLocale?: () => string | undefined
  readonly connect?: (connection: {
    locale: string
    locales: readonly string[]
    changeLocale: (locale: string) => Promise<boolean>
  }) => () => void
}

interface HostTokenBridge {
  readonly getAccessToken?: () => string | null
}

interface WujieLocaleWindow extends Window {
  $wujie?: {
    props?: {
      tianshuLocaleHost?: TianshuLocaleHost
    }
  }
  __STELLAR_TIANQUAN_AUTH__?: HostTokenBridge
}

export type YaoguangMessageDict<K extends string = string> = Readonly<Record<K, string>>

export interface YaoguangBilingualFallback<K extends string = string> {
  readonly 'zh-CN': YaoguangMessageDict<K>
  readonly 'en-US': YaoguangMessageDict<K>
}

export interface YaoguangPageI18n<K extends string = string> {
  readonly locale: YaoguangLocale
  readonly isEn: boolean
  readonly setLocale: (next: YaoguangLocale) => void
  readonly toggleLocale: () => void
  readonly messages: Readonly<Record<K, string>>
  readonly t: (key: K, params?: Readonly<Record<string, string | number>>) => string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function normalizeYaoguangLocale(raw: unknown): YaoguangLocale {
  return typeof raw === 'string' && raw.trim().toLowerCase().startsWith('en')
    ? 'en-US'
    : 'zh-CN'
}

export function getPortalLocaleHost(): TianshuLocaleHost | undefined {
  if (typeof window === 'undefined') return undefined
  return (window as WujieLocaleWindow).$wujie?.props?.tianshuLocaleHost
}

export function readStoredYaoguangLocale(): YaoguangLocale {
  if (typeof window === 'undefined') return 'zh-CN'
  const hostPref = getPortalLocaleHost()?.getPreferredLocale?.()
  if (hostPref) {
    return normalizeYaoguangLocale(hostPref)
  }
  try {
    const own = window.localStorage.getItem(LOCALE_STORAGE_KEY)
    if (own) return normalizeYaoguangLocale(own)
  } catch {
    // Ignore storage restrictions
  }
  try {
    if (window.parent && window.parent !== window) {
      const parentVal = window.parent.localStorage.getItem(LOCALE_STORAGE_KEY)
      if (parentVal) return normalizeYaoguangLocale(parentVal)
    }
  } catch {
    // Ignore cross-origin parent restrictions
  }
  return 'zh-CN'
}

function syncSharedI18n(locale: YaoguangLocale): void {
  try {
    if (i18next.isInitialized && i18next.language !== locale) {
      void changeLanguage(locale)
    }
  } catch {
    // Ignore when i18next has not been initialized in isolated unit tests
  }
}

let activeLocale: YaoguangLocale = readStoredYaoguangLocale()
let hasLiveLocaleState = false
const localeListeners = new Set<() => void>()
let detachGlobalBridge: (() => void) | undefined

function notifyLocaleListeners(): void {
  for (const listener of localeListeners) {
    listener()
  }
}

export function applyYaoguangLocale(
  next: YaoguangLocale,
  persistAndDispatch = true,
): void {
  activeLocale = next
  hasLiveLocaleState = true
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next)
    } catch {
      // Ignore storage access errors
    }
    try {
      document.documentElement.lang = next
    } catch {
      // Ignore non-DOM environments
    }
    if (persistAndDispatch) {
      try {
        window.dispatchEvent(new CustomEvent(LOCALE_CHANGE_EVENT, {detail: next}))
      } catch {
        // Ignore event dispatch errors
      }
      try {
        if (window.parent && window.parent !== window) {
          window.parent.localStorage.setItem(LOCALE_STORAGE_KEY, next)
          window.parent.dispatchEvent(new CustomEvent(LOCALE_CHANGE_EVENT, {detail: next}))
        }
      } catch {
        // Ignore cross-origin parent restrictions
      }
    }
  }
  syncSharedI18n(next)
  notifyLocaleListeners()
}

function attachGlobalLocaleBridge(): () => void {
  if (typeof window === 'undefined') return () => {}

  activeLocale = readStoredYaoguangLocale()
  hasLiveLocaleState = true
  syncSharedI18n(activeLocale)

  const handleStorage = (ev: StorageEvent) => {
    if (ev.key !== null && ev.key !== LOCALE_STORAGE_KEY) return
    const next = ev.newValue ? normalizeYaoguangLocale(ev.newValue) : readStoredYaoguangLocale()
    if (next !== activeLocale) {
      applyYaoguangLocale(next, false)
    }
  }

  const handleCustomEvent = (ev: Event) => {
    const detail = (ev as CustomEvent<unknown>).detail
    const next =
      typeof detail === 'string'
        ? normalizeYaoguangLocale(detail)
        : isRecord(detail) && typeof detail.locale === 'string'
          ? normalizeYaoguangLocale(detail.locale)
          : readStoredYaoguangLocale()
    if (next !== activeLocale) {
      applyYaoguangLocale(next, false)
    }
  }

  window.addEventListener('storage', handleStorage)
  window.addEventListener(LOCALE_CHANGE_EVENT, handleCustomEvent)

  let removeParentListeners: (() => void) | undefined
  try {
    if (window.parent && window.parent !== window) {
      const parentWin = window.parent
      parentWin.addEventListener(LOCALE_CHANGE_EVENT, handleCustomEvent)
      parentWin.addEventListener('storage', handleStorage)
      removeParentListeners = () => {
        try {
          parentWin.removeEventListener(LOCALE_CHANGE_EVENT, handleCustomEvent)
          parentWin.removeEventListener('storage', handleStorage)
        } catch {
          // Ignore cross-origin parent cleanup errors
        }
      }
    }
  } catch {
    // Ignore cross-origin parent restrictions
  }

  const host = getPortalLocaleHost()
  const disconnectHost = host?.connect?.({
    locale: activeLocale,
    locales: SUPPORTED_LOCALES,
    changeLocale: async (incoming: string) => {
      const normalized = normalizeYaoguangLocale(incoming)
      applyYaoguangLocale(normalized, false)
      return true
    },
  })

  return () => {
    window.removeEventListener('storage', handleStorage)
    window.removeEventListener(LOCALE_CHANGE_EVENT, handleCustomEvent)
    removeParentListeners?.()
    disconnectHost?.()
  }
}

function subscribeLocale(listener: () => void): () => void {
  if (localeListeners.size === 0) {
    detachGlobalBridge = attachGlobalLocaleBridge()
  }
  localeListeners.add(listener)
  return () => {
    localeListeners.delete(listener)
    if (localeListeners.size === 0) {
      detachGlobalBridge?.()
      detachGlobalBridge = undefined
      hasLiveLocaleState = false
    }
  }
}

function getLocaleSnapshot(): YaoguangLocale {
  if (!hasLiveLocaleState) {
    return readStoredYaoguangLocale()
  }
  return activeLocale
}

function getServerLocaleSnapshot(): YaoguangLocale {
  return 'zh-CN'
}

export function useYaoguangLocale() {
  const locale = useSyncExternalStore(
    subscribeLocale,
    getLocaleSnapshot,
    getServerLocaleSnapshot,
  )

  const setLocale = useCallback((next: YaoguangLocale) => {
    applyYaoguangLocale(next, true)
  }, [])

  const toggleLocale = useCallback(() => {
    const current = getLocaleSnapshot()
    applyYaoguangLocale(current === 'en-US' ? 'zh-CN' : 'en-US', true)
  }, [])

  return {
    locale,
    isEn: locale === 'en-US',
    setLocale,
    toggleLocale,
  }
}

// ==================== Tianshu I18n v2 Runtime Page Overrides ====================

interface RuntimePageCacheEntry {
  readonly overrides: Readonly<Record<string, string>>
  readonly expiresAt: number
}

const EMPTY_OVERRIDES: Readonly<Record<string, string>> = Object.freeze({})
const runtimePageCache = new Map<string, RuntimePageCacheEntry>()
const runtimeInFlight = new Map<string, Promise<Readonly<Record<string, string>>>>()

function readReadOnlyHostAccessToken(): string | null {
  if (typeof window === 'undefined') return null
  const win = window as WujieLocaleWindow
  try {
    const direct = win.__STELLAR_TIANQUAN_AUTH__?.getAccessToken?.()
    if (direct) return direct
  } catch {
    // Ignore
  }
  try {
    if (win.parent && win.parent !== window) {
      const parentToken = (win.parent as WujieLocaleWindow).__STELLAR_TIANQUAN_AUTH__?.getAccessToken?.()
      if (parentToken) return parentToken
    }
  } catch {
    // Ignore cross-origin parent restrictions
  }
  return null
}

function extractRuntimeOverrides(
  payload: unknown,
  pageCode: string,
): Readonly<Record<string, string>> {
  if (!isRecord(payload)) return EMPTY_OVERRIDES
  if (payload.success === false) return EMPTY_OVERRIDES
  const data = isRecord(payload.data) ? payload.data : payload
  const merged: Record<string, string> = {}

  const applyMap = (node: unknown) => {
    if (!isRecord(node)) return
    for (const [k, v] of Object.entries(node)) {
      if (typeof v === 'string' && v.trim() !== '') {
        merged[k] = v
      }
    }
  }

  if (isRecord(data.pages)) {
    applyMap(data.pages.common)
    if (pageCode !== 'common') {
      applyMap(data.pages[pageCode])
    }
  }

  if (isRecord(data.elements)) {
    const commonPrefix = 'common.'
    const pagePrefix = `${pageCode}.`
    for (const [rawKey, rawVal] of Object.entries(data.elements)) {
      if (typeof rawVal !== 'string' || rawVal.trim() === '') continue
      if (rawKey.startsWith(pagePrefix)) {
        merged[rawKey.slice(pagePrefix.length)] = rawVal
      } else if (rawKey.startsWith(commonPrefix)) {
        const bare = rawKey.slice(commonPrefix.length)
        if (!(bare in merged)) {
          merged[bare] = rawVal
        }
      } else if (!(rawKey in merged)) {
        merged[rawKey] = rawVal
      }
    }
  }

  return Object.keys(merged).length > 0 ? merged : EMPTY_OVERRIDES
}

function getFreshCachedOverrides(cacheKey: string): Readonly<Record<string, string>> | undefined {
  const entry = runtimePageCache.get(cacheKey)
  if (!entry) return undefined
  if (Date.now() < entry.expiresAt) {
    return entry.overrides
  }
  return undefined
}

async function fetchRuntimePageOverrides(
  pageCode: string,
  locale: YaoguangLocale,
): Promise<Readonly<Record<string, string>>> {
  const cacheKey = `${locale}::${pageCode}`
  const cached = getFreshCachedOverrides(cacheKey)
  if (cached !== undefined) return cached

  const existing = runtimeInFlight.get(cacheKey)
  if (existing) return existing

  if (typeof globalThis.fetch !== 'function') {
    return EMPTY_OVERRIDES
  }

  const pageCodes = pageCode === 'common' ? 'common' : `common,${pageCode}`
  const url = `/tianshu/api/v1/tianshu/i18n/runtime/pages?pageCodes=${encodeURIComponent(pageCodes).replace(/%2C/g, ',')}&locale=${encodeURIComponent(locale)}&appCode=yaoguang`

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Accept-Language': locale,
  }
  const hostToken = readReadOnlyHostAccessToken()
  if (hostToken) {
    headers.Authorization = `Bearer ${hostToken}`
  }

  const promise = (async (): Promise<Readonly<Record<string, string>>> => {
    try {
      const resp = await globalThis.fetch(url, {
        method: 'GET',
        headers,
        credentials: 'same-origin',
      })
      if (!resp.ok) {
        runtimePageCache.set(cacheKey, {
          overrides: EMPTY_OVERRIDES,
          expiresAt: Date.now() + RUNTIME_FAILURE_BACKOFF_MS,
        })
        return EMPTY_OVERRIDES
      }
      const payload: unknown = await resp.json()
      const overrides = extractRuntimeOverrides(payload, pageCode)
      runtimePageCache.set(cacheKey, {
        overrides,
        expiresAt: Date.now() + RUNTIME_CACHE_TTL_MS,
      })
      return overrides
    } catch {
      runtimePageCache.set(cacheKey, {
        overrides: EMPTY_OVERRIDES,
        expiresAt: Date.now() + RUNTIME_FAILURE_BACKOFF_MS,
      })
      return EMPTY_OVERRIDES
    } finally {
      runtimeInFlight.delete(cacheKey)
    }
  })()

  runtimeInFlight.set(cacheKey, promise)
  return promise
}

function interpolateTemplate(
  template: string,
  params?: Readonly<Record<string, string | number>>,
): string {
  if (!params) return template
  return template.replace(/\{\{?(\w+)\}?\}/g, (match, token: string) => {
    if (Object.prototype.hasOwnProperty.call(params, token)) {
      return String(params[token])
    }
    return match
  })
}

export function useYaoguangPageI18n<K extends string>(
  pageCode: string,
  fallback: YaoguangBilingualFallback<K>,
): YaoguangPageI18n<K> {
  const {locale, isEn, setLocale, toggleLocale} = useYaoguangLocale()
  const cacheKey = `${locale}::${pageCode}`
  const freshCached = getFreshCachedOverrides(cacheKey)

  const [fetched, setFetched] = useState<{
    readonly cacheKey: string
    readonly overrides: Readonly<Record<string, string>>
  }>(() => ({
    cacheKey,
    overrides: freshCached ?? EMPTY_OVERRIDES,
  }))

  useEffect(() => {
    if (getFreshCachedOverrides(cacheKey) !== undefined) {
      return
    }
    let active = true
    void fetchRuntimePageOverrides(pageCode, locale).then((overrides) => {
      if (!active) return
      if (Object.keys(overrides).length > 0) {
        setFetched({cacheKey, overrides})
      }
    })
    return () => {
      active = false
    }
  }, [cacheKey, locale, pageCode])

  const activeOverrides = freshCached ?? (fetched.cacheKey === cacheKey ? fetched.overrides : EMPTY_OVERRIDES)

  const messages = useMemo<Readonly<Record<K, string>>>(() => {
    const base = fallback[locale] ?? fallback['zh-CN']
    if (activeOverrides === EMPTY_OVERRIDES) {
      return base
    }
    const merged: Record<string, string> = {...base}
    for (const [key, value] of Object.entries(activeOverrides)) {
      merged[key] = value
    }
    return merged as Readonly<Record<K, string>>
  }, [activeOverrides, fallback, locale])

  const t = useCallback(
    (key: K, params?: Readonly<Record<string, string | number>>) => {
      const raw = messages[key] ?? fallback['zh-CN'][key] ?? String(key)
      return interpolateTemplate(raw, params)
    },
    [fallback, messages],
  )

  return {
    locale,
    isEn,
    setLocale,
    toggleLocale,
    messages,
    t,
  }
}

export function resetYaoguangI18nForTest(): void {
  runtimePageCache.clear()
  runtimeInFlight.clear()
  detachGlobalBridge?.()
  detachGlobalBridge = undefined
  localeListeners.clear()
  hasLiveLocaleState = false
  activeLocale = readStoredYaoguangLocale()
}
