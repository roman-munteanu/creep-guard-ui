<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>

<template>
  <section class="text-center py-5">
    <p class="display-1 fw-bold text-primary mb-2">404</p>
    <h1 class="h3">{{ t('pages.notFound') }}</h1>
    <p class="text-body-secondary">{{ t('notFound.message') }}</p>
    <RouterLink :to="{ name: 'dashboard' }" class="btn btn-primary">{{
      t('notFound.home')
    }}</RouterLink>
  </section>
</template>
