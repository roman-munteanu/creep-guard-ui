import type { MeResponse } from '@/types/api'
import { api } from './client'

/** GET /api/me — current user and tenant (401 when not logged in). */
export function getMe(signal?: AbortSignal): Promise<MeResponse> {
  return api.get<MeResponse>('/me', { signal })
}
