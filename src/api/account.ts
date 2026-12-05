import { api, buildUrl, type Query } from './client'

/** GET /api/account/export — all data as JSON; the browser downloads it (same-origin cookie). */
export const accountExportUrl = () => buildUrl('/account/export')

/** GET /api/items/export.csv — full price history as CSV (filters optional). */
export const itemsCsvUrl = (filters: Query = {}) => buildUrl('/items/export.csv', filters)

/** DELETE /api/account — permanently deletes the account and all its data. */
export function deleteAccount() {
  return api.delete<void>('/account', { body: { confirm: 'DELETE' } })
}
