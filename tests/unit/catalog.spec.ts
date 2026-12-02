import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Ingredient, Invoice, InvoiceLine, VendorSku } from '@/types/domain'
import { presetRange } from '@/utils/dates'
import { rankIngredients } from '@/utils/match'
import { json, me, mountApp, settle, stubApi } from './helpers'

const butterLine: InvoiceLine = {
  invoice_id: 'I2',
  line_no: 3,
  vendor_slug: 'agronord',
  sku_key: '10442',
  vendor_sku: '10442',
  raw_desc: 'Unt 82% bloc 4.5kg',
  qty: '2',
  unit: 'pcs',
  unit_price_net: '610',
  vat_rate: '20',
  line_total_net: '1220',
  norm_unit_price: '135.5556',
  norm_unit: 'kg',
  prev_norm_unit_price: '122',
  prev_date: '2026-10-27',
  delta_vs_prev_pct: '11.11',
  delta_vs_prev_month_pct: '11.11',
  flags: ['PRICE_UP', 'PACK_SHRINK'],
  is_backdated: false,
  invoice_date: '2026-11-24',
  invoice_number: 'INV-2026-1148',
  vendor_name: 'AgroNord SRL',
  currency: 'MDL',
}

const invoice = (over: Partial<Invoice> = {}): Invoice => ({
  invoice_id: 'I2',
  invoice_number: 'INV-2026-1148',
  vendor_slug: 'agronord',
  vendor_name: 'AgroNord SRL',
  invoice_date: '2026-11-24',
  currency: 'MDL',
  total_net: '1220',
  total_vat: null,
  total_gross: null,
  status: 'EXTRACTED',
  source_type: 'csv',
  filename: 'INV-2026-1148.csv',
  size_bytes: 1,
  file_sha256: 'x',
  issues: [],
  line_count: 1,
  flagged_count: 0,
  uploaded_at: '2026-11-30T10:00:00Z',
  ...over,
})

const sku = (over: Partial<VendorSku> = {}): VendorSku => ({
  vendor_slug: 'agronord',
  sku_key: '10442',
  vendor_sku: '10442',
  raw_desc: 'Unt 82% bloc 4.5kg',
  vendor_name: 'AgroNord SRL',
  latest_norm_price: '135.5556',
  latest_norm_unit: 'kg',
  latest_unit_price_net: '610',
  latest_date: '2026-11-24',
  purchase_count: 2,
  currency: 'MDL',
  created_at: '2026-11-30T10:00:00Z',
  suggested_ingredient_name: 'Unt 82% bloc',
  ...over,
})

const ingredient = (over: Partial<Ingredient> = {}): Ingredient => ({
  ingredient_id: 'ING1',
  name: 'Butter 82%',
  canonical_unit: 'kg',
  latest_unit_cost: '135.5556',
  latest_date: '2026-11-24',
  latest_delta_pct: '11.11',
  sku_count: 1,
  created_at: '2026-11-30T10:00:00Z',
  ...over,
})

describe('confirm invoice', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  it('confirms and shows normalized prices, deltas and flags', async () => {
    const fetchMock = stubApi({
      'GET /me': () => json(200, me()),
      'GET /invoices/I2': () =>
        json(200, {
          invoice: invoice(),
          lines: [
            {
              ...butterLine,
              norm_unit_price: undefined,
              flags: undefined,
              delta_vs_prev_pct: undefined,
            },
          ],
        }),
      'POST /invoices/I2/confirm': () =>
        json(200, {
          invoice: invoice({ status: 'CONFIRMED', flagged_count: 1 }),
          lines: [butterLine],
        }),
    })
    const { wrapper } = await mountApp('/invoices/I2')
    expect(wrapper.find('[data-test="norm-3"]').exists()).toBe(false)

    await wrapper.find('[data-test="confirm"]').trigger('click')
    await settle()

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/invoices/I2/confirm',
      expect.objectContaining({ method: 'POST' }),
    )
    expect(wrapper.find('[data-test="confirmed"]').text()).toContain('1 items increased')
    expect(wrapper.find('[data-test="norm-3"]').text()).toBe('135.56 MDL/kg')
    expect(wrapper.find('[data-test="delta-3"]').text()).toBe('+11.11%')
    expect(wrapper.find('[data-test="flag-PACK_SHRINK"]').text()).toContain('Smaller pack')
    expect(wrapper.find('[data-test="line-edit-btn-3"]').exists()).toBe(false) // read-only
  })
})

