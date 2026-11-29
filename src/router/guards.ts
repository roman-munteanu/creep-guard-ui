import type { LocationQueryValue, RouteLocationRaw, Router } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const ONBOARDING_SKIPPED_KEY = 'cg_onboarding_skipped'

/** Accept only in-app paths as post-login redirects (no open redirects to other sites). */
export function safeRedirect(
  value: LocationQueryValue | LocationQueryValue[] | undefined,
): string | null {
  const path = Array.isArray(value) ? value[0] : value
  if (
    typeof path !== 'string' ||
    !path.startsWith('/') ||
    path.startsWith('//') ||
    path.startsWith('/\\')
  ) {
    return null
  }
  if (path.startsWith('/login') || path.startsWith('/onboarding')) return null
  return path
}

export function markOnboardingSkipped(): void {
  try {
    sessionStorage.setItem(ONBOARDING_SKIPPED_KEY, '1')
  } catch {
    // storage unavailable (private mode): the user is simply asked again next time
  }
}

function onboardingSkipped(): boolean {
  try {
    return sessionStorage.getItem(ONBOARDING_SKIPPED_KEY) === '1'
  } catch {
    return false
  }
}

/** Where to go after a successful login. */
export function afterLoginLocation(
  redirect: string | null,
  needsOnboarding: boolean,
): RouteLocationRaw {
  if (needsOnboarding) return { name: 'onboarding', query: redirect ? { redirect } : {} }
  return redirect ?? { name: 'dashboard' }
}

/**
 * requiresAuth: logged-in users only, otherwise /login?redirect=…
 * guestOnly:    /login sends logged-in users to the dashboard
 * onboarding:   users without a business name see /onboarding once per browser session
 */
export function installGuards(router: Router): void {
  router.beforeEach(async (to) => {
    const auth = useAuthStore()
    if (!auth.loaded && (to.meta.requiresAuth || to.meta.guestOnly)) {
      await auth.fetchMe()
    }

    if (to.meta.requiresAuth && !auth.isAuthenticated) {
      const query = to.name === 'dashboard' ? {} : { redirect: to.fullPath }
      return { name: 'login', query }
    }
    if (to.meta.guestOnly && auth.isAuthenticated) {
      return { name: 'dashboard' }
    }
    if (
      to.meta.requiresAuth &&
      to.name !== 'onboarding' &&
      auth.needsOnboarding &&
      !onboardingSkipped()
    ) {
      return { name: 'onboarding', query: { redirect: to.fullPath } }
    }
    return true
  })
}
