import {ApiError} from '@stellar-enclosure/stellar-enclosure-web-shared'
import type {AdminErrorBody} from './types'
import {createLogicalTrace, type LogicalTrace, traceHeaders} from './trace'

import {createWorkspaceTransport} from '../auth/authTransport'
const CONTRACT_VERSION = 'v1'

const traceIdFromTraceparent = (value: string | null): string | undefined => {
  const parts = value?.split('-')
  return parts?.length === 4 && /^[0-9a-f]{32}$/.test(parts[1])
    ? parts[1]
    : undefined
}

export type ApiRequest = Omit<RequestInit, 'body'> & {
  body?: unknown
  trace?: LogicalTrace
  idempotencyKey?: string
}

export class GatewayApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly traceId?: string,
    readonly currentRevision?: number,
    readonly fields: AdminErrorBody['errors'] = [],
  ) {
    super(message)
    this.name = 'GatewayApiError'
  }

  get category():
    | 'UNAUTHENTICATED'
    | 'FORBIDDEN'
    | 'NOT_FOUND'
    | 'CONFLICT'
    | 'VALIDATION'
    | 'SERVER'
    | 'NETWORK'
    | 'UNKNOWN' {
    if (this.status === 0) return 'NETWORK'
    if (this.status === 401) return 'UNAUTHENTICATED'
    if (this.status === 403) return 'FORBIDDEN'
    if (this.status === 404) return 'NOT_FOUND'
    if (this.status === 409) return 'CONFLICT'
    if (this.status === 422) return 'VALIDATION'
    if (this.status >= 500) return 'SERVER'
    return 'UNKNOWN'
  }
}

const decodeError = async (response: Response): Promise<GatewayApiError> => {
  let body: AdminErrorBody
  try {
    const value: unknown = await response.json()
    body = typeof value === 'object' && value !== null && !Array.isArray(value) ? value as AdminErrorBody : {}
  } catch {
    body = {}
  }
  return new GatewayApiError(
    response.status,
    body.code ?? `HTTP_${response.status}`,
    body.message ?? `Yuheng Admin 请求失败（${response.status}）`,
    body.traceId ?? traceIdFromTraceparent(response.headers.get('traceparent')),
    body.currentRevision,
    body.errors,
  )
}

export const apiRequest = async <T>(
  path: string,
  request: ApiRequest = {},
): Promise<T> => {
  const trace = request.trace ?? createLogicalTrace()
  const headers = new Headers(request.headers)
  headers.delete('X-Admin-Actor-Id')
  headers.set('Accept', 'application/json')
  headers.set('X-Yuheng-Contract-Version', CONTRACT_VERSION)
  Object.entries(traceHeaders(trace)).forEach(([name, value]) => headers.set(name, value))
  if (request.idempotencyKey) {
    headers.set('Idempotency-Key', request.idempotencyKey)
  }
  let body: BodyInit | undefined
  if (request.body instanceof FormData) {
    body = request.body
  } else if (request.body !== undefined) {
    headers.set('Content-Type', 'application/json')
    body = JSON.stringify(request.body)
  }
  let response: Response | undefined
  const transport = createWorkspaceTransport('yaoguang', async (...args) => {
    const value = await globalThis.fetch(...args)
    response = value.ok ? value : value.clone()
    return value
  })
  try {
    const value = await transport.request<T>(path, {...request, body, headers})
    if (!response) throw new Error('应用请求未返回响应')
    if (response.status === 204) {
      return undefined as T
    }
    const responseContract = response.headers.get('X-Yuheng-Contract-Version')
    if (responseContract && responseContract !== CONTRACT_VERSION && (request.method ?? 'GET').toUpperCase() !== 'GET') {
      throw new GatewayApiError(
        409,
        'YUHENG_ADMIN_CONTRACT_MISMATCH',
        `服务端契约 ${responseContract} 与前端 ${CONTRACT_VERSION} 不兼容`,
        trace?.traceId,
      )
    }
    return value
  } catch (error) {
    if (error instanceof GatewayApiError || error instanceof DOMException) throw error
    if (error instanceof ApiError) {
      if (response && !response.ok) throw await decodeError(response)
      throw new GatewayApiError(error.status, error.code, error.message, error.requestId ?? trace?.traceId)
    }
    throw new GatewayApiError(
      0,
      'YUHENG_ADMIN_NETWORK_ERROR',
      error instanceof Error ? error.message : 'Yuheng Admin 网络请求失败',
      trace?.traceId,
    )
  }
}

export const apiBlobRequest = async (
  path: string,
  signal?: AbortSignal,
): Promise<Blob> => {
  const trace = createLogicalTrace()
  const headers = new Headers()
  headers.set('Accept', 'image/*,application/octet-stream')
  headers.set('X-Yuheng-Contract-Version', CONTRACT_VERSION)
  Object.entries(traceHeaders(trace)).forEach(([name, value]) => headers.set(name, value))
  let capturedBlob: Blob | undefined
  let response: Response | undefined
  const transport = createWorkspaceTransport('yaoguang', async (...args) => {
    const res = await globalThis.fetch(...args)
    response = res.ok ? res : res.clone()
    if (!res.ok) return res
    capturedBlob = await res.blob()
    return new Response('{}', {
      status: 200,
      headers: {'Content-Type': 'application/json'},
    })
  })
  try {
    await transport.request<Record<string, never>>(path, {method: 'GET', headers, signal})
    if (!capturedBlob) {
      throw new Error('未能加载多模态图片资产内容')
    }
    return capturedBlob
  } catch (error) {
    if (error instanceof GatewayApiError || error instanceof DOMException) throw error
    if (error instanceof ApiError) {
      if (response && !response.ok) throw await decodeError(response)
      throw new GatewayApiError(error.status, error.code, error.message, error.requestId ?? trace?.traceId)
    }
    throw new GatewayApiError(
      0,
      'YUHENG_ADMIN_NETWORK_ERROR',
      error instanceof Error ? error.message : '图片资产网络请求失败',
      trace?.traceId,
    )
  }
}
