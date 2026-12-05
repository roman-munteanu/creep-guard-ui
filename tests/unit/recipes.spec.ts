import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Ingredient } from '@/types/domain'
import { json, me, mountApp, settle, stubApi } from './helpers'

const ing = (
  id: string,
  name: string,
  unit: Ingredient['canonical_unit'],
  cost: string,
): Ingredient => ({
  ingredient_id: id,
  name,
  canonical_unit: unit,
  latest_unit_cost: cost,
  sku_count: 1,
  created_at: '2026-11-30T10:00:00Z',
})

describe('recipe editor', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  it('computes food cost live and saves the recipe', async () => {
    const fetchMock = stubApi({
      'GET /me': () => json(200, me()),
      'GET /ingredients': () =>
        json(200, {
          items: [
            ing('CH', 'Chicken breast', 'kg', '76.5'),
            ing('BU', 'Butter 82%', 'kg', '122'),
            ing('OI', 'Sunflower oil', 'L', '31'),
          ],
        }),
      'POST /recipes': (body) => json(201, { ...(body as object), recipe_id: 'RCP1' }),
      'GET /recipes/RCP1': () =>
        json(200, {
          recipe_id: 'RCP1',
          name: 'Garlic Butter Chicken',
          menu_price_gross: '108',
          vat_rate: '20',
          ingredients: [],
        }),
    })
    const { wrapper, router } = await mountApp('/recipes/new')

    await wrapper.find('[data-test="r-name"]').setValue('Garlic Butter Chicken')
    await wrapper.find('[data-test="r-price"]').setValue('108')
    const rows: [string, string, string][] = [
      ['CH', '0.2', 'kg'],
      ['BU', '40', 'g'],
      ['OI', '20', 'ml'],
    ]
    for (const [i, [id, qty, unit]] of rows.entries()) {
      if (i > 0) await wrapper.find('[data-test="add-row"]').trigger('click')
      const row = wrapper.find(`[data-test="row-${i}"]`)
      await row.find('[data-test="row-ingredient"]').setValue(id)
      await row.find('[data-test="row-qty"]').setValue(qty)
      await row.find('[data-test="row-unit"]').setValue(unit)
    }

    // 15.30 + 4.88 + 0.62 = 20.80 MDL on a 90.00 MDL net menu price → 23.1 %
    expect(wrapper.find('[data-test="row-cost-1"]').text()).toBe('4.88')
    expect(wrapper.find('[data-test="portion-cost"]').text()).toBe('20.80 MDL')
    expect(wrapper.find('[data-test="food-cost"]').text()).toBe('23.1%')
    expect(wrapper.find('[data-test="food-cost"]').classes()).toContain('text-bg-success')

    await wrapper.find('form').trigger('submit')
    await settle()
    const body = JSON.parse(
      String(fetchMock.mock.calls.find((c) => c[0] === '/api/recipes')![1]!.body),
    )
    expect(body).toEqual({
      name: 'Garlic Butter Chicken',
      menu_price_gross: '108',
      vat_rate: '20',
      ingredients: [
        { ingredient_id: 'CH', qty: '0.2', unit: 'kg', yield_pct: '100' },
        { ingredient_id: 'BU', qty: '40', unit: 'g', yield_pct: '100' },
        { ingredient_id: 'OI', qty: '20', unit: 'ml', yield_pct: '100' },
      ],
    })
    expect(router.currentRoute.value.path).toBe('/recipes/RCP1')
  })
})
