import type { ApiErrorBody } from '@/types/api'
import { currentLocale } from '@/i18n'

// Thin typed fetch wrapper for creep-guard-be.
//
// - Same origin: every request goes to `/api/...` (CloudFront routes /api/* to API Gateway).
// - Session: HttpOnly cookie set by the API → `credentials: 'include'`, no token handling in JS.
// - CSRF defense in depth: a custom header the backend requires on every request
//   (cross-site forms cannot set it; SameSite=Strict on the cookie is the primary defense).
// - Errors: every non-2xx response becomes an ApiError with the backend's error code.

const BASE = import.meta.env.VITE_API_BASE || '/api'

export const CLIENT_HEADER = 'X-Requested-With'
export const CLIENT_HEADER_VALUE = 'creep-guard-ui'

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details?: unknown

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }

  get isUnauthorized(): boolean {
    return this.status === 401
  }

  get isNetworkError(): boolean {
    return this.status === 0
  }
}

export type QueryValue = string | number | boolean | null | undefined
export type Query = Record<string, QueryValue>

export interface RequestOptions {
  query?: Query
  body?: unknown
  signal?: AbortSignal
  headers?: Record<string, string>
}

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE'

let unauthorizedHandler: (() => void) | null = null

/** Registers a callback for 401 responses (e.g. redirect to /login). */
export function onUnauthorized(handler: (() => void) | null): void {
  unauthorizedHandler = handler
}

export function buildUrl(path: string, query?: Query): string {
  const url = `${BASE}${path.startsWith('/') ? path : `/${path}`}`
  if (!query) return url
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue
    params.append(key, String(value))
  }
  const qs = params.toString()
  return qs ? `${url}?${qs}` : url
}

async function toApiError(res: Response): Promise<ApiError> {
  try {
    const body = (await res.json()) as Partial<ApiErrorBody>
    if (body.error?.code) {
      return new ApiError(res.status, body.error.code, body.error.message, body.error.details)
    }
  } catch {
    // non-JSON error body (e.g. API Gateway / CloudFront error page)
  }
  return new ApiError(res.status, `http_${res.status}`, res.statusText || `HTTP ${res.status}`)
}

async function request<T>(method: Method, path: string, opts: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    // The API localizes error/validation messages and emails (login code) to this language.
    'Accept-Language': currentLocale(),
    [CLIENT_HEADER]: CLIENT_HEADER_VALUE,
    ...opts.headers,
  }
  let body: string | undefined
  if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(opts.body)
  }

  let res: Response
  try {
    res = await fetch(buildUrl(path, opts.query), {
      method,
      headers,
      body,
      credentials: 'include',
      signal: opts.signal,
    })
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err
    throw new ApiError(0, 'network_error', 'Cannot reach the server. Check your connection.')
  }

  if (!res.ok) {
    const error = await toApiError(res)
    if (error.isUnauthorized) unauthorizedHandler?.()
    throw error
  }
  if (res.status === 204) return undefined as T
  const contentType = res.headers.get('content-type') ?? ''
  if (!contentType.includes('application/json')) return undefined as T
  return (await res.json()) as T
}

export const api = {
  get: <T>(path: string, opts?: Omit<RequestOptions, 'body'>) => request<T>('GET', path, opts),
  post: <T>(path: string, body?: unknown, opts?: RequestOptions) =>
    request<T>('POST', path, { ...opts, body }),
  put: <T>(path: string, body?: unknown, opts?: RequestOptions) =>
    request<T>('PUT', path, { ...opts, body }),
  delete: <T = void>(path: string, opts?: RequestOptions) => request<T>('DELETE', path, opts),
}
