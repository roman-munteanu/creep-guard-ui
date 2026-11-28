<script setup lang="ts">
import {
  BButton,
  BCollapse,
  BDropdownDivider,
  BDropdownItem,
  BNavbar,
  BNavbarBrand,
  BNavbarNav,
  BNavbarToggle,
  BNavItem,
  BNavItemDropdown,
} from 'bootstrap-vue-next'
import { onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAuthStore } from '@/stores/auth'

const { t } = useI18n()
const auth = useAuthStore()

const navItems = [
  { to: { name: 'dashboard' }, label: 'nav.dashboard', icon: 'bi-speedometer2' },
  { to: { name: 'invoices' }, label: 'nav.invoices', icon: 'bi-receipt' },
  { to: { name: 'items' }, label: 'nav.items', icon: 'bi-clock-history' },
  { to: { name: 'ingredients' }, label: 'nav.ingredients', icon: 'bi-basket' },
  { to: { name: 'recipes' }, label: 'nav.recipes', icon: 'bi-journal-text' },
  { to: { name: 'alerts' }, label: 'nav.alerts', icon: 'bi-bell' },
] as const

onMounted(() => {
  if (!auth.loaded) void auth.fetchMe()
})
</script>

<template>
  <div class="d-flex flex-column min-vh-100">
    <BNavbar data-bs-theme="dark" toggleable="lg" variant="primary" class="shadow-sm">
      <BNavbarBrand :to="{ name: 'dashboard' }" class="d-flex align-items-center gap-2">
        <img src="/favicon.svg" alt="" width="28" height="28" />
        <span class="fw-semibold">{{ t('app.name') }}</span>
      </BNavbarBrand>

      <BNavbarToggle target="main-nav" :aria-label="t('nav.toggle')" />

      <BCollapse id="main-nav" is-nav>
        <BNavbarNav class="me-auto">
          <BNavItem v-for="item in navItems" :key="item.label" :to="item.to" active-class="active">
            <i :class="['bi', item.icon, 'me-1']" aria-hidden="true" />{{ t(item.label) }}
          </BNavItem>
        </BNavbarNav>

        <BNavbarNav class="align-items-lg-center gap-2">
          <BButton :to="{ name: 'invoice-upload' }" variant="light" size="sm" class="my-2 my-lg-0">
            <i class="bi bi-cloud-arrow-up me-1" aria-hidden="true" />{{ t('nav.upload') }}
          </BButton>
          <BNavItemDropdown end :text="auth.tenant?.business_name || t('nav.account')">
            <BDropdownItem :to="{ name: 'settings' }">
              <i class="bi bi-gear me-2" aria-hidden="true" />{{ t('nav.settings') }}
            </BDropdownItem>
            <BDropdownDivider />
            <BDropdownItem disabled>
              <i class="bi bi-box-arrow-right me-2" aria-hidden="true" />{{ t('nav.logout') }}
            </BDropdownItem>
          </BNavItemDropdown>
        </BNavbarNav>
      </BCollapse>
    </BNavbar>

    <main class="container-xl py-4 flex-grow-1">
      <RouterView />
    </main>

    <footer class="border-top py-3 text-center small text-body-secondary">
      {{ t('app.name') }} · {{ t('app.tagline') }}
    </footer>
  </div>
</template>
