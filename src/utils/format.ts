import type { DecimalString, Unit } from '@/types/domain'

// Display formatting only. Amounts arrive as decimal strings; they are converted to
// numbers solely for Intl formatting, never for arithmetic.

const DEFAULT_LOCALE = 'en'

const unitLabels: Record<Unit, string> = { kg: 'kg', g: 'g', L: 'L', ml: 'ml', pcs: 'pcs' }

/** "1220.5" → "1,220.50" */
export function formatAmount(value: DecimalString, locale = DEFAULT_LOCALE): string {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value))
}

/** "1220.5", "MDL" → "1,220.50 MDL" (currency code after the amount, as on local invoices). */
export function formatMoney(
  value: DecimalString,
  currency: string,
  locale = DEFAULT_LOCALE,
): string {
  return `${formatAmount(value, locale)} ${currency}`
}

/** "135.5556", "MDL", "kg" → "135.56 MDL/kg" */
export function formatUnitPrice(
  value: DecimalString,
  currency: string,
  unit: Unit,
  locale = DEFAULT_LOCALE,
): string {
  return `${formatAmount(value, locale)} ${currency}/${unitLabels[unit]}`
}

/** "6.45" → "+6.45%", "-10" → "−10.00%", "0" → "0.00%" */
export function formatDeltaPct(value: DecimalString, locale = DEFAULT_LOCALE): string {
  const n = Number(value)
  const abs = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(n))
  if (n > 0) return `+${abs}%`
  if (n < 0) return `−${abs}%`
  return `${abs}%`
}
