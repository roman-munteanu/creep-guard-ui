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
  invoice_count: number
}

export interface VendorSku {
  vendor_slug: string
  sku_key: string
  vendor_sku?: string
  raw_desc: string
  ingredient_id?: string
  pack_size?: PackSize
  latest_norm_price: DecimalString
  latest_date?: IsoDate
}

export interface Ingredient {
  ingredient_id: string
  name: string
  canonical_unit: Unit
  latest_unit_cost: DecimalString
  latest_date?: IsoDate
  prev_month_unit_cost: DecimalString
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

export interface Invoice {
  invoice_id: string
  invoice_number: string
  vendor_slug: string
  vendor_name: string
  invoice_date: IsoDate
  currency: string
  total_net: DecimalString
  total_vat: DecimalString
  total_gross: DecimalString
  status: InvoiceStatus
  source_type: SourceType
  s3_key?: string
  file_sha256: string
  validation_errors?: string[]
  flagged_count: number
  uploaded_at: IsoDateTime
  confirmed_at?: IsoDateTime
}

export interface InvoiceLine {
  invoice_id: string
  line_no: number
  vendor_slug: string
  sku_key: string
  vendor_sku?: string
  raw_desc: string
  qty: DecimalString
  unit: Unit
  unit_price_net: DecimalString
  vat_rate: DecimalString
  line_total_net: DecimalString
  pack_size?: PackSize
  ingredient_id?: string
  norm_unit_price?: DecimalString
  prev_norm_unit_price?: DecimalString
  delta_vs_prev_pct?: DecimalString
  delta_vs_prev_month_pct?: DecimalString
  flags?: Flag[]
  is_backdated: boolean
}

export interface Alert {
  alert_id: string
  invoice_id: string
  vendor: string
  email_sent: boolean
  created_at: IsoDateTime
}
