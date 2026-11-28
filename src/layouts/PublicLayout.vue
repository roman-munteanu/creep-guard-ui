<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>

<template>
  <div class="d-flex flex-column min-vh-100 bg-body-tertiary">
    <header class="container py-4">
      <RouterLink
        :to="{ name: 'dashboard' }"
        class="d-inline-flex align-items-center gap-2 text-decoration-none"
      >
        <img src="/favicon.svg" alt="" width="32" height="32" />
        <span class="fs-5 fw-semibold text-body">{{ t('app.name') }}</span>
      </RouterLink>
    </header>

    <main class="container flex-grow-1 pb-5">
      <RouterView />
    </main>

    <footer class="container py-3 small text-body-secondary">
      <RouterLink :to="{ name: 'privacy' }" class="link-secondary">{{
        t('pages.privacy')
      }}</RouterLink>
    </footer>
  </div>
</template>
