<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { LINKS } from '@/utils/links'

// Short privacy notice for the pilot (the full policy comes with the public site in Step 7).
const { t } = useI18n()
const sections = ['what', 'files', 'use', 'processors', 'rights', 'contact'] as const
</script>

<template>
  <article class="row justify-content-center">
    <div class="col-12 col-lg-8 col-xl-7">
      <h1 class="h3 mb-1">{{ t('privacy.title') }}</h1>
      <p class="small text-body-secondary mb-4">{{ t('privacy.updated') }}</p>
      <section v-for="s in sections" :key="s" class="mb-4" :data-test="`privacy-${s}`">
        <h2 class="h6 fw-semibold">{{ t(`privacy.${s}.title`) }}</h2>
        <p class="mb-0">{{ t(`privacy.${s}.text`) }}</p>
      </section>
      <p class="small">
        <a :href="LINKS.privacy" data-test="full-policy">{{ t('privacy.full') }}</a>
      </p>
      <RouterLink :to="{ name: 'login' }" class="btn btn-outline-primary btn-sm">{{
        t('privacy.back')
      }}</RouterLink>
    </div>
  </article>
</template>
