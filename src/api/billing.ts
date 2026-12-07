import { api } from './client'

/** GET /api/billing — plan, subscription status, usage and purchasable plans (Step 10). */
export interface BillingStatus {
  plan: 'trial' | 'starter' | 'pro'
  status: string
  interval?: 'month' | 'year'
  current_period_end?: string
  cancel_at?: string
  has_subscription: boolean
  trial_used: number
  trial_limit: number
  usage: { month: string; invoices: number; ai_invoices: number }
  invoice_limit?: number
  ai_limit?: number
  /** Why uploads are blocked: trial_limit_reached | quota_reached | subscription_inactive. */
  upload_block?: string
  /** Configured plan keys, e.g. starter_monthly, pro_yearly. */
  prices: string[]
  default_price: string
}

export const getBilling = () => api.get<BillingStatus>('/billing')

/** POST /api/billing/checkout — returns the Paddle checkout link on gemheap.com/pay. */
export const startCheckout = (price: string) =>
  api.post<{ url: string }>('/billing/checkout', { price })

/** POST /api/billing/portal — Paddle customer portal (change plan, card, receipts, cancel). */
export const openPortal = () => api.post<{ url: string }>('/billing/portal')
