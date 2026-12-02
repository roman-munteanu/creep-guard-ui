<script setup lang="ts">
import { computed } from 'vue'
import type { DecimalString } from '@/types/domain'
import { formatDeltaPct } from '@/utils/format'

// Signed percentage change; red above +threshold, green below −threshold, grey otherwise.
const props = defineProps<{ value?: DecimalString | null; threshold?: number }>()

const cls = computed(() => {
  if (props.value === undefined || props.value === null) return ''
  const n = Number(props.value)
  const t = props.threshold ?? 3
  if (n > t) return 'text-danger fw-semibold'
  if (n < -t) return 'text-success fw-semibold'
  return 'text-body-secondary'
})
</script>

<template>
  <span v-if="value !== undefined && value !== null" :class="['tabular-nums text-nowrap', cls]">
    {{ formatDeltaPct(value) }}
  </span>
  <span v-else class="text-body-secondary">—</span>
</template>
