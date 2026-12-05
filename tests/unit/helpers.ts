import { flushPromises, mount } from '@vue/test-utils'
import { createBootstrap } from 'bootstrap-vue-next'
import { createPinia, setActivePinia } from 'pinia'
import { vi } from 'vitest'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import App from '@/App.vue'
import i18n from '@/i18n'
import { installGuards } from '@/router/guards'
import { routes } from '@/router/routes'

export const me = (businessName = 'Bistro Nord') => ({
  user: { user_id: 'u1', email: 'owner@bistronord.md', default_tenant_id: 't1' },
  tenant: {
    tenant_id: 't1',
    business_name: businessName,
    currency: 'MDL',
    alert_threshold_pct: '3',
    email_alerts_enabled: true,
    track_pack_shrink: true,
    alert_email: 'owner@bistronord.md',
    plan: 'trial',
    trial_invoices_used: 2,
    trial_invoice_limit: 5,
  },
})

export function json(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
  })
}

export const unauthorized = () =>
  json(401, { error: { code: 'unauthorized', message: 'Please log in.' } })

/** Routes fetch calls by "METHOD /path" to handlers; unknown calls fail the test loudly. */
export const emptyDashboard = () =>
  json(200, {
    counts: { invoices_this_month: 0, needs_review: 0, unmapped_items: 0, alerts_this_month: 0 },
    recent_alerts: [],
    movers: [],
    worst_recipes: [],
  })

export function stubApi(handlers: Record<string, (body: unknown) => Response>) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const key = `${init?.method ?? 'GET'} ${url.replace(/^\/api/, '').split('?')[0]}`
    // The dashboard is the landing page after login; most tests don't care about its data.
    const handler = handlers[key] ?? (key === 'GET /dashboard' ? emptyDashboard : undefined)
    if (!handler) throw new Error(`unexpected request ${key}`)
    return handler(init?.body ? JSON.parse(String(init.body)) : undefined)
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

export async function settle() {
  await flushPromises()
  await vi.dynamicImportSettled()
  await flushPromises()
}

export async function mountApp(
  path: string,
): Promise<{ router: Router; wrapper: ReturnType<typeof mount> }> {
  const pinia = createPinia()
  setActivePinia(pinia)
  const router = createRouter({ history: createMemoryHistory(), routes })
  installGuards(router)
  const wrapper = mount(App, {
    global: { plugins: [pinia, router, i18n, createBootstrap()] },
    attachTo: document.body,
  })
  await router.push(path)
  await settle()
  return { router, wrapper }
}
