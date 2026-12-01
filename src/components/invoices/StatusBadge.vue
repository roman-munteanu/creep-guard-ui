<script setup lang="ts">
import { BBadge, BSpinner } from 'bootstrap-vue-next'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { InvoiceStatus } from '@/types/domain'

const props = defineProps<{ status: InvoiceStatus }>()
const { t } = useI18n()

const VARIANTS = {
  UPLOADED: 'secondary',
  PROCESSING: 'info',
  EXTRACTED: 'success',
  NEEDS_REVIEW: 'warning',
  CONFIRMED: 'primary',
  FAILED: 'danger',
} as const satisfies Record<InvoiceStatus, string>

const variant = computed(() => VARIANTS[props.status])
const busy = computed(() => props.status === 'UPLOADED' || props.status === 'PROCESSING')
</script>

<template>
  <BBadge :variant="variant" :text-variant="status === 'NEEDS_REVIEW' ? 'dark' : undefined" pill>
    <BSpinner v-if="busy" small class="me-1 status-spinner" />{{ t(`invoices.status.${status}`) }}
  </BBadge>
</template>

<style scoped>
.status-spinner {
  width: 0.6rem;
  height: 0.6rem;
  border-width: 0.12em;
}
</style>
