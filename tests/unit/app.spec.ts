import { afterEach, describe, expect, it, vi } from 'vitest'
import { json, me, mountApp, settle, stubApi, unauthorized } from './helpers'

describe('app shell', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    sessionStorage.clear()
    document.body.innerHTML = ''
  })

  it('renders the dashboard for a logged-in user', async () => {
    stubApi({ 'GET /me': () => json(200, me()) })

    const { wrapper, router } = await mountApp('/dashboard')

    expect(router.currentRoute.value.name).toBe('dashboard')
    expect(wrapper.text()).toContain('Welcome, Bistro Nord')
    expect(wrapper.find('[data-test="trial-usage"]').text()).toBe('2 / 5')
    expect(wrapper.text()).toContain('Invoices') // navbar
  })

  it('redirects to login when not logged in, keeping the target page', async () => {
    stubApi({ 'GET /me': unauthorized })

    const { router } = await mountApp('/items/unmapped')

    expect(router.currentRoute.value.name).toBe('login')
    expect(router.currentRoute.value.query.redirect).toBe('/items/unmapped')
  })

  it('shows a warning on the login page when the API is unreachable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))

    const { wrapper, router } = await mountApp('/dashboard')

    expect(router.currentRoute.value.name).toBe('login')
    expect(wrapper.text()).toContain('not reachable')
  })

  it('sends users without a business name to onboarding once', async () => {
    stubApi({
      'GET /me': () => json(200, me('')),
      'PUT /me': (body) => json(200, { ...me((body as { business_name: string }).business_name) }),
      'GET /recipes': () => json(200, { items: [] }),
      'GET /dashboard': () =>
        json(200, {
          counts: {
            invoices_this_month: 0,
            needs_review: 0,
            unmapped_items: 0,
            alerts_this_month: 0,
          },
          recent_alerts: [],
          movers: [],
          worst_recipes: [],
        }),
    })

    const { wrapper, router } = await mountApp('/recipes')
    expect(router.currentRoute.value.name).toBe('onboarding')

    await wrapper.find('[data-test="skip"]').trigger('click')
    await settle()
    expect(router.currentRoute.value.path).toBe('/recipes')

    await router.push('/dashboard')
    await settle()
    expect(router.currentRoute.value.name).toBe('dashboard') // skipped for this session
  })

  it('renders the privacy notice', async () => {
    stubApi({ 'GET /me': () => json(200, me()) })

    const { wrapper } = await mountApp('/privacy')

    expect(wrapper.text()).toContain('Privacy notice')
    expect(wrapper.text()).toContain('deleted automatically after 14 days')
  })

  it('shows the public landing with pricing and legal links to guests', async () => {
    stubApi({ 'GET /me': unauthorized })
    const guest = await mountApp('/')
    expect(guest.router.currentRoute.value.name).toBe('landing')
    expect(guest.wrapper.find('[data-test="pricing"]').attributes('href')).toBe(
      'https://gemheap.com/creepguard#pricing',
    )
    expect(guest.wrapper.find('[data-test="footer"]').text()).toContain('Refund Policy')
  })

  it('renders 404 for unknown paths', async () => {
    const { wrapper } = await mountApp('/does-not-exist')

    expect(wrapper.text()).toContain('404')
  })

  it('logs out from the navbar', async () => {
    const fetchMock = stubApi({
      'GET /me': () => json(200, me()),
      'POST /auth/logout': () => json(204),
    })

    const { wrapper, router } = await mountApp('/dashboard')
    await wrapper.find('[data-test="logout"]').trigger('click')
    await settle()

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/logout',
      expect.objectContaining({ method: 'POST' }),
    )
    expect(router.currentRoute.value.name).toBe('login')
  })
})
