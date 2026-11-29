import type { RequestCodeResponse, VerifyCodeResponse } from '@/types/api'
import { api } from './client'

/** POST /api/auth/request-code — emails a 6-digit login code. */
export function requestCode(email: string): Promise<RequestCodeResponse> {
  return api.post<RequestCodeResponse>('/auth/request-code', { email })
}

/** POST /api/auth/verify-code — sets the session cookie; creates the account on first login. */
export function verifyCode(email: string, code: string): Promise<VerifyCodeResponse> {
  return api.post<VerifyCodeResponse>('/auth/verify-code', { email, code })
}

/** POST /api/auth/logout — clears the session cookie. */
export function logout(): Promise<void> {
  return api.post<void>('/auth/logout')
}
