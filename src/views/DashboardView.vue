<script setup lang="ts">
import { BAlert, BBadge } from 'bootstrap-vue-next'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAuthStore } from '@/stores/auth'

// The real dashboard widgets (alerts, movers, food cost) arrive in Step 5.
const { t } = useI18n()
const auth = useAuthStore()

const greeting = computed(() =>
  auth.tenant?.business_name
    ? t('dashboard.welcome', { name: auth.tenant.business_name })
    : t('dashboard.welcomeAnonymous'),
)

const trialUsage = computed(() => {
  const tenant = auth.tenant
  if (!tenant || tenant.plan !== 'trial') return null
  return { used: tenant.trial_invoices_used, limit: tenant.trial_invoice_limit }
})

const cards = [
  {
    to: { name: 'invoice-upload' },
    title: 'pages.invoiceUpload',
    text: 'dashboard.cards.upload',
    icon: 'bi-cloud-arrow-up',
    step: null,
  },
  {
    to: { name: 'items' },
    title: 'pages.items',
    text: 'dashboard.cards.items',
    icon: 'bi-graph-up-arrow',
    step: null,
  },
  {
    to: { name: 'recipes' },
    title: 'pages.recipes',
    text: 'dashboard.cards.recipes',
    icon: 'bi-journal-text',
    step: 5,
  },
] as const
</script>

<template>
  <section>
    <h1 class="h3 mb-1">{{ greeting }}</h1>
    <p class="text-body-secondary small mb-3" data-test="signed-in">
      {{ t('dashboard.signedInAs', { email: auth.user?.email }) }}
      <template v-if="trialUsage">
        · {{ t('dashboard.freeInvoices') }}:
        <strong data-test="trial-usage">{{ trialUsage.used }} / {{ trialUsage.limit }}</strong>
      </template>
    </p>

    <BAlert :model-value="true" variant="info" class="d-flex gap-2">
      <i class="bi bi-info-circle" aria-hidden="true" />
      <span>{{ t('dashboard.shellNotice') }}</span>
    </BAlert>

    <h2 class="h5 mb-3">{{ t('dashboard.nextSteps') }}</h2>
    <div class="row g-3">
      <div v-for="card in cards" :key="card.title" class="col-12 col-md-4">
        <RouterLink :to="card.to" class="card h-100 text-decoration-none shadow-sm card-link">
          <div class="card-body">
            <div class="d-flex justify-content-between align-items-start mb-2">
              <i :class="['bi', card.icon, 'fs-3 text-primary']" aria-hidden="true" />
              <BBadge v-if="card.step" variant="light" class="text-body-secondary border">
                {{ t('placeholder.plannedStep', { step: card.step }) }}
              </BBadge>
            </div>
            <h3 class="h6 text-body">{{ t(card.title) }}</h3>
            <p class="small text-body-secondary mb-0">{{ t(card.text) }}</p>
          </div>
        </RouterLink>
      </div>
    </div>
  </section>
</template>

<style scoped>
.card-link {
  transition:
    transform 0.15s ease,
    box-shadow 0.15s ease;
}
.card-link:hover {
  transform: translateY(-2px);
}
</style>