describe('item history', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  it('lists confirmed lines and filters price increases', async () => {
    const fetchMock = stubApi({
      'GET /me': () => json(200, me()),
      'GET /items': () => json(200, { items: [butterLine] }),
      'GET /vendors': () => json(200, { items: [{ slug: 'agronord', name: 'AgroNord SRL' }] }),
      'GET /ingredients': () => json(200, { items: [ingredient()] }),
      'GET /skus': () => json(200, { items: [sku(), sku({ sku_key: '20117' })] }),
    })
    const { wrapper, router } = await mountApp('/items')

    const row = wrapper.find('[data-test="item-10442-2026-11-24"]')
    expect(row.text()).toContain('Unt 82% bloc 4.5kg')
    expect(row.text()).toContain('135.56 MDL/kg')
    expect(row.text()).toContain('+11.11%')
    expect(wrapper.find('[data-test="unmapped-link"]').text()).toContain('2 items')

    await wrapper.find('[data-test="i-flagged"]').setValue(true)
    await settle()
    expect(fetchMock.mock.calls.at(-1)![0]).toBe('/api/items?flagged=true')
    expect(router.currentRoute.value.query.flagged).toBe('true')
  })
})

describe('unmapped items', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  it('creates an ingredient and links the item', async () => {
    const fetchMock = stubApi({
      'GET /me': () => json(200, me()),
      'GET /skus': () => json(200, { items: [sku()] }),
      'GET /ingredients': () => json(200, { items: [] }),
      'POST /ingredients': (body) =>
        json(201, ingredient({ name: (body as { name: string }).name })),
      'PUT /skus/agronord/10442': () => json(200, sku({ ingredient_id: 'ING1' })),
    })
    const { wrapper } = await mountApp('/items/unmapped')

    await wrapper.find('[data-test="map"]').trigger('click')
    expect((wrapper.find('[data-test="new-name"]').element as HTMLInputElement).value).toBe(
      'Unt 82% bloc',
    )
    expect((wrapper.find('[data-test="new-unit"]').element as HTMLSelectElement).value).toBe('kg')
    await wrapper.find('[data-test="new-name"]').setValue('Butter 82%')
    await wrapper.find('[data-test="map-form"]').trigger('submit')
    await settle()

    const create = fetchMock.mock.calls.find(
      (c) => c[0] === '/api/ingredients' && c[1]?.method === 'POST',
    )!
    expect(JSON.parse(String(create[1]!.body))).toEqual({
      name: 'Butter 82%',
      canonical_unit: 'kg',
    })
    const link = fetchMock.mock.calls.find((c) => c[0] === '/api/skus/agronord/10442')!
    expect(JSON.parse(String(link[1]!.body))).toEqual({ ingredient_id: 'ING1' })
    expect(wrapper.find('[data-test="success"]').text()).toContain('Butter 82%')
    expect(wrapper.find('[data-test="empty"]').exists()).toBe(true)
  })

  it('shows unit mismatch errors from the API', async () => {
    stubApi({
      'GET /me': () => json(200, me()),
      'GET /skus': () =>
        json(200, {
          items: [sku({ sku_key: '20117', raw_desc: 'Ulei 5L', latest_norm_unit: 'L' })],
        }),
      'GET /ingredients': () => json(200, { items: [ingredient()] }),
      'PUT /skus/agronord/20117': () =>
        json(400, {
          error: {
            code: 'validation_error',
            message: 'This item is priced per L.',
            details: { field: 'ingredient_id' },
          },
        }),
    })
    const { wrapper } = await mountApp('/items/unmapped')
    await wrapper.find('[data-test="map"]').trigger('click')
    // No same-unit ingredient → "create new" is preselected; switch to the existing one.
    await wrapper.find('input[value="existing"]').setValue(true)
    await wrapper.find('[data-test="ingredient-select"]').setValue('ING1')
    await wrapper.find('[data-test="map-form"]').trigger('submit')
    await settle()
    expect(wrapper.find('[data-test="map-error"]').text()).toBe('This item is priced per L.')
  })
})

