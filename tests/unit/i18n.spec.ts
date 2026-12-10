import { baseCompile } from '@intlify/message-compiler'
import { afterEach, describe, expect, it, vi } from 'vitest'
import i18n, { setLocale } from '@/i18n'
import en from '@/i18n/locales/en.json'
import ro from '@/i18n/locales/ro.json'
import ru from '@/i18n/locales/ru.json'
import { formatMoney, formatUnitPrice } from '@/utils/format'
import { json, me, mountApp, settle, stubApi } from './helpers'

type Tree = { [k: string]: string | Tree }
function leaves(t: Tree, p = ''): [string, string][] {
  return Object.entries(t).flatMap(([k, v]) =>
    typeof v === 'string' ? [[p + k, v] as [string, string]] : leaves(v, `${p}${k}.`),
  )
}

describe('i18n (Step 9)', () => {
  afterEach(() => {
    setLocale('en')
    localStorage.clear()
    vi.unstubAllGlobals()
  })

  it('has complete ro/ru catalogs whose messages all compile', () => {
    const keys = leaves(en as Tree).map(([k]) => k)
    for (const [name, cat] of [
      ['ro', ro],
      ['ru', ru],
    ] as const) {
      const entries = leaves(cat as Tree)
      expect(entries.map(([k]) => k)).toEqual(keys)
      for (const [k, msg] of entries) {
        const errors: string[] = []
        baseCompile(msg, { onError: (e) => errors.push(e.message) })
        expect(errors, `${name}.${k}: ${msg}`).toEqual([])
      }
    }
  })

  it('uses Russian plurals and number formats', () => {
    setLocale('ru')
    const { t } = i18n.global
    expect(t('billing.f.users', { n: 3 }, 3)).toContain('3')
    expect(t('billing.f.users', { n: 3 }, 3)).not.toEqual(t('billing.f.users', { n: 5 }, 5))
    expect(formatMoney('1220.5', 'MDL')).toBe('1 220,50 MDL')
    expect(formatUnitPrice('135.5556', 'MDL', 'kg')).toBe('135,56 MDL/кг')
  })

  it('switches the UI language, remembers it and saves it on the account', async () => {
    const fetchMock = stubApi({
      'GET /me': () => json(200, me()),
      'PUT /me': () => json(200, { ...me(), tenant: { ...me().tenant, locale: 'ro' } }),
    })
    const { wrapper } = await mountApp('/settings')
    await wrapper.find('[data-test="locale-ro"]').trigger('click')
    await settle()

    expect(document.documentElement.lang).toBe('ro')
    expect(localStorage.getItem('cg_locale')).toBe('ro')
    expect(wrapper.text()).toContain(ro.nav.settings)
    const put = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT')!
    expect(JSON.parse(String(put[1]!.body))).toEqual({ locale: 'ro' })
    expect((put[1]!.headers as Record<string, string>)['Accept-Language']).toBe('ro')
  })
})
