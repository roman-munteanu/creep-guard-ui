import { describe, expect, it } from 'vitest'
import { formatAmount, formatDeltaPct, formatMoney, formatUnitPrice } from '@/utils/format'

describe('format', () => {
  it('formats amounts with 2 decimals and grouping', () => {
    expect(formatAmount('1220.5')).toBe('1,220.50')
    expect(formatAmount('0')).toBe('0.00')
  })

  it('formats money with the currency code after the amount', () => {
    expect(formatMoney('4758', 'MDL')).toBe('4,758.00 MDL')
  })

  it('formats normalized unit prices', () => {
    expect(formatUnitPrice('135.5556', 'MDL', 'kg')).toBe('135.56 MDL/kg')
    expect(formatUnitPrice('33', 'MDL', 'L')).toBe('33.00 MDL/L')
  })

  it('formats signed percentage deltas', () => {
    expect(formatDeltaPct('6.45')).toBe('+6.45%')
    expect(formatDeltaPct('-10')).toBe('−10.00%')
    expect(formatDeltaPct('0')).toBe('0.00%')
  })
})
