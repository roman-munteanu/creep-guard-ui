<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { CURRENCIES } from '@/types/api'

// Shared by Onboarding and Settings.
defineProps<{ errors: Record<string, string> }>()
const businessName = defineModel<string>('businessName', { required: true })
const currency = defineModel<string>('currency', { required: true })
const threshold = defineModel<string>('threshold', { required: true })

const { t } = useI18n()
</script>

<template>
  <div class="mb-3">
    <label for="business-name" class="form-label">{{ t('settings.businessName') }}</label>
    <input
      id="business-name"
      v-model="businessName"
      type="text"
      maxlength="100"
      class="form-control"
      :class="{ 'is-invalid': errors.business_name }"
      :placeholder="t('settings.businessNamePlaceholder')"
      required
      data-test="business-name"
    />
    <div v-if="errors.business_name" class="invalid-feedback">{{ errors.business_name }}</div>
    <div v-else class="form-text">{{ t('settings.businessNameHelp') }}</div>
  </div>

  <div class="row g-3 mb-3">
    <div class="col-sm-6">
      <label for="currency" class="form-label">{{ t('settings.currency') }}</label>
      <select
        id="currency"
        v-model="currency"
        class="form-select"
        :class="{ 'is-invalid': errors.currency }"
        data-test="currency"
      >
        <option v-for="c in CURRENCIES" :key="c" :value="c">{{ c }}</option>
      </select>
      <div v-if="errors.currency" class="invalid-feedback">{{ errors.currency }}</div>
    </div>
    <div class="col-sm-6">
      <label for="threshold" class="form-label">{{ t('settings.threshold') }}</label>
      <div class="input-group has-validation">
        <input
          id="threshold"
          v-model="threshold"
          type="number"
          inputmode="decimal"
          min="0.5"
          max="50"
          step="0.5"
          class="form-control"
          :class="{ 'is-invalid': errors.alert_threshold_pct }"
          data-test="threshold"
        />
        <span class="input-group-text">%</span>
        <div v-if="errors.alert_threshold_pct" class="invalid-feedback">
          {{ errors.alert_threshold_pct }}
        </div>
      </div>
      <div class="form-text">{{ t('settings.thresholdHelp') }}</div>
    </div>
  </div>
</template>
