<script setup lang="ts">
import { BAlert, BButton, BProgress, BSpinner } from 'bootstrap-vue-next'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { type BillingStatus, getBilling, openPortal, startCheckout } from '@/api/billing'
import { useAuthStore } from '@/stores/auth'
import { LINKS } from '@/utils/links'

// Plan, usage and upgrade (Step 10). Checkout runs on gemheap.com/pay (Paddle-approved), the
// plan is switched on by Paddle's webhook, so after returning (?paid=1) this page polls briefly.
const { t, d } = useI18n()
const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const status = ref<BillingStatus | null>(null)
const error = ref('')
const busy = ref('')
const interval = ref<'monthly' | 'yearly'>('monthly')
const waiting = ref(route.query.paid === '1')
let timer: ReturnType<typeof setTimeout> | undefined

/** Display prices (USD, before tax) — must match the Paddle prices and gemheap.com/creepguard. */
const CATALOG = {
  starter: { monthly: 9, yearly: 90, invoices: 60, ai: 20, venues: 1, users: 1 },
  pro: { monthly: 19, yearly: 190, invoices: 250, ai: 150, venues: 3, users: 3 },
} as const
type PlanName = keyof typeof CATALOG

const plans = computed(() =>
  (Object.keys(CATALOG) as PlanName[])
    .map((name) => ({ name, key: `${name}_${interval.value}`, ...CATALOG[name] }))
    .filter((p) => status.value?.prices.includes(p.key)),
)
const paid = computed(() => status.value?.plan !== 'trial' && status.value?.plan !== undefined)
const day = (s?: string) => (s ? d(new Date(s)) : '')

async function load() {
  try {
    status.value = await getBilling()
    error.value = ''
  } catch (err) {
    error.value = (err as Error).message
  }
}

// After checkout the webhook usually lands within seconds; poll for up to ~30 s.
async function waitForActivation(tries = 10) {
  await load()
  if (status.value?.has_subscription || tries <= 0) {
    waiting.value = false
    void auth.fetchMe()
    void router.replace({ query: {} })
    return
  }
  timer = setTimeout(() => void waitForActivation(tries - 1), 3000)
}

async function go(action: 'checkout' | 'portal', price = '') {
  busy.value = action + price
  error.value = ''
  try {
    const { url } = action === 'checkout' ? await startCheckout(price) : await openPortal()
    window.location.assign(url)
  } catch (err) {
    error.value = (err as Error).message
    busy.value = ''
  }
}

