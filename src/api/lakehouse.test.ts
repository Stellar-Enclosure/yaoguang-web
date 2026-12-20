import {afterEach, describe, expect, it, vi} from 'vitest'
import {lakehouseApi} from './lakehouse'

vi.mock('../auth/authTransport', () => ({
  createWorkspaceTransport: (_app: string, fetchImpl: typeof fetch) => ({
    request: async <T>(path: string, init: RequestInit = {}): Promise<T> => {
      const res = await fetchImpl(path, init)
      return (await res.json()) as T
    },
  }),
}))

describe('lakehouseApi serialization', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('serializes JSON request bodies once as JSON objects without double-stringifying', async () => {
    const fetchSpy = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({id: '1', status: 'SUCCEEDED'}), {
        status: 200,
        headers: {'Content-Type': 'application/json'},
      }),
    )
    vi.stubGlobal('fetch', fetchSpy)

    await lakehouseApi.askQuestion({question: '近30天网关总调用量', sessionId: null})

    expect(fetchSpy).toHaveBeenCalledTimes(1)
    const sentBody = fetchSpy.mock.calls[0]![1]?.body
    expect(typeof sentBody).toBe('string')
    const parsed = JSON.parse(sentBody as string) as Record<string, unknown>
    expect(typeof parsed).toBe('object')
    expect(parsed).toEqual({question: '近30天网关总调用量', sessionId: null})
  })
})
