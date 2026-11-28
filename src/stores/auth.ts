import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { ApiError } from '@/api/client'
import { getMe } from '@/api/me'
import type { Tenant, User } from '@/types/domain'

// Session state. The session itself is an HttpOnly cookie; this store only caches
// what GET /api/me returns. Login / logout actions are added in Step 2.
export const useAuthStore = defineStore('auth', () => {
  const user = ref<User | null>(null)
  const tenant = ref<Tenant | null>(null)
  const loaded = ref(false)
  const error = ref<ApiError | null>(null)

  const isAuthenticated = computed(() => user.value !== null)

  async function fetchMe(): Promise<void> {
    error.value = null
    try {
      const me = await getMe()
      user.value = me.user
      tenant.value = me.tenant
    } catch (err) {
      user.value = null
      tenant.value = null
      if (err instanceof ApiError && !err.isUnauthorized) error.value = err
      else if (!(err instanceof ApiError)) throw err
    } finally {
      loaded.value = true
    }
  }

  function clear(): void {
    user.value = null
    tenant.value = null
    loaded.value = false
  }

  return { user, tenant, loaded, error, isAuthenticated, fetchMe, clear }
})