onMounted(() => (waiting.value ? waitForActivation() : load()))
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <section class="row justify-content-center">
    <div class="col-12 col-lg-10 col-xl-9">
      <h1 class="h3 mb-3">{{ t('billing.title') }}</h1>

      <BAlert v-if="waiting" :model-value="true" variant="info" data-test="activating">
        <BSpinner small class="me-2" />{{ t('billing.activating') }}
      </BAlert>
      <BAlert v-if="error" :model-value="true" variant="danger" data-test="error">{{
        error
      }}</BAlert>

      <div v-if="!status && !error" class="text-center py-5"><BSpinner /></div>

      <template v-if="status">
        <BAlert
          v-if="status.upload_block"
          :model-value="true"
          variant="warning"
          data-test="upload-block"
        >
          {{ t(`billing.block.${status.upload_block}`) }}
        </BAlert>

        <div class="card shadow-sm mb-4" data-test="current-plan">
          <div class="card-body d-flex flex-wrap gap-3 align-items-center">
            <div class="me-auto">
              <div class="small text-body-secondary">{{ t('billing.current') }}</div>
              <div class="fs-5 fw-semibold">
                {{ t(`billing.plans.${status.plan}`) }}
                <span v-if="paid" class="badge text-bg-secondary ms-1">{{
                  t(`billing.status.${status.status}`, status.status)
                }}</span>
              </div>
              <div v-if="status.cancel_at" class="small text-warning">
                {{ t('billing.cancelAt', { date: day(status.cancel_at) }) }}
              </div>
              <div v-else-if="status.current_period_end" class="small text-body-secondary">
                {{ t('billing.renews', { date: day(status.current_period_end) }) }}
              </div>
            </div>
            <BButton
              v-if="status.has_subscription || paid"
              variant="outline-primary"
              :disabled="!!busy"
              data-test="portal"
              @click="go('portal')"
            >
              <BSpinner v-if="busy === 'portal'" small class="me-1" />{{ t('billing.manage') }}
            </BButton>
          </div>
          <div class="card-body border-top">
            <template v-if="!paid">
              <div class="d-flex justify-content-between small mb-1">
                <span>{{ t('billing.trialUsage') }}</span>
                <span class="tabular-nums" data-test="trial-usage"
                  >{{ status.trial_used }} / {{ status.trial_limit }}</span
                >
              </div>
              <BProgress :value="status.trial_used" :max="status.trial_limit || 1" height="6px" />
            </template>
            <template v-else>
              <div class="d-flex justify-content-between small mb-1">
                <span>{{ t('billing.monthUsage') }}</span>
                <span class="tabular-nums"
                  >{{ status.usage.invoices }} / {{ status.invoice_limit }}</span
                >
              </div>
              <BProgress
                :value="status.usage.invoices"
                :max="status.invoice_limit || 1"
                height="6px"
                class="mb-3"
              />
              <div class="d-flex justify-content-between small">
                <span>{{ t('billing.aiUsage') }}</span>
                <span class="tabular-nums"
                  >{{ status.usage.ai_invoices }} / {{ status.ai_limit }}</span
                >
              </div>
            </template>
          </div>
        </div>

        <template v-if="!status.has_subscription && plans.length">
          <div class="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
            <h2 class="h5 mb-0">{{ t('billing.choose') }}</h2>
            <div class="btn-group btn-group-sm" role="group">
              <BButton
                v-for="i in ['monthly', 'yearly'] as const"
                :key="i"
                :variant="interval === i ? 'primary' : 'outline-primary'"
                :data-test="`interval-${i}`"
                @click="interval = i"
                >{{ t(`billing.${i}`) }}</BButton
              >
            </div>
          </div>
          <div class="row g-3 mb-3">
            <div v-for="p in plans" :key="p.key" class="col-md-6">
              <div class="card h-100 shadow-sm" :data-test="`plan-${p.key}`">
                <div class="card-body d-flex flex-column">
                  <h3 class="h5">{{ t(`billing.plans.${p.name}`) }}</h3>
                  <p class="fs-3 fw-bold mb-0">
                    ${{ interval === 'monthly' ? p.monthly : p.yearly }}
                    <small class="fs-6 fw-normal text-body-secondary">{{
                      t(interval === 'monthly' ? 'billing.perMonth' : 'billing.perYear')
                    }}</small>
                  </p>
                  <p v-if="interval === 'yearly'" class="small text-success">
                    {{ t('billing.twoMonthsFree') }}
                  </p>
                  <ul class="small text-body-secondary mt-2 flex-grow-1">
                    <li>{{ t('billing.f.invoices', { n: p.invoices }) }}</li>
                    <li>{{ t('billing.f.ai', { n: p.ai }) }}</li>
                    <li>{{ t('billing.f.venues', { n: p.venues }, p.venues) }}</li>
                    <li>{{ t('billing.f.users', { n: p.users }, p.users) }}</li>
                  </ul>
                  <BButton
                    variant="primary"
                    :disabled="!!busy"
                    :data-test="`buy-${p.key}`"
                    @click="go('checkout', p.key)"
                  >
                    <BSpinner v-if="busy === 'checkout' + p.key" small class="me-1" />{{
                      t('billing.upgrade')
                    }}
                  </BButton>
                </div>
              </div>
            </div>
          </div>
          <p class="small text-body-secondary">
            {{ t('billing.note') }}
            <a :href="LINKS.terms" target="_blank" rel="noopener">{{ t('footer.terms') }}</a> ·
            <a :href="LINKS.refund" target="_blank" rel="noopener">{{ t('footer.refund') }}</a>
          </p>
        </template>
      </template>
    </div>
  </section>
</template>
