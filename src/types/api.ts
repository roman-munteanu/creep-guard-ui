import type { DecimalString, Tenant, User } from './domain'

/** Error body returned by creep-guard-be for every non-2xx response. */
export interface ApiErrorBody {
  error: {
    code: string
    message: string
    details?: unknown
  }
}

/** GET /api/me, PUT /api/me */
export interface MeResponse {
  user: User
  tenant: Tenant
}

/** POST /api/auth/request-code → 202 */
export interface RequestCodeResponse {
  status: 'code_sent'
  expires_in_seconds: number
  resend_after_seconds: number
}

/** POST /api/auth/verify-code → 200 (also sets the session cookie) */
export interface VerifyCodeResponse extends MeResponse {
  is_new_user: boolean
}

/** PUT /api/me body: only the fields to change. */
export interface SettingsPatch {
  business_name?: string
  currency?: string
  locale?: string
  alert_threshold_pct?: DecimalString
  email_alerts_enabled?: boolean
  track_pack_shrink?: boolean
  alert_email?: string
}

/** Currencies accepted by the backend (account.SupportedCurrencies). */
export const CURRENCIES = ['MDL', 'EUR', 'USD', 'RON'] as const

/** Cursor-paginated list responses. */
export interface Page<T> {
  items: T[]
  next_cursor?: string
}
