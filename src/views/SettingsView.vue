<script setup lang="ts">
import { BAlert, BButton, BSpinner } from 'bootstrap-vue-next'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import BusinessFields from '@/components/settings/BusinessFields.vue'
import { useSettingsForm } from '@/composables/useSettingsForm'
import { accountExportUrl, deleteAccount, itemsCsvUrl } from '@/api/account'
import { useAuthStore } from '@/stores/auth'

const { t } = useI18n()
const router = useRouter()
const auth = useAuthStore()
const { form, fieldErrors, saving, save } = useSettingsForm()

const status = ref<{ variant: 'success' | 'danger'; text: string } | null>(null)

const trial = computed(() =>
  auth.tenant?.plan === 'trial'
    ? { used: auth.tenant.trial_invoices_used, limit: auth.tenant.trial_invoice_limit }
    : null,
)

async function submit() {
  status.value = null
  try {
    const ok = await save({
      business_name: form.businessName,
      currency: form.currency,
      alert_threshold_pct: String(form.threshold),
      email_alerts_enabled: form.emailAlertsEnabled,
      track_pack_shrink: form.trackPackShrink,
      alert_email: form.alertEmail || auth.user?.email,
      food_cost_target_pct: String(form.foodCostTarget),
      food_cost_max_pct: String(form.foodCostMax),
    })
    if (ok) status.value = { variant: 'success', text: t('settings.saved') }
  } catch (err) {
    status.value = {
      variant: 'danger',
      text: t('settings.saveFailed', { message: (err as Error).message }),
    }
  }
}

const deleteConfirm = ref('')
const deleting = ref(false)
const deleteError = ref('')

async function removeAccount() {
  deleting.value = true
  deleteError.value = ''
  try {
    await deleteAccount()
    auth.clear()
    await router.replace({ name: 'login', query: { deleted: '1' } })
  } catch (err) {
    deleteError.value = t('settings.deleteFailed', { message: (err as Error).message })
  } finally {
    deleting.value = false
  }
}

async function logout() {
  await auth.logout().catch(() => undefined)
  await router.replace({ name: 'login' })
}
</script>

