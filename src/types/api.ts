import type {
  ColumnMapping,
  DecimalString,
  Invoice,
  InvoiceLine,
  Tenant,
  User,
  Vendor,
} from './domain'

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

/** POST /api/invoices/upload → 201 */
export interface UploadResponse {
  invoice: Invoice
  upload: {
    /** POST multipart/form-data here: fields first, then the file as "file". */
    url: string
    fields: Record<string, string>
    expires_at: string
  }
}

/** GET/PUT /api/invoices/{id}, PUT/DELETE …/lines/{n} */
export interface InvoiceDetail {
  invoice: Invoice
  lines: InvoiceLine[]
}

/** GET /api/invoices */
export interface InvoiceList {
  items: Invoice[]
  next_cursor?: string
}

export interface InvoiceFilters {
  from?: string
  to?: string
  vendor?: string
  status?: string
  cursor?: string
  limit?: number
}

/** PUT /api/invoices/{id} — only fields to change; "" clears. */
export interface InvoiceHeaderPatch {
  vendor_name?: string
  invoice_number?: string
  invoice_date?: string
  currency?: string
  total_net?: string
  total_vat?: string
  total_gross?: string
}

/** PUT /api/invoices/{id}/lines/{n} — only fields to change; "" clears a number. */
export interface InvoiceLinePatch {
  raw_desc?: string
  vendor_sku?: string
  qty?: string
  unit?: string
  unit_price_net?: string
  vat_rate?: string
  line_total_net?: string
}

export type { ColumnMapping }

/** GET /api/vendors */
export interface VendorList {
  items: Vendor[]
}