describe('ingredients', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  it('lists, creates and deletes ingredients', async () => {
    let list = [ingredient()]
    const fetchMock = stubApi({
      'GET /me': () => json(200, me()),
      'GET /ingredients': () => json(200, { items: list }),
      'POST /ingredients': () => {
        list = [
          ...list,
          ingredient({
            ingredient_id: 'ING2',
            name: 'Sunflower oil',
            canonical_unit: 'L',
            latest_unit_cost: null,
            sku_count: 0,
          }),
        ]
        return json(201, list[1])
      },
      'DELETE /ingredients/ING1': () => {
        list = list.slice(1)
        return json(204)
      },
    })
    const { wrapper } = await mountApp('/ingredients')
    expect(wrapper.find('[data-test="ing-Butter 82%"]').text()).toContain('135.56 MDL/kg')

    await wrapper.find('[data-test="add-name"]').setValue('Sunflower oil')
    await wrapper.find('[data-test="add-form"]').trigger('submit')
    await settle()
    expect(wrapper.find('[data-test="ing-Sunflower oil"]').exists()).toBe(true)

    await wrapper.find('[data-test="ing-Butter 82%"] [data-test="delete"]').trigger('click')
    await wrapper.find('[data-test="delete-yes"]').trigger('click')
    await settle()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/ingredients/ING1',
      expect.objectContaining({ method: 'DELETE' }),
    )
    expect(wrapper.find('[data-test="ing-Butter 82%"]').exists()).toBe(false)
  })

  it('shows the price history of an ingredient', async () => {
    stubApi({
      'GET /me': () => json(200, me()),
      'GET /ingredients/ING1/history': () =>
        json(200, {
          ingredient: ingredient(),
          skus: [sku({ ingredient_id: 'ING1' })],
          series: [
            {
              vendor_slug: 'agronord',
              vendor_name: 'AgroNord SRL',
              sku_key: '10442',
              raw_desc: 'Unt 82% bloc',
              points: [
                {
                  date: '2026-10-27',
                  invoice_id: 'I1',
                  norm_unit_price: '122',
                  unit_price_net: '610',
                  qty: '2',
                  unit: 'pcs',
                  raw_desc: 'Unt 82% bloc 5kg',
                },
                {
                  date: '2026-11-24',
                  invoice_id: 'I2',
                  norm_unit_price: '135.5556',
                  unit_price_net: '610',
                  qty: '2',
                  unit: 'pcs',
                  delta_vs_prev_pct: '11.11',
                  flags: ['PRICE_UP', 'PACK_SHRINK'],
                  raw_desc: 'Unt 82% bloc 4.5kg',
                },
              ],
            },
          ],
        }),
    })
    const { wrapper } = await mountApp('/ingredients/ING1')
    expect(wrapper.find('[data-test="title"]').text()).toBe('Butter 82%')
    expect(wrapper.find('[data-test="cost"]').text()).toBe('135.56 MDL/kg')
    expect(wrapper.find('[data-test="price-chart"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="mapped-10442"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('Smaller pack')
  })
})

describe('helpers', () => {
  it('ranks ingredient suggestions by shared words and unit', () => {
    const ranked = rankIngredients(sku({ raw_desc: 'Unt 82% bloc 4.5kg' }), [
      ingredient({ ingredient_id: 'A', name: 'Ulei', canonical_unit: 'L' }),
      ingredient({ ingredient_id: 'B', name: 'Unt 82%' }),
      ingredient({ ingredient_id: 'C', name: 'Cartofi' }),
    ])
    expect(ranked.map((r) => r.ingredient.ingredient_id)).toEqual(['B', 'C', 'A'])
    expect(ranked[0]!.score).toBeGreaterThan(0)
    expect(ranked[2]!.sameUnit).toBe(false)
  })

  it('computes date presets', () => {
    const today = new Date(2026, 11, 2)
    expect(presetRange('thisMonth', today)).toEqual({ from: '2026-12-01', to: '2026-12-02' })
    expect(presetRange('lastMonth', today)).toEqual({ from: '2026-11-01', to: '2026-11-30' })
    expect(presetRange('all', today)).toEqual({ from: '', to: '' })
  })
})
