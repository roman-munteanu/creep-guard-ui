import type { MeResponse, SettingsPatch } from '@/types/api'
import { api } from './client'

/** GET /api/me — current user and tenant (401 when not logged in). */
export function getMe(signal?: AbortSignal): Promise<MeResponse> {
  return api.get<MeResponse>('/me', { signal })
}

/** PUT /api/me — update business profile and alert settings. */
export function updateMe(patch: SettingsPatch): Promise<MeResponse> {
  return api.put<MeResponse>('/me', patch)
}
