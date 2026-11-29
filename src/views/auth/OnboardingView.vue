<script setup lang="ts">
import { BAlert, BButton, BSpinner } from 'bootstrap-vue-next'
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import BusinessFields from '@/components/settings/BusinessFields.vue'
import { useSettingsForm } from '@/composables/useSettingsForm'
import { markOnboardingSkipped, safeRedirect } from '@/router/guards'

// First-login step: business name, currency and alert threshold. Skippable.
const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const { form, fieldErrors, saving, save } = useSettingsForm()
const error = ref('')

function next() {
  return router.replace(safeRedirect(route.query.redirect) ?? { name: 'dashboard' })
}

async function submit() {
  error.value = ''
  try {
    const ok = await save({
      business_name: form.businessName,
      currency: form.currency,
      alert_threshold_pct: String(form.threshold),
    })
    if (ok) await next()
  } catch (err) {
    error.value = t('settings.saveFailed', { message: (err as Error).message })
  }
}

function skip() {
  markOnboardingSkipped()
  void next()
}
</script>

<template>
  <div class="row justify-content-center">
    <div class="col-12 col-md-9 col-lg-7">
      <h1 class="h3 mb-2">{{ t('onboarding.title') }}</h1>
      <p class="text-body-secondary mb-4">{{ t('onboarding.subtitle') }}</p>

      <BAlert v-if="error" :model-value="true" variant="danger">{{ error }}</BAlert>

      <form class="card shadow-sm" novalidate @submit.prevent="submit">
        <div class="card-body p-4">
          <BusinessFields
            v-model:business-name="form.businessName"
            v-model:currency="form.currency"
            v-model:threshold="form.threshold"
            :errors="fieldErrors"
          />
          <div class="d-flex flex-wrap gap-2 justify-content-end mt-4">
            <BButton type="button" variant="link" data-test="skip" @click="skip">
              {{ t('onboarding.skip') }}
            </BButton>
            <BButton
              type="submit"
              variant="primary"
              :disabled="saving || !form.businessName.trim()"
              data-test="save"
            >
              <BSpinner v-if="saving" small class="me-2" />{{ t('onboarding.save') }}
            </BButton>
          </div>
        </div>
      </form>
    </div>
  </div>
</template>
