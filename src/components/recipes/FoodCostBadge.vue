<script setup lang="ts">
import { BBadge } from 'bootstrap-vue-next'
import { computed } from 'vue'
import { useAuthStore } from '@/stores/auth'
import type { DecimalString } from '@/types/domain'

// Food-cost % with the tenant's colour bands (Settings): green < target ≤ amber ≤ max < red.
const props = defineProps<{ pct?: DecimalString | null }>()
const auth = useAuthStore()

const band = computed(() => {
  if (props.pct === null || props.pct === undefined) return 'secondary'
  const n = Number(props.pct)
  const target = Number(auth.tenant?.food_cost_target_pct ?? 30)
  const max = Number(auth.tenant?.food_cost_max_pct ?? 35)
  return n < target ? 'success' : n <= max ? 'warning' : 'danger'
})
</script>

<template>
  <BBadge
    :variant="band"
    :text-variant="band === 'warning' ? 'dark' : undefined"
    class="tabular-nums"
    data-test="food-cost"
  >
    {{ pct === null || pct === undefined ? '—' : `${Number(pct).toFixed(1)}%` }}
  </BBadge>
</template>
