import type { Tenant, User } from './domain'

/** Error body returned by creep-guard-be for every non-2xx response. */
export interface ApiErrorBody {
  error: {
    code: string
    message: string
    details?: unknown
  }
}

/** GET /api/me */
export interface MeResponse {
  user: User
  tenant: Tenant
}

/** Cursor-paginated list responses. */
export interface Page<T> {
  items: T[]
  next_cursor?: string
}
