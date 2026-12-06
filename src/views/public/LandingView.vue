<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { LINKS } from '@/utils/links'

// Short public landing for creepguard.gemheap.com. The full product page, pricing and legal
// pages live on gemheap.com (the Paddle-approved site).
const { t } = useI18n()
const steps = ['upload', 'check', 'alert'] as const
const features = ['creep', 'shrink', 'foodCost', 'photos'] as const
const icons: Record<(typeof features)[number], string> = {
  creep: 'bi-graph-up-arrow',
  shrink: 'bi-box-seam',
  foodCost: 'bi-egg-fried',
  photos: 'bi-camera',
}
</script>

<template>
  <article class="landing">
    <section class="row align-items-center g-4 py-4 py-lg-5">
      <div class="col-lg-7">
        <h1 class="display-6 fw-bold mb-3">{{ t('landing.title') }}</h1>
        <p class="lead text-body-secondary mb-4">{{ t('landing.lead') }}</p>
        <div class="d-flex flex-wrap gap-2 mb-2">
          <RouterLink :to="{ name: 'login' }" class="btn btn-primary btn-lg" data-test="start">
            {{ t('landing.start') }}
          </RouterLink>
          <RouterLink :to="{ name: 'login' }" class="btn btn-outline-secondary btn-lg">
            {{ t('landing.login') }}
          </RouterLink>
        </div>
        <p class="small text-body-secondary">
          {{ t('landing.trial') }}
          <a :href="LINKS.pricing" data-test="pricing">{{ t('landing.pricing') }}</a>
        </p>
      </div>
      <div class="col-lg-5">
        <div class="card shadow-sm" aria-hidden="true">
          <div class="card-body">
            <p class="small text-body-secondary mb-2">{{ t('landing.example.title') }}</p>
            <div class="d-flex justify-content-between border-bottom py-2">
              <span>Unt 82% 5 kg</span>
              <span class="badge text-bg-danger">+5.0%</span>
            </div>
            <div class="d-flex justify-content-between border-bottom py-2">
              <span>{{ t('landing.example.oil') }}</span>
              <span class="badge text-bg-warning">{{ t('landing.example.smallerPack') }}</span>
            </div>
            <div class="d-flex justify-content-between py-2">
              <span>{{ t('landing.example.dish') }}</span>
              <span class="tabular-nums">28% → <strong class="text-warning">31%</strong></span>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="py-4" aria-labelledby="how">
      <h2 id="how" class="h4 fw-semibold mb-3">{{ t('landing.how') }}</h2>
      <ol class="row g-3 list-unstyled">
        <li v-for="(s, i) in steps" :key="s" class="col-md-4">
          <div class="card h-100 shadow-sm">
            <div class="card-body">
              <span class="badge rounded-pill text-bg-primary mb-2">{{ i + 1 }}</span>
              <h3 class="h6 fw-semibold">{{ t(`landing.steps.${s}.title`) }}</h3>
              <p class="small text-body-secondary mb-0">{{ t(`landing.steps.${s}.text`) }}</p>
            </div>
          </div>
        </li>
      </ol>
    </section>

    <section class="py-4" aria-labelledby="features">
      <h2 id="features" class="h4 fw-semibold mb-3">{{ t('landing.featuresTitle') }}</h2>
      <div class="row g-3">
        <div v-for="f in features" :key="f" class="col-sm-6 col-lg-3">
          <i class="bi fs-3 text-primary" :class="icons[f]" aria-hidden="true" />
          <h3 class="h6 fw-semibold mt-2">{{ t(`landing.features.${f}.title`) }}</h3>
          <p class="small text-body-secondary">{{ t(`landing.features.${f}.text`) }}</p>
        </div>
      </div>
      <p class="small text-body-secondary mt-2">
        {{ t('landing.data') }}
        <a :href="LINKS.product">{{ t('landing.more') }}</a>
      </p>
    </section>
  </article>
</template>
