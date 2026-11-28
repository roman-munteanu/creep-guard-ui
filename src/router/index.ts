import { createRouter, createWebHistory } from 'vue-router'
import i18n from '@/i18n'
import { routes } from './routes'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior: (_to, _from, saved) => saved ?? { top: 0 },
})

// Auth guards (requiresAuth, guestOnly, onboarding) are added in Step 2.

router.afterEach((to) => {
  const appName = i18n.global.t('app.name')
  document.title = to.meta.titleKey ? `${i18n.global.t(to.meta.titleKey)} · ${appName}` : appName
})

// After a deploy, an open tab may request a lazy chunk that no longer exists: reload once.
router.onError((error, to) => {
  const message = error instanceof Error ? error.message : String(error)
  if (
    /Failed to fetch dynamically imported module|Importing a module script failed/i.test(message)
  ) {
    window.location.assign(to.fullPath)
  }
})

export default router
