import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import * as authApi from '@/api/auth'
import { ApiError } from '@/api/client'
import { getMe, updateMe } from '@/api/me'
import type { MeResponse, SettingsPatch, VerifyCodeResponse } from '@/types/api'
import type { Tenant, User } from '@/types/domain'
import {
  currentLocale,
  hasExplicitLocale,
  isSupported,
  setLocale,
  type SupportedLocale,
} from '@/i18n'

// Session state. The session itself is an HttpOnly cookie set by the API; this store only
// caches what the API returns about the logged-in user and tenant.
export const useAuthStore = defineStore('auth', () => {
  const user = ref<User | null>(null)
  const tenant = ref<Tenant | null>(null)
  const loaded = ref(false)
  /** Set when GET /api/me failed for a reason other than "not logged in" (e.g. API unreachable). */
  const error = ref<ApiError | null>(null)

  const isAuthenticated = computed(() => user.value !== null)
  const needsOnboarding = computed(() => tenant.value !== null && !tenant.value.business_name)
  /** Photos and scanned PDFs are accepted (read by AI on the server, Step 8). */
  const photoUpload = ref(false)
  /** Paddle billing is configured (Billing page, upgrade prompts; Step 10). */
  const billing = ref(false)

  function setSession(me: MeResponse): void {
    user.value = me.user
    tenant.value = me.tenant
    photoUpload.value = me.features?.photo_upload ?? false
    billing.value = me.features?.billing ?? false
    syncLocale(me)
    loaded.value = true
    error.value = null
  }

  // The account language decides emails (alerts) and the UI on every device. A language
  // picked explicitly in this browser wins and is saved to the account; otherwise the UI
  // follows the account.
  function syncLocale(me: MeResponse): void {
    const account = me.tenant?.locale
    if (hasExplicitLocale()) {
      if (account !== currentLocale()) {
        void updateMe({ locale: currentLocale() })
          .then((m) => (tenant.value = m.tenant))
          .catch(() => undefined)
      }
    } else if (isSupported(account)) {
      setLocale(account)
    }
  }

  /** Language switcher: applies, remembers and (when logged in) saves to the account. */
  async function changeLocale(l: SupportedLocale): Promise<void> {
    setLocale(l, true)
    if (user.value && tenant.value?.locale !== l) {
      const m = await updateMe({ locale: l }).catch(() => null)
      if (m) tenant.value = m.tenant
    }
  }

  function clear(): void {
    user.value = null
    tenant.value = null
    loaded.value = true
  }

  async function fetchMe(): Promise<void> {
    error.value = null
    try {
      setSession(await getMe())
    } catch (err) {
      clear()
      if (!(err instanceof ApiError)) throw err
      if (!err.isUnauthorized) error.value = err
    }
  }

  function requestCode(email: string) {
    return authApi.requestCode(email)
  }

  async function verifyCode(email: string, code: string): Promise<VerifyCodeResponse> {
    const res = await authApi.verifyCode(email, code)
    setSession(res)
    return res
  }

  async function logout(): Promise<void> {
    try {
      await authApi.logout()
    } finally {
      clear()
    }
  }

  async function updateSettings(patch: SettingsPatch): Promise<void> {
    setSession(await updateMe(patch))
  }

  return {
    user,
    tenant,
    photoUpload,
    changeLocale,
    billing,
    loaded,
    error,
    isAuthenticated,
    needsOnboarding,
    setSession,
    clear,
    fetchMe,
    requestCode,
    verifyCode,
    logout,
    updateSettings,
  }
})
