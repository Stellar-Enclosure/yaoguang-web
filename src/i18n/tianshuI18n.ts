import {
  SUPPORTED_PLATFORM_LOCALES,
  TIANSHU_LOCALE_CHANGE_EVENT,
  TIANSHU_LOCALE_STORAGE_KEY,
  clearTianshuRuntimeI18nCache,
  fetchTianshuRuntimePages,
  getPortalLocaleHost,
  interpolateTianshuText,
  isEnglishLocale,
  normalizePlatformLocale,
  readPlatformLocale,
  usePlatformLocale,
  writePlatformLocale,
  type TianshuLocaleHost,
  type TianshuRuntimePagesPayload,
} from '@stellar-enclosure/stellar-enclosure-web-shared'
import { useCallback, useEffect, useMemo, useState } from 'react'

export type YaoguangLocale = 'zh-CN' | 'en-US'

export {
  TIANSHU_LOCALE_CHANGE_EVENT,
  TIANSHU_LOCALE_STORAGE_KEY,
  getPortalLocaleHost,
  type TianshuLocaleHost,
}

export const LOCALE_STORAGE_KEY = TIANSHU_LOCALE_STORAGE_KEY
export const LOCALE_CHANGE_EVENT = TIANSHU_LOCALE_CHANGE_EVENT
export const SUPPORTED_LOCALES: readonly YaoguangLocale[] = SUPPORTED_PLATFORM_LOCALES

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

export function normalizeYaoguangLocale(raw: unknown): YaoguangLocale {
  return isEnglishLocale(normalizePlatformLocale(raw)) ? 'en-US' : 'zh-CN'
}

export function readStoredYaoguangLocale(): YaoguangLocale {
  if (typeof window === 'undefined') return 'zh-CN'
  return normalizeYaoguangLocale(readPlatformLocale())
}

export function applyYaoguangLocale(next: YaoguangLocale): void {
  writePlatformLocale(normalizeYaoguangLocale(next))
}

export function useYaoguangLocale() {
  const { isEn, setLocale: setPlatformLocale, toggleLocale } = usePlatformLocale()
  const locale: YaoguangLocale = isEn ? 'en-US' : 'zh-CN'
  const setLocale = useCallback(
    (next: YaoguangLocale) => {
      setPlatformLocale(normalizeYaoguangLocale(next))
    },
    [setPlatformLocale],
  )
  return {
    locale,
    isEn,
    setLocale,
    toggleLocale,
  }
}

const RUNTIME_CACHE_TTL_MS = 30_000
const EMPTY_OVERRIDES: Readonly<Record<string, string>> = Object.freeze({})
const resolvedOverridesCache = new Map<
  string,
  { readonly overrides: Readonly<Record<string, string>>; readonly expiresAt: number }
>()

function getCachedOverrides(cacheKey: string): Readonly<Record<string, string>> | undefined {
  const entry = resolvedOverridesCache.get(cacheKey)
  return entry && Date.now() < entry.expiresAt ? entry.overrides : undefined
}

function extractYaoguangOverrides(
  payload: TianshuRuntimePagesPayload,
  pageCode: string,
): Readonly<Record<string, string>> {
  const merged: Record<string, string> = {
    ...(payload.pages.common ?? {}),
    ...(pageCode !== 'common' ? (payload.pages[pageCode] ?? {}) : {}),
  }
  const commonPrefix = 'common.'
  const pagePrefix = `${pageCode}.`
  for (const [rawKey, rawVal] of Object.entries(payload.elements)) {
    if (!rawVal.trim()) continue
    if (rawKey.startsWith(pagePrefix)) {
      merged[rawKey.slice(pagePrefix.length)] = rawVal
    } else if (rawKey.startsWith(commonPrefix)) {
      const bare = rawKey.slice(commonPrefix.length)
      if (!(bare in merged)) merged[bare] = rawVal
    } else if (!(rawKey in merged)) {
      merged[rawKey] = rawVal
    }
  }
  return Object.keys(merged).length > 0 ? merged : EMPTY_OVERRIDES
}

function interpolateYaoguangText(
  template: string,
  params?: Readonly<Record<string, string | number>>,
): string {
  if (!params) return template
  return interpolateTianshuText(
    template.replace(/(?<!\{)\{([A-Za-z0-9_.-]+)\}(?!\})/g, '{{$1}}'),
    params,
  )
}

export function useYaoguangPageI18n<K extends string>(
  pageCode: string,
  fallback: YaoguangBilingualFallback<K>,
): YaoguangPageI18n<K> {
  const { locale, isEn, setLocale, toggleLocale } = useYaoguangLocale()
  const cleanedPage = pageCode.trim() || 'common'
  const cacheKey = `${locale}::${cleanedPage}`
  const freshCached = getCachedOverrides(cacheKey)

  const [fetched, setFetched] = useState<{
    readonly cacheKey: string
    readonly overrides: Readonly<Record<string, string>>
  }>(() => ({
    cacheKey,
    overrides: freshCached ?? EMPTY_OVERRIDES,
  }))

  useEffect(() => {
    if (getCachedOverrides(cacheKey) !== undefined) {
      return
    }
    const controller = new AbortController()
    let active = true
    const pageCodes = cleanedPage === 'common' ? ['common'] : ['common', cleanedPage]
    void fetchTianshuRuntimePages({
      pageCodes,
      locale,
      appCode: 'yaoguang',
      signal: controller.signal,
    })
      .then((payload) => {
        const overrides = extractYaoguangOverrides(payload, cleanedPage)
        resolvedOverridesCache.set(cacheKey, {
          overrides,
          expiresAt: Date.now() + RUNTIME_CACHE_TTL_MS,
        })
        if (active && overrides !== EMPTY_OVERRIDES) {
          setFetched({ cacheKey, overrides })
        }
      })
      .catch(() => {
        // Gracefully retain local dictionary when Tianshu runtime is unreachable
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [cacheKey, cleanedPage, locale])

  const activeOverrides =
    freshCached ?? (fetched.cacheKey === cacheKey ? fetched.overrides : EMPTY_OVERRIDES)

  const messages = useMemo<Readonly<Record<K, string>>>(() => {
    const base = fallback[locale] ?? fallback['zh-CN']
    if (activeOverrides === EMPTY_OVERRIDES) {
      return base
    }
    return { ...base, ...activeOverrides } as Readonly<Record<K, string>>
  }, [activeOverrides, fallback, locale])

  const t = useCallback(
    (key: K, params?: Readonly<Record<string, string | number>>) => {
      const raw = messages[key] ?? fallback['zh-CN'][key] ?? String(key)
      return interpolateYaoguangText(raw, params)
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
  resolvedOverridesCache.clear()
  clearTianshuRuntimeI18nCache()
}
