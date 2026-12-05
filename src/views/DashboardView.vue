<script setup lang="ts">
import { BAlert, BSpinner } from 'bootstrap-vue-next'
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { getDashboard } from '@/api/recipes'
import DeltaBadge from '@/components/common/DeltaBadge.vue'
import AlertCard from '@/components/recipes/AlertCard.vue'
import FoodCostBadge from '@/components/recipes/FoodCostBadge.vue'
import { useAuthStore } from '@/stores/auth'
import type { Dashboard } from '@/types/api'
import { formatUnitPrice } from '@/utils/format'

const { t } = useI18n()
const auth = useAuthStore()
const data = ref<Dashboard | null>(null)
const error = ref('')

onMounted(async () => {
  try {
    data.value = await getDashboard()
  } catch (err) {
    error.value = (err as Error).message
  }
})

const greeting = computed(() =>
  auth.tenant?.business_name
    ? t('dashboard.welcome', { name: auth.tenant.business_name })
    : t('dashboard.welcomeAnonymous'),
)
const trialUsage = computed(() =>
  auth.tenant?.plan === 'trial'
    ? { used: auth.tenant.trial_invoices_used, limit: auth.tenant.trial_invoice_limit }
    : null,
)
const counters = computed(() =>
  data.value
    ? [
        {
          key: 'invoices',
          value: data.value.counts.invoices_this_month,
          to: { name: 'invoices' },
          icon: 'bi-receipt',
        },
        {
          key: 'review',
          value: data.value.counts.needs_review,
          to: { name: 'invoices', query: { status: 'NEEDS_REVIEW' } },
          icon: 'bi-pencil-square',
        },
        {
          key: 'unmapped',
          value: data.value.counts.unmapped_items,
          to: { name: 'unmapped-items' },
          icon: 'bi-link-45deg',
        },
        {
          key: 'alerts',
          value: data.value.counts.alerts_this_month,
          to: { name: 'alerts' },
          icon: 'bi-bell',
        },
      ]
    : [],
)
</script>

<template>
  <section>
    <div class="d-flex flex-wrap justify-content-between align-items-baseline gap-2 mb-3">
      <div>
        <h1 class="h3 mb-1">{{ greeting }}</h1>
        <p class="text-body-secondary small mb-0" data-test="signed-in">
          {{ t('dashboard.signedInAs', { email: auth.user?.email }) }}
          <template v-if="trialUsage">
            · {{ t('dashboard.freeInvoices') }}:
            <strong data-test="trial-usage">{{ trialUsage.used }} / {{ trialUsage.limit }}</strong>
          </template>
        </p>
      </div>
      <RouterLink :to="{ name: 'invoice-upload' }" class="btn btn-primary">
        <i class="bi bi-cloud-arrow-up me-1" aria-hidden="true" />{{ t('nav.upload') }}
      </RouterLink>
    </div>

    <BAlert v-if="error" :model-value="true" variant="danger">{{ error }}</BAlert>
    <div v-else-if="!data" class="text-center py-5"><BSpinner /></div>

    <template v-else>
      <div class="row g-3 mb-4">
        <div v-for="c in counters" :key="c.key" class="col-6 col-lg-3">
          <RouterLink
            :to="c.to"
            class="card shadow-sm text-decoration-none h-100"
            :data-test="`count-${c.key}`"
          >
            <div class="card-body d-flex align-items-center gap-3">
              <i :class="['bi', c.icon, 'fs-3 text-primary']" aria-hidden="true" />
              <div>
                <div class="fs-4 fw-semibold text-body tabular-nums">{{ c.value }}</div>
                <div class="small text-body-secondary">{{ t(`dashboard.counts.${c.key}`) }}</div>
              </div>
            </div>
          </RouterLink>
        </div>
      </div>

      <div class="row g-4">
        <div class="col-lg-7">
          <div class="d-flex justify-content-between align-items-baseline mb-2">
            <h2 class="h5 mb-0">{{ t('dashboard.recentAlerts') }}</h2>
            <RouterLink :to="{ name: 'alerts' }" class="small">{{
              t('dashboard.viewAll')
            }}</RouterLink>
          </div>
          <p v-if="!data.recent_alerts.length" class="text-body-secondary small">
            {{ t('dashboard.noAlerts') }}
          </p>
          <div class="d-grid gap-3">
            <AlertCard v-for="a in data.recent_alerts" :key="a.alert_id" :alert="a" compact />
          </div>
        </div>
        <div class="col-lg-5 d-grid gap-4 align-content-start">
          <div class="card shadow-sm">
            <div class="card-header bg-body fw-semibold">{{ t('dashboard.worstRecipes') }}</div>
            <ul class="list-group list-group-flush" data-test="worst-recipes">
              <li
                v-for="r in data.worst_recipes"
                :key="r.recipe_id"
                class="list-group-item d-flex align-items-center"
              >
                <RouterLink
                  :to="{ name: 'recipe-edit', params: { id: r.recipe_id } }"
                  class="me-auto"
                  >{{ r.name }}</RouterLink
                >
                <FoodCostBadge :pct="r.food_cost_pct" />
              </li>
              <li
                v-if="!data.worst_recipes.length"
                class="list-group-item small text-body-secondary"
              >
                {{ t('dashboard.noRecipes') }}
                <RouterLink :to="{ name: 'recipe-new' }">{{ t('dashboard.addRecipe') }}</RouterLink>
              </li>
            </ul>
          </div>
          <div class="card shadow-sm">
            <div class="card-header bg-body fw-semibold">{{ t('dashboard.movers') }}</div>
            <ul class="list-group list-group-flush" data-test="movers">
              <li
                v-for="l in data.movers"
                :key="`${l.vendor_slug}/${l.sku_key}`"
                class="list-group-item d-flex align-items-center gap-2 small"
              >
                <span class="me-auto"
                  >{{ l.raw_desc }}
                  <div class="text-body-secondary">{{ l.vendor_name }}</div></span
                >
                <span class="tabular-nums text-nowrap">{{
                  l.norm_unit_price && l.norm_unit
                    ? formatUnitPrice(l.norm_unit_price, l.currency ?? '', l.norm_unit)
                    : ''
                }}</span>
                <DeltaBadge
                  :value="l.delta_vs_prev_pct"
                  :threshold="Number(auth.tenant?.alert_threshold_pct ?? 3)"
                />
              </li>
              <li v-if="!data.movers.length" class="list-group-item small text-body-secondary">
                {{ t('dashboard.noMovers') }}
              </li>
            </ul>
          </div>
        </div>
      </div>
    </template>
  </section>
</template>
