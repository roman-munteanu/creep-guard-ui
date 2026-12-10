import { currentLocale, type SupportedLocale } from '@/i18n'
import type { DecimalString, Unit } from '@/types/domain'

// Display formatting only. Amounts arrive as decimal strings; they are converted to
// numbers solely for Intl formatting, never for arithmetic. The locale defaults to the
// current UI language: "1,220.50" (en), "1.220,50" (ro), "1 220,50" (ru).

const UNIT_LABELS: Record<SupportedLocale, Record<Unit, string>> = {
  en: { kg: 'kg', g: 'g', L: 'L', ml: 'ml', pcs: 'pcs' },
  ro: { kg: 'kg', g: 'g', L: 'L', ml: 'ml', pcs: 'buc' },
  ru: { kg: 'кг', g: 'г', L: 'л', ml: 'мл', pcs: 'шт' },
}

/** Unit label in the current language ("pcs" → "buc" / "шт"). */
export function unitLabel(unit: Unit, locale: string = currentLocale()): string {
  return (
    UNIT_LABELS[(locale as SupportedLocale) in UNIT_LABELS ? (locale as SupportedLocale) : 'en'][
      unit
    ] ?? unit
  )
}

const DEFAULT_LOCALE = undefined

/** "1220.5" → "1,220.50" */
export function formatAmount(
  value: DecimalString,
  locale: string | undefined = DEFAULT_LOCALE,
): string {
  return new Intl.NumberFormat(locale ?? currentLocale(), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value))
}

/** "1220.5", "MDL" → "1,220.50 MDL" (currency code after the amount, as on local invoices). */
export function formatMoney(
  value: DecimalString,
  currency: string,
  locale: string | undefined = DEFAULT_LOCALE,
): string {
  return `${formatAmount(value, locale)} ${currency}`
}

/** "135.5556", "MDL", "kg" → "135.56 MDL/kg" */
export function formatUnitPrice(
  value: DecimalString,
  currency: string,
  unit: Unit,
  locale: string | undefined = DEFAULT_LOCALE,
): string {
  return `${formatAmount(value, locale)} ${currency}/${unitLabel(unit, locale ?? currentLocale())}`
}

/** "6.45" → "+6.45%", "-10" → "−10.00%", "0" → "0.00%" */
export function formatDeltaPct(
  value: DecimalString,
  locale: string | undefined = DEFAULT_LOCALE,
): string {
  const n = Number(value)
  const abs = new Intl.NumberFormat(locale ?? currentLocale(), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(n))
  if (n > 0) return `+${abs}%`
  if (n < 0) return `−${abs}%`
  return `${abs}%`
}
