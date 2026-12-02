<script setup lang="ts">
import { BBadge } from 'bootstrap-vue-next'
import { useI18n } from 'vue-i18n'
import type { Flag } from '@/types/domain'

defineProps<{ flags?: Flag[]; backdated?: boolean }>()
const { t } = useI18n()

const VARIANT = { PRICE_UP: 'danger', PRICE_DOWN: 'success', PACK_SHRINK: 'warning' } as const
const ICON = {
  PRICE_UP: 'bi-arrow-up',
  PRICE_DOWN: 'bi-arrow-down',
  PACK_SHRINK: 'bi-box-seam',
} as const
</script>

<template>
  <span class="d-inline-flex flex-wrap gap-1">
    <BBadge
      v-for="f in flags ?? []"
      :key="f"
      :variant="VARIANT[f]"
      :text-variant="f === 'PACK_SHRINK' ? 'dark' : undefined"
      :data-test="`flag-${f}`"
    >
      <i :class="['bi', ICON[f], 'me-1']" aria-hidden="true" />{{ t(`flags.${f}`) }}
    </BBadge>
    <BBadge v-if="backdated" variant="light" class="text-body-secondary border">
      {{ t('flags.backdated') }}
    </BBadge>
  </span>
</template>
