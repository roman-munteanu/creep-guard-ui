import { afterEach, describe, expect, it, vi } from 'vitest'
import { safeRedirect } from '@/router/guards'
import { json, me, mountApp, settle, stubApi } from './helpers'

describe('settings', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  it('saves settings and shows field errors from the API', async () => {
    let calls = 0
    const fetchMock = stubApi({
      'GET /me': () => json(200, me()),
      'PUT /me': () =>
        ++calls === 1
          ? json(400, {
              error: {
                code: 'validation_error',
                message: 'Business name is required.',
                details: { field: 'business_name' },
              },
            })
          : json(200, me('Bistro Sud')),
    })

    const { wrapper } = await mountApp('/settings')
    expect((wrapper.find('[data-test="business-name"]').element as HTMLInputElement).value).toBe(
      'Bistro Nord',
    )

    await wrapper.find('[data-test="business-name"]').setValue('')
    await wrapper.find('form').trigger('submit')
    await settle()
    expect(wrapper.find('.invalid-feedback').text()).toBe('Business name is required.')

    await wrapper.find('[data-test="business-name"]').setValue('Bistro Sud')
    await wrapper.find('[data-test="threshold"]').setValue('4.5')
    await wrapper.find('form').trigger('submit')
    await settle()

    const body = JSON.parse(String(fetchMock.mock.calls.at(-1)![1]!.body))
    expect(body).toMatchObject({
      business_name: 'Bistro Sud',
      alert_threshold_pct: '4.5',
      currency: 'MDL',
    })
    expect(wrapper.find('[data-test="status"]').text()).toBe('Settings saved.')
    expect(wrapper.text()).toContain('Bistro Sud') // navbar shows the new name
  })
})

describe('safeRedirect', () => {
  it('only allows in-app paths', () => {
    expect(safeRedirect('/invoices/1?x=1')).toBe('/invoices/1?x=1')
    expect(safeRedirect('https://evil.example')).toBeNull()
    expect(safeRedirect('//evil.example')).toBeNull()
    expect(safeRedirect('/\\evil.example')).toBeNull()
    expect(safeRedirect('/login')).toBeNull()
    expect(safeRedirect(undefined)).toBeNull()
    expect(safeRedirect(['/items', '/x'])).toBe('/items')
  })

  it('deletes the account only after typing DELETE', async () => {
    const fetchMock = stubApi({
      'GET /me': () => json(200, me()),
      'DELETE /account': () => json(204),
    })

    const { wrapper, router } = await mountApp('/settings')
    expect(wrapper.find('[data-test="export-items"]').attributes('href')).toBe(
      '/api/items/export.csv',
    )
    const button = wrapper.find('[data-test="delete-account"]')
    await wrapper.find('[data-test="delete-confirm"]').setValue('delete')
    expect(button.attributes('disabled')).toBeDefined()

    await wrapper.find('[data-test="delete-confirm"]').setValue('DELETE')
    await wrapper.find('[data-test="delete-account"]').trigger('click')
    await settle()

    const call = fetchMock.mock.calls.find(([, init]) => init?.method === 'DELETE')
    expect(JSON.parse(String(call![1]!.body))).toEqual({ confirm: 'DELETE' })
    expect(router.currentRoute.value.name).toBe('login')
    expect(wrapper.find('[data-test="deleted-notice"]').exists()).toBe(true)
  })
})
