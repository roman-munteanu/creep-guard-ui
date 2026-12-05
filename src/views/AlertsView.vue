<script setup lang="ts">
import { BAlert } from 'bootstrap-vue-next'
import { onMounted, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { listAlerts } from '@/api/recipes'
import AlertCard from '@/components/recipes/AlertCard.vue'
import type { Alert } from '@/types/domain'
import LoadingBlock from '@/components/common/LoadingBlock.vue'

const { t } = useI18n()
const alerts = ref<Alert[]>([])
const loading = ref(true)
const error = ref('')
const range = reactive({ from: '', to: '' })

async function load() {
  loading.value = true
  try {
    alerts.value = (await listAlerts(range)).items
  } catch (err) {
    error.value = (err as Error).message
  } finally {
    loading.value = false
  }
}
onMounted(load)
watch(range, load)
</script>

<template>
  <section>
    <h1 class="h3 mb-1">{{ t('alerts.title') }}</h1>
    <p class="text-body-secondary small">{{ t('alerts.subtitle') }}</p>
    <div class="row g-2 mb-3">
      <div class="col-6 col-md-2">
        <label class="form-label small mb-1" for="a-from">{{ t('range.from') }}</label>
        <input id="a-from" v-model="range.from" type="date" class="form-control form-control-sm" />
      </div>
      <div class="col-6 col-md-2">
        <label class="form-label small mb-1" for="a-to">{{ t('range.to') }}</label>
        <input id="a-to" v-model="range.to" type="date" class="form-control form-control-sm" />
      </div>
    </div>
    <BAlert v-if="error" :model-value="true" variant="danger">{{ error }}</BAlert>
    <LoadingBlock v-if="loading" />
    <p v-else-if="!alerts.length" class="text-center text-body-secondary py-5" data-test="empty">
      {{ t('alerts.empty') }}
    </p>
    <div v-else class="d-grid gap-3">
      <AlertCard v-for="a in alerts" :key="a.alert_id" :alert="a" />
    </div>
  </section>
</template>
