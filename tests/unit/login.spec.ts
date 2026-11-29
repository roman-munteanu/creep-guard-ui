import { afterEach, describe, expect, it, vi } from 'vitest'
import { json, me, mountApp, settle, stubApi, unauthorized } from './helpers'

const codeSent = () =>
  json(202, { status: 'code_sent', expires_in_seconds: 600, resend_after_seconds: 30 })

describe('login', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
    sessionStorage.clear()
    document.body.innerHTML = ''
  })

  it('logs in with email + code and returns to the requested page', async () => {
    const fetchMock = stubApi({
      'GET /me': unauthorized,
      'POST /auth/request-code': codeSent,
      'POST /auth/verify-code': () => json(200, { ...me(), is_new_user: false }),
    })

    const { wrapper, router } = await mountApp('/settings')
    expect(router.currentRoute.value.name).toBe('login')

    await wrapper.find('[data-test="email"]').setValue('Owner@BistroNord.md')
    await wrapper.find('form').trigger('submit')
    await settle()
    expect(wrapper.text()).toContain('We sent a 6-digit code to Owner@BistroNord.md')
    expect(wrapper.find('[data-test="resend"]').text()).toContain('30s')

    // Typing 6 digits submits automatically.
    await wrapper.find('[data-test="code"]').setValue('12 34 56')
    await settle()

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/verify-code',
      expect.objectContaining({
        body: JSON.stringify({ email: 'Owner@BistroNord.md', code: '123456' }),
      }),
    )
    expect(router.currentRoute.value.name).toBe('settings')
    expect(wrapper.find('[data-test="login-email"]').text()).toBe('owner@bistronord.md')
  })

  it('sends new users to onboarding after login', async () => {
    stubApi({
      'GET /me': unauthorized,
      'POST /auth/request-code': codeSent,
      'POST /auth/verify-code': () => json(200, { ...me(''), is_new_user: true }),
    })

    const { wrapper, router } = await mountApp('/login')
    await wrapper.find('[data-test="email"]').setValue('new@cafe.md')
    await wrapper.find('form').trigger('submit')
    await settle()
    await wrapper.find('[data-test="code"]').setValue('123456')
    await settle()

    expect(router.currentRoute.value.name).toBe('onboarding')
  })

  it('shows remaining attempts for a wrong code', async () => {
    stubApi({
      'GET /me': unauthorized,
      'POST /auth/request-code': codeSent,
      'POST /auth/verify-code': () =>
        json(400, {
          error: { code: 'invalid_code', message: 'nope', details: { remaining_attempts: 3 } },
        }),
    })

    const { wrapper } = await mountApp('/login')
    await wrapper.find('[data-test="email"]').setValue('a@b.com')
    await wrapper.find('form').trigger('submit')
    await settle()
    await wrapper.find('[data-test="code"]').setValue('000000')
    await settle()

    expect(wrapper.find('[data-test="error"]').text()).toBe(
      'That code is not correct. 3 attempts left.',
    )
    expect((wrapper.find('[data-test="code"]').element as HTMLInputElement).value).toBe('')
  })

  it('shows rate limits from the API', async () => {
    stubApi({
      'GET /me': unauthorized,
      'POST /auth/request-code': () =>
        json(429, {
          error: {
            code: 'rate_limited',
            message: 'slow down',
            details: { retry_after_seconds: 42 },
          },
        }),
    })

    const { wrapper } = await mountApp('/login')
    await wrapper.find('[data-test="email"]').setValue('a@b.com')
    await wrapper.find('form').trigger('submit')
    await settle()

    expect(wrapper.find('[data-test="error"]').text()).toContain('42 seconds')
    expect(wrapper.find('[data-test="send-code"]').attributes('disabled')).toBeDefined()
  })

  it('sends logged-in users away from /login', async () => {
    stubApi({ 'GET /me': () => json(200, me()) })

    const { router } = await mountApp('/login')

    expect(router.currentRoute.value.name).toBe('dashboard')
  })
})
