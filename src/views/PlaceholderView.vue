<script setup lang="ts">
import { BBadge } from 'bootstrap-vue-next'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'

// Stand-in for pages that are planned but not built yet (see route meta.plannedStep).
const { t } = useI18n()
const route = useRoute()

const title = computed(() => (route.meta.titleKey ? t(route.meta.titleKey) : ''))
const step = computed(() => route.meta.plannedStep ?? 0)
</script>

<template>
  <section class="py-4">
    <div class="d-flex align-items-center gap-3 mb-3">
      <h1 class="h3 mb-0">{{ title }}</h1>
      <BBadge variant="secondary" pill>{{ t('placeholder.plannedStep', { step }) }}</BBadge>
    </div>
    <p class="text-body-secondary">{{ t('placeholder.description', { step }) }}</p>
    <RouterLink :to="{ name: 'dashboard' }" class="btn btn-outline-primary btn-sm">
      <i class="bi bi-arrow-left me-1" aria-hidden="true" />{{ t('placeholder.backToDashboard') }}
    </RouterLink>
  </section>
</template>