<template>
  <section class="row justify-content-center">
    <div class="col-12 col-lg-9 col-xl-8">
      <h1 class="h3 mb-4">{{ t('pages.settings') }}</h1>

      <BAlert v-if="status" :model-value="true" :variant="status.variant" data-test="status">
        {{ status.text }}
      </BAlert>

      <form novalidate @submit.prevent="submit">
        <div class="card shadow-sm mb-4">
          <div class="card-header bg-body fw-semibold">{{ t('settings.business') }}</div>
          <div class="card-body">
            <BusinessFields
              v-model:business-name="form.businessName"
              v-model:currency="form.currency"
              v-model:threshold="form.threshold"
              :errors="fieldErrors"
            />
          </div>
        </div>

        <div class="card shadow-sm mb-4">
          <div class="card-header bg-body fw-semibold">{{ t('settings.alerts') }}</div>
          <div class="card-body">
            <div class="form-check form-switch mb-2">
              <input
                id="email-alerts"
                v-model="form.emailAlertsEnabled"
                class="form-check-input"
                type="checkbox"
                role="switch"
                data-test="email-alerts"
              />
              <label class="form-check-label" for="email-alerts">{{
                t('settings.emailAlerts')
              }}</label>
            </div>
            <div class="form-check form-switch mb-3">
              <input
                id="pack-shrink"
                v-model="form.trackPackShrink"
                class="form-check-input"
                type="checkbox"
                role="switch"
              />
              <label class="form-check-label" for="pack-shrink">{{
                t('settings.trackPackShrink')
              }}</label>
            </div>
            <label for="alert-email" class="form-label">{{ t('settings.alertEmail') }}</label>
            <input
              id="alert-email"
              v-model.trim="form.alertEmail"
              type="email"
              class="form-control"
              :class="{ 'is-invalid': fieldErrors.alert_email }"
              :disabled="!form.emailAlertsEnabled"
              autocomplete="email"
            />
            <div v-if="fieldErrors.alert_email" class="invalid-feedback">
              {{ fieldErrors.alert_email }}
            </div>
            <div v-else class="form-text">{{ t('settings.alertEmailHelp') }}</div>
          </div>
        </div>

        <div class="card shadow-sm mb-4">
          <div class="card-header bg-body fw-semibold">{{ t('settings.foodCost') }}</div>
          <div class="card-body row g-3">
            <div class="col-sm-6">
              <label for="fc-target" class="form-label">{{ t('settings.foodCostTarget') }}</label>
              <div class="input-group">
                <input
                  id="fc-target"
                  v-model="form.foodCostTarget"
                  type="number"
                  step="1"
                  min="5"
                  max="95"
                  class="form-control"
                  :class="{ 'is-invalid': fieldErrors.food_cost_target_pct }"
                />
                <span class="input-group-text">%</span>
              </div>
            </div>
            <div class="col-sm-6">
              <label for="fc-max" class="form-label">{{ t('settings.foodCostMax') }}</label>
              <div class="input-group has-validation">
                <input
                  id="fc-max"
                  v-model="form.foodCostMax"
                  type="number"
                  step="1"
                  min="5"
                  max="95"
                  class="form-control"
                  :class="{ 'is-invalid': fieldErrors.food_cost_max_pct }"
                />
                <span class="input-group-text">%</span>
                <div v-if="fieldErrors.food_cost_max_pct" class="invalid-feedback">
                  {{ fieldErrors.food_cost_max_pct }}
                </div>
              </div>
            </div>
            <div class="col-12 form-text mt-1">{{ t('settings.foodCostHelp') }}</div>
          </div>
        </div>

        <div class="d-flex justify-content-end mb-5">
          <BButton type="submit" variant="primary" :disabled="saving" data-test="save">
            <BSpinner v-if="saving" small class="me-2" />{{
              saving ? t('common.saving') : t('settings.save')
            }}
          </BButton>
        </div>
      </form>

      <div class="card shadow-sm mb-4">
        <div class="card-header bg-body fw-semibold">{{ t('settings.account') }}</div>
        <div class="card-body">
          <dl class="row mb-0">
            <dt class="col-sm-4">{{ t('settings.loginEmail') }}</dt>
            <dd class="col-sm-8" data-test="login-email">{{ auth.user?.email }}</dd>
            <dt class="col-sm-4">{{ t('settings.plan') }}</dt>
            <dd class="col-sm-8">
              <template v-if="trial">{{ t('settings.planTrial', trial) }}</template>
              <template v-else>{{ t(`billing.plans.${auth.tenant?.plan}`) }}</template>
              <RouterLink v-if="auth.billing" :to="{ name: 'billing' }" class="ms-2">{{
                t('settings.manageBilling')
              }}</RouterLink>
            </dd>
          </dl>
          <BButton
            variant="outline-secondary"
            size="sm"
            class="mt-3"
            data-test="logout"
            @click="logout"
          >
            <i class="bi bi-box-arrow-right me-1" aria-hidden="true" />{{ t('settings.logout') }}
          </BButton>
        </div>
      </div>

      <div class="card shadow-sm mb-4">
        <div class="card-header bg-body fw-semibold">{{ t('settings.data') }}</div>
        <div class="card-body">
          <p class="small text-body-secondary">{{ t('settings.dataHelp') }}</p>
          <div class="d-flex flex-wrap gap-2">
            <a
              :href="accountExportUrl()"
              class="btn btn-sm btn-outline-primary"
              download
              data-test="export-all"
            >
              <i class="bi bi-download me-1" aria-hidden="true" />{{ t('settings.exportAll') }}
            </a>
            <a
              :href="itemsCsvUrl()"
              class="btn btn-sm btn-outline-primary"
              download
              data-test="export-items"
            >
              <i class="bi bi-filetype-csv me-1" aria-hidden="true" />{{
                t('settings.exportItems')
              }}
            </a>
          </div>
        </div>
      </div>

      <div class="card border-danger-subtle shadow-sm mb-5">
        <div class="card-header bg-danger-subtle fw-semibold">{{ t('settings.deleteTitle') }}</div>
        <form class="card-body" novalidate @submit.prevent="removeAccount">
          <p class="small">{{ t('settings.deleteHelp') }}</p>
          <div class="d-flex flex-wrap gap-2 align-items-center">
            <input
              v-model="deleteConfirm"
              class="form-control form-control-sm delete-input"
              :placeholder="t('settings.deleteType')"
              autocomplete="off"
              data-test="delete-confirm"
            />
            <BButton
              type="submit"
              size="sm"
              variant="danger"
              :disabled="deleteConfirm !== 'DELETE' || deleting"
              data-test="delete-account"
            >
              <BSpinner v-if="deleting" small class="me-1" />{{ t('settings.deleteButton') }}
            </BButton>
          </div>
          <p v-if="deleteError" class="small text-danger mt-2 mb-0">{{ deleteError }}</p>
        </form>
      </div>
    </div>
  </section>
</template>

<style scoped>
.delete-input {
  max-width: 14rem;
}
</style>
