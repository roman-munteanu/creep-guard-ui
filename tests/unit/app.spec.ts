import { flushPromises, mount } from '@vue/test-utils'
import { createBootstrap } from 'bootstrap-vue-next'
import { createPinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import App from '@/App.vue'
import i18n from '@/i18n'
import { routes } from '@/router/routes'

const me = {
  user: { user_id: 'u1', email: 'owner@bistronord.md' },
  tenant: {
    business_name: 'Bistro Nord',
    plan: 'trial',
    trial_invoices_used: 2,
    trial_invoice_limit: 5,
  },
}

async function mountAt(path: string) {
  const router = createRouter({ history: createMemoryHistory(), routes })
  await router.push(path)
  await router.isReady()
  const wrapper = mount(App, {
    global: { plugins: [createPinia(), router, i18n, createBootstrap()] },
    attachTo: document.body,
  })
  await flushPromises()
  await vi.dynamicImportSettled()
  await flushPromises()
  return wrapper
}

describe('app shell', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  it('renders the dashboard with data from GET /api/me', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify(me), { headers: { 'Content-Type': 'application/json' } }),
        ),
    )

    const wrapper = await mountAt('/dashboard')

    expect(wrapper.text()).toContain('Welcome, Bistro Nord')
    expect(wrapper.find('[data-test="api-ok"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('2 / 5')
    expect(wrapper.text()).toContain('Invoices') // navbar
  })

  it('shows an API error when the backend is unreachable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))

    const wrapper = await mountAt('/dashboard')

    expect(wrapper.find('[data-test="api-error"]').exists()).toBe(true)
  })

  it('renders placeholder pages with their planned step', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')))

    const wrapper = await mountAt('/items/unmapped')

    expect(wrapper.text()).toContain('Unmapped items')
    expect(wrapper.text()).toContain('Planned for Step 4')
  })

  it('renders 404 for unknown paths', async () => {
    const wrapper = await mountAt('/does-not-exist')

    expect(wrapper.text()).toContain('404')
  })
})
