import 'bootstrap/dist/css/bootstrap.min.css'
import 'bootstrap-vue-next/dist/bootstrap-vue-next.css'
import 'bootstrap-icons/font/bootstrap-icons.min.css'
import './assets/styles/main.css'

import { createBootstrap } from 'bootstrap-vue-next'
import { createPinia } from 'pinia'
import { createApp } from 'vue'
import App from './App.vue'
import { onUnauthorized } from './api/client'
import i18n from './i18n'
import router from './router'
import { installGuards } from './router/guards'
import { useAuthStore } from './stores/auth'

const app = createApp(App)

app.use(createPinia())
installGuards(router)
app.use(router)
app.use(i18n)
app.use(createBootstrap())

// A 401 while logged in means the session expired: go to the login page and come back afterwards.
// (Before login, the router guard handles 401s from GET /api/me itself.)
onUnauthorized(() => {
  const auth = useAuthStore()
  if (!auth.isAuthenticated) return
  auth.clear()
  const current = router.currentRoute.value
  void router.push({ name: 'login', query: { redirect: current.fullPath } })
})

app.mount('#app')
