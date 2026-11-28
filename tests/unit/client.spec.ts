import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api, ApiError, buildUrl, CLIENT_HEADER, onUnauthorized } from '@/api/client'

function jsonResponse(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
  })
}

describe('buildUrl', () => {
  it('prefixes /api and skips empty query values', () => {
    expect(
      buildUrl('/items', { from: '2026-10-01', vendor: '', flagged: true, cursor: undefined }),
    ).toBe('/api/items?from=2026-10-01&flagged=true')
  })

  it('adds a leading slash', () => {
    expect(buildUrl('me')).toBe('/api/me')
  })
})

describe('api client', () => {
  const fetchMock = vi.fn<typeof fetch>()

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    fetchMock.mockReset()
    vi.unstubAllGlobals()
    onUnauthorized(null)
  })

  it('sends cookies and the client header, and parses JSON', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { ok: true }))

    const result = await api.get<{ ok: boolean }>('/me')

    expect(result).toEqual({ ok: true })
    const [url, init] = fetchMock.mock.calls[0]!
    expect(url).toBe('/api/me')
    expect(init?.credentials).toBe('include')
    expect((init?.headers as Record<string, string>)[CLIENT_HEADER]).toBe('creep-guard-ui')
  })

  it('serializes JSON bodies', async () => {
    fetchMock.mockResolvedValue(jsonResponse(204))

    await api.put('/me', { business_name: 'Bistro Nord' })

    const [, init] = fetchMock.mock.calls[0]!
    expect(init?.method).toBe('PUT')
    expect(init?.body).toBe('{"business_name":"Bistro Nord"}')
    expect((init?.headers as Record<string, string>)['Content-Type']).toBe('application/json')
  })

  it('maps backend error bodies to ApiError', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(409, { error: { code: 'duplicate_invoice', message: 'Already uploaded' } }),
    )

    const err = await api.post('/invoices/upload', {}).catch((e: unknown) => e)

    expect(err).toBeInstanceOf(ApiError)
    expect(err).toMatchObject({
      status: 409,
      code: 'duplicate_invoice',
      message: 'Already uploaded',
    })
  })

  it('handles non-JSON error responses', async () => {
    fetchMock.mockResolvedValue(
      new Response('<html>Bad gateway</html>', { status: 502, statusText: 'Bad Gateway' }),
    )

    await expect(api.get('/me')).rejects.toMatchObject({ status: 502, code: 'http_502' })
  })

  it('calls the unauthorized handler on 401', async () => {
    const handler = vi.fn()
    onUnauthorized(handler)
    fetchMock.mockResolvedValue(
      jsonResponse(401, { error: { code: 'unauthorized', message: 'Login required' } }),
    )

    await expect(api.get('/me')).rejects.toMatchObject({ isUnauthorized: true })
    expect(handler).toHaveBeenCalledOnce()
  })

  it('turns network failures into ApiError with status 0', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))

    await expect(api.get('/me')).rejects.toMatchObject({
      status: 0,
      code: 'network_error',
      isNetworkError: true,
    })
  })
})
