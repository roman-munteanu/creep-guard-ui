<script setup lang="ts">
import { BAlert, BBadge, BButton, BSpinner } from 'bootstrap-vue-next'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAuthStore } from '@/stores/auth'

// Step 1: application shell + API connectivity check via GET /api/me.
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
    step: 3,
  },
  {
    to: { name: 'items' },
    title: 'pages.items',
    text: 'dashboard.cards.items',
    icon: 'bi-graph-up-arrow',
    step: 4,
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
    <h1 class="h3 mb-3">{{ greeting }}</h1>

    <BAlert :model-value="true" variant="info" class="d-flex gap-2">
      <i class="bi bi-info-circle" aria-hidden="true" />
      <span>{{ t('dashboard.shellNotice') }}</span>
    </BAlert>

    <div class="d-flex flex-wrap align-items-center gap-3 mb-4 small">
      <span class="fw-semibold">{{ t('dashboard.apiStatus') }}:</span>
      <span v-if="!auth.loaded" class="text-body-secondary">
        <BSpinner small class="me-1" />{{ t('common.loading') }}
      </span>
      <template v-else-if="auth.error">
        <span class="text-danger" data-test="api-error">
          <i class="bi bi-x-circle me-1" aria-hidden="true" />{{
            t('dashboard.apiUnreachable', { message: auth.error.message })
          }}
        </span>
        <BButton size="sm" variant="outline-secondary" @click="auth.fetchMe()">{{
          t('common.retry')
        }}</BButton>
        <span class="w-100 text-body-secondary">{{ t('dashboard.apiHint') }}</span>
      </template>
      <span v-else-if="auth.isAuthenticated" class="text-success" data-test="api-ok">
        <i class="bi bi-check-circle me-1" aria-hidden="true" />{{ t('dashboard.apiOk') }} ·
        {{ auth.user?.email }}
      </span>
      <span v-else class="text-body-secondary">{{ t('dashboard.notLoggedIn') }}</span>

      <span v-if="trialUsage" class="ms-lg-auto">
        {{ t('dashboard.freeInvoices') }}:
        <strong>{{ trialUsage.used }} / {{ trialUsage.limit }}</strong>
      </span>
    </div>

    <h2 class="h5 mb-3">{{ t('dashboard.nextSteps') }}</h2>
    <div class="row g-3">
      <div v-for="card in cards" :key="card.title" class="col-12 col-md-4">
        <RouterLink :to="card.to" class="card h-100 text-decoration-none shadow-sm card-link">
          <div class="card-body">
            <div class="d-flex justify-content-between align-items-start mb-2">
              <i :class="['bi', card.icon, 'fs-3 text-primary']" aria-hidden="true" />
              <BBadge variant="light" class="text-body-secondary border">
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
