<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import LocaleSwitcher from '@/components/common/LocaleSwitcher.vue'
import { LINKS } from '@/utils/links'

const { t } = useI18n()
</script>

<template>
  <div class="d-flex flex-column min-vh-100 bg-body-tertiary">
    <header class="container py-4 d-flex align-items-center">
      <RouterLink
        :to="{ name: 'landing' }"
        class="d-inline-flex align-items-center gap-2 text-decoration-none"
      >
        <img src="/favicon.svg" alt="" width="32" height="32" />
        <span class="fs-5 fw-semibold text-body">{{ t('app.name') }}</span>
      </RouterLink>
      <nav class="ms-auto d-flex align-items-center gap-3 small">
        <ul class="navbar-nav">
          <LocaleSwitcher />
        </ul>
        <a :href="LINKS.pricing" class="link-secondary">{{ t('footer.pricing') }}</a>
        <RouterLink :to="{ name: 'login' }" class="link-secondary">{{
          t('landing.login')
        }}</RouterLink>
      </nav>
    </header>

    <main class="container flex-grow-1 pb-5">
      <RouterView />
    </main>

    <footer
      class="container py-3 small text-body-secondary d-flex flex-wrap gap-3"
      data-test="footer"
    >
      <span>© Gemheap</span>
      <a :href="LINKS.product" class="link-secondary">{{ t('footer.about') }}</a>
      <a :href="LINKS.pricing" class="link-secondary">{{ t('footer.pricing') }}</a>
      <a :href="LINKS.terms" class="link-secondary">{{ t('footer.terms') }}</a>
      <a :href="LINKS.privacy" class="link-secondary">{{ t('footer.privacy') }}</a>
      <a :href="LINKS.refund" class="link-secondary">{{ t('footer.refund') }}</a>
      <a :href="LINKS.support" class="link-secondary">{{ t('footer.support') }}</a>
      <RouterLink :to="{ name: 'privacy' }" class="link-secondary">{{
        t('pages.privacy')
      }}</RouterLink>
    </footer>
  </div>
</template>
