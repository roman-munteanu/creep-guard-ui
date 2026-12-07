import type {
  Alert,
  ColumnMapping,
  DecimalString,
  Flag,
  Ingredient,
  Invoice,
  Recipe,
  InvoiceLine,
  IsoDate,
  Tenant,
  Unit,
  User,
  Vendor,
  VendorSku,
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
  /** Optional capabilities enabled on the server. */
  features?: { photo_upload: boolean; billing?: boolean }
}

/** GET /api/invoices/{id}/file — short-lived link to the original file. */
export interface FileLink {
  url: string
  content_type: string
  expires_at: string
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
  food_cost_target_pct?: DecimalString
  food_cost_max_pct?: DecimalString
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

/** PUT /api/skus/{vendor}/{sku} — nil = unchanged, "" = clear. */
export interface SkuPatch {
  ingredient_id?: string
  /** e.g. "5 kg", "500 g", "10x1L", "30 buc". */
  pack_size?: string
}

export interface ItemFilters {
  from?: string
  to?: string
  vendor?: string
  ingredient?: string
  flagged?: boolean
  cursor?: string
  limit?: number
}

/** GET /api/items */
export interface ItemList {
  items: InvoiceLine[]
  next_cursor?: string
}

export interface PricePoint {
  date: IsoDate
  invoice_id: string
  norm_unit_price: DecimalString
  unit_price_net: DecimalString | null
  qty: DecimalString | null
  unit: Unit
  delta_vs_prev_pct?: DecimalString
  flags?: Flag[]
  raw_desc: string
}

export interface PriceSeries {
  vendor_slug: string
  vendor_name: string
  sku_key: string
  raw_desc: string
  points: PricePoint[]
}

/** GET /api/ingredients/{id}/history */
export interface IngredientHistory {
  ingredient: Ingredient
  series: PriceSeries[]
  skus: VendorSku[]
}

/** POST/PUT /api/recipes body. */
export interface RecipeInput {
  name: string
  menu_price_gross: string
  vat_rate: string
  ingredients: { ingredient_id: string; qty: string; unit: string; yield_pct: string }[]
}

/** GET /api/dashboard */
export interface Dashboard {
  counts: {
    invoices_this_month: number
    needs_review: number
    unmapped_items: number
    alerts_this_month: number
  }
  recent_alerts: Alert[]
  movers: InvoiceLine[]
  worst_recipes: Recipe[]
}
