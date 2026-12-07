import { afterEach, describe, expect, it, vi } from 'vitest'
import { json, me, mountApp, settle, stubApi } from './helpers'

describe('billing', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('shows trial usage and redirects to the Paddle checkout on upgrade', async () => {
    const assign = vi.fn()
    vi.spyOn(window, 'location', 'get').mockReturnValue({ ...window.location, assign })
    const fetchMock = stubApi({
      'GET /me': () => json(200, { ...me(), features: { photo_upload: false, billing: true } }),
      'GET /billing': () =>
        json(200, {
          plan: 'trial',
          status: 'trial',
          has_subscription: false,
          trial_used: 5,
          trial_limit: 5,
          usage: { month: '2026-12', invoices: 0, ai_invoices: 0 },
          upload_block: 'trial_limit_reached',
          prices: ['pro_monthly', 'pro_yearly', 'starter_monthly', 'starter_yearly'],
          default_price: 'starter_monthly',
        }),
      'POST /billing/checkout': () =>
        json(200, { url: 'https://gemheap.com/pay/sandbox?_ptxn=txn_1' }),
    })

    const { wrapper } = await mountApp('/billing')
    await settle()
    expect(wrapper.find('[data-test="trial-usage"]').text()).toBe('5 / 5')
    expect(wrapper.find('[data-test="upload-block"]').text()).toContain('5 free invoices')
    expect(wrapper.find('[data-test="plan-starter_monthly"]').text()).toContain('$9')

    await wrapper.find('[data-test="interval-yearly"]').trigger('click')
    expect(wrapper.find('[data-test="plan-pro_yearly"]').text()).toContain('$190')
    await wrapper.find('[data-test="buy-pro_yearly"]').trigger('click')
    await settle()

    const call = fetchMock.mock.calls.find((c) => c[0] === '/api/billing/checkout')!
    expect(JSON.parse(String(call[1]!.body))).toEqual({ price: 'pro_yearly' })
    expect(assign).toHaveBeenCalledWith('https://gemheap.com/pay/sandbox?_ptxn=txn_1')
  })
})
