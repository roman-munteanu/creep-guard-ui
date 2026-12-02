/** Date-range presets for history filters (local calendar, YYYY-MM-DD). */
export type RangePreset = 'thisMonth' | 'lastMonth' | 'last90' | 'all'

function iso(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

export function presetRange(preset: RangePreset, today = new Date()): { from: string; to: string } {
  const y = today.getFullYear()
  const m = today.getMonth()
  switch (preset) {
    case 'thisMonth':
      return { from: iso(new Date(y, m, 1)), to: iso(today) }
    case 'lastMonth':
      return { from: iso(new Date(y, m - 1, 1)), to: iso(new Date(y, m, 0)) }
    case 'last90':
      return { from: iso(new Date(y, m, today.getDate() - 89)), to: iso(today) }
    default:
      return { from: '', to: '' }
  }
}
