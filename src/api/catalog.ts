import type { IngredientHistory, ItemFilters, ItemList, SkuPatch } from '@/types/api'
import type { Ingredient, VendorSku } from '@/types/domain'
import { api } from './client'

/** GET /api/skus — supplier items, most recently bought first. */
export function listSkus(opts: { unmapped?: boolean; vendor?: string } = {}) {
  return api.get<{ items: VendorSku[] }>('/skus', {
    query: { unmapped: opts.unmapped ? 'true' : undefined, vendor: opts.vendor },
  })
}

/** PUT /api/skus/{vendor}/{sku} — map to an ingredient and/or set the pack size. */
export function updateSku(sku: Pick<VendorSku, 'vendor_slug' | 'sku_key'>, patch: SkuPatch) {
  return api.put<VendorSku>(
    `/skus/${encodeURIComponent(sku.vendor_slug)}/${encodeURIComponent(sku.sku_key)}`,
    patch,
  )
}

export function listIngredients() {
  return api.get<{ items: Ingredient[] }>('/ingredients')
}

export function createIngredient(name: string, canonicalUnit: Ingredient['canonical_unit']) {
  return api.post<Ingredient>('/ingredients', { name, canonical_unit: canonicalUnit })
}

export function renameIngredient(id: string, name: string) {
  return api.put<Ingredient>(`/ingredients/${encodeURIComponent(id)}`, { name })
}

export function deleteIngredient(id: string) {
  return api.delete<void>(`/ingredients/${encodeURIComponent(id)}`)
}

export function ingredientHistory(id: string, range: { from?: string; to?: string } = {}) {
  return api.get<IngredientHistory>(`/ingredients/${encodeURIComponent(id)}/history`, {
    query: range,
  })
}

/** GET /api/items — confirmed invoice lines, newest first. */
export function listItems(filters: ItemFilters = {}) {
  return api.get<ItemList>('/items', {
    query: { ...filters, flagged: filters.flagged ? 'true' : undefined },
  })
}
