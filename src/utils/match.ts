import type { Ingredient, VendorSku } from '@/types/domain'

/** Lower-case, strip diacritics and punctuation, split into words of 2+ letters/digits. */
export function tokens(s: string): string[] {
  return s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length >= 2)
}

/**
 * Orders ingredients for an item: same unit first, then by shared words between the item's
 * description and the ingredient name (prefix matches count, e.g. "unt" ~ "untul").
 */
export function rankIngredients(sku: VendorSku, ingredients: Ingredient[]) {
  const words = tokens(sku.raw_desc)
  return ingredients
    .map((ingredient) => {
      const name = tokens(ingredient.name)
      let score = 0
      for (const w of words) {
        if (name.some((n) => n === w)) score += 2
        else if (
          name.some((n) => (n.length >= 3 && w.startsWith(n)) || (w.length >= 3 && n.startsWith(w)))
        )
          score += 1
      }
      const sameUnit = !sku.latest_norm_unit || sku.latest_norm_unit === ingredient.canonical_unit
      return { ingredient, score: sameUnit ? score : 0, sameUnit }
    })
    .sort(
      (a, b) =>
        Number(b.sameUnit) - Number(a.sameUnit) ||
        b.score - a.score ||
        a.ingredient.name.localeCompare(b.ingredient.name),
    )
}
