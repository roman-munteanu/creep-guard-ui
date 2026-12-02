// DTOs mirroring creep-guard-be internal/domain (JSON field names = Go json tags).
// Keep in sync with the backend: when a Go DTO changes, update its type here in the same change.

/** Decimal amounts are sent as strings (shopspring/decimal) — never do float math on them. */
export type DecimalString = string
/** Calendar date, YYYY-MM-DD. */
export type IsoDate = string
/** Timestamp, RFC 3339. */
export type IsoDateTime = string

export type InvoiceStatus =
  'UPLOADED' | 'PROCESSING' | 'EXTRACTED' | 'NEEDS_REVIEW' | 'CONFIRMED' | 'FAILED'

export type SourceType = 'csv' | 'xlsx' | 'pdf'

export type Flag = 'PRICE_UP' | 'PRICE_DOWN' | 'PACK_SHRINK'

export type Unit = 'kg' | 'g' | 'L' | 'ml' | 'pcs'

export type Plan = 'trial' | 'starter' | 'pro'

export type Role = 'owner' | 'member'

export interface User {
  user_id: string
  email: string
  default_tenant_id: string
  locale: string
  token_version: number
  created_at: IsoDateTime
}

export interface Tenant {
  tenant_id: string
  business_name: string
  currency: string
  locale: string
  alert_threshold_pct: DecimalString
  email_alerts_enabled: boolean
  track_pack_shrink: boolean
  alert_email: string
  plan: Plan
  subscription_status: string
  trial_invoice_limit: number
  trial_invoices_used: number
  created_at: IsoDateTime
}

export interface PackSize {
  count: number
  size: DecimalString
  unit: Unit
}

export interface Vendor {
  slug: string
  name: string
  fiscal_code?: string
}

/** A supplier item (vendor + SKU key), created when an invoice with it is confirmed. */
export interface VendorSku {
  vendor_slug: string
  sku_key: string
  vendor_sku?: string
  raw_desc: string
  vendor_name: string
  /** Empty = not mapped to an ingredient yet. */
  ingredient_id?: string
  /** Pack size set by the user for items whose description has none. */
  pack_override?: PackSize
  latest_norm_price: DecimalString | null
  latest_norm_unit?: Unit
  latest_unit_price_net: DecimalString | null
  latest_unit?: Unit
  latest_pack_size?: PackSize
  latest_date?: IsoDate
  latest_invoice_id?: string
  latest_delta_pct?: DecimalString
  latest_flags?: Flag[]
  purchase_count: number
  currency?: string
  created_at: IsoDateTime
  /** Description without pack size, e.g. "Unt 82% bloc". */
  suggested_ingredient_name?: string
}

/** Canonical ingredient; its cost is the latest normalized price among its mapped items. */
export interface Ingredient {
  ingredient_id: string
  name: string
  canonical_unit: 'kg' | 'L' | 'pcs'
  latest_unit_cost: DecimalString | null
  latest_date?: IsoDate
  latest_vendor_slug?: string
  latest_delta_pct?: DecimalString
  sku_count: number
  created_at: IsoDateTime
}

export interface RecipeIngredient {
  ingredient_id: string
  qty: DecimalString
  unit: Unit
  yield_pct: DecimalString
}

export interface Recipe {
  recipe_id: string
  name: string
  menu_price_gross: DecimalString
  vat_rate: DecimalString
  ingredients: RecipeIngredient[]
  portion_cost: DecimalString
  food_cost_pct: DecimalString
  updated_at: IsoDateTime
}

export interface ValidationIssue {
  code: string
  field?: string
  line_no?: number
  message: string
}

/** Columns (0-based) of a CSV/XLSX table; -1 = not present. */
export interface ColumnMapping {
  header_row: number
  description: number
  qty: number
  unit: number
  unit_price: number
  line_total: number
  vat_rate: number
  sku: number
}

export interface TablePreview {
  rows: string[][]
  mapping?: ColumnMapping
}

export interface Invoice {
  invoice_id: string
  invoice_number: string
  vendor_slug: string
  vendor_name: string
  /** Empty until known. */
  invoice_date: IsoDate
  currency: string
  total_net: DecimalString | null
  total_vat: DecimalString | null
  total_gross: DecimalString | null
  status: InvoiceStatus
  source_type: SourceType
  filename: string
  size_bytes: number
  file_sha256: string
  issues: ValidationIssue[]
  warnings?: string[]
  failure_reason?: string
  duplicate_of?: string
  table_preview?: TablePreview
  line_count: number
  flagged_count: number
  uploaded_at: IsoDateTime
  processed_at?: IsoDateTime
  confirmed_at?: IsoDateTime
}

export interface InvoiceLine {
  invoice_id: string
  line_no: number
  vendor_slug: string
  sku_key: string
  vendor_sku?: string
  raw_desc: string
  /** Numbers are null when the extractor could not read them. */
  qty: DecimalString | null
  /** Empty when the unit was not recognized (see unit_raw). */
  unit: Unit | ''
  unit_raw?: string
  unit_price_net: DecimalString | null
  vat_rate: DecimalString | null
  line_total_net: DecimalString | null
  pack_size?: PackSize
  ingredient_id?: string
  /** Price per kg / L / pcs (set when the invoice is confirmed). */
  norm_unit_price?: DecimalString
  norm_unit?: Unit
  prev_norm_unit_price?: DecimalString
  prev_invoice_id?: string
  prev_date?: IsoDate
  delta_vs_prev_pct?: DecimalString
  prev_month_norm_unit_price?: DecimalString
  delta_vs_prev_month_pct?: DecimalString
  flags?: Flag[]
  is_backdated: boolean
  /** Copied from the invoice when it is confirmed. */
  invoice_date?: IsoDate
  invoice_number?: string
  vendor_name?: string
  currency?: string
  confirmed_at?: IsoDateTime
}

export interface Alert {
  alert_id: string
  invoice_id: string
  vendor: string
  email_sent: boolean
  created_at: IsoDateTime
}
