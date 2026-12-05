<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import DeltaBadge from '@/components/common/DeltaBadge.vue'
import FlagBadges from '@/components/common/FlagBadges.vue'
import type { Alert, PackSize } from '@/types/domain'
import { formatUnitPrice } from '@/utils/format'

defineProps<{ alert: Alert; compact?: boolean }>()
const { t, d } = useI18n()

const pack = (p?: PackSize) => (p ? `${p.count > 1 ? `${p.count}×` : ''}${p.size} ${p.unit}` : '?')
</script>

<template>
  <div class="card shadow-sm" :data-test="`alert-${alert.alert_id}`">
    <div class="card-body">
      <div class="d-flex flex-wrap align-items-baseline gap-2 mb-2">
        <span class="fw-semibold">{{ alert.vendor_name }}</span>
        <RouterLink
          :to="{ name: 'invoice-detail', params: { id: alert.invoice_id } }"
          class="small"
        >
          {{ t('alerts.invoice') }} {{ alert.invoice_number }}
        </RouterLink>
        <span class="small text-body-secondary">{{
          d(new Date(`${alert.invoice_date}T00:00:00`))
        }}</span>
        <span
          v-if="!compact"
          class="ms-auto small"
          :class="
            alert.email_sent
              ? 'text-success'
              : alert.email_error
                ? 'text-danger'
                : 'text-body-secondary'
          "
        >
          <i
            :class="['bi', alert.email_sent ? 'bi-envelope-check' : 'bi-envelope-slash', 'me-1']"
            aria-hidden="true"
          />
          {{
            alert.email_sent
              ? t('alerts.emailSent', { email: alert.email_to })
              : alert.email_error
                ? t('alerts.emailFailed')
                : t('alerts.emailOff')
          }}
        </span>
      </div>
      <ul class="list-unstyled mb-0 small">
        <li
          v-for="it in alert.items"
          :key="it.sku_key"
          class="d-flex flex-wrap gap-2 align-items-center py-1"
        >
          <span class="me-auto">
            {{ it.raw_desc }}
            <span v-if="it.flags.includes('PACK_SHRINK')" class="text-warning-emphasis">
              · {{ t('alerts.pack', { old: pack(it.old_pack), new: pack(it.new_pack) }) }}
            </span>
          </span>
          <span v-if="!compact" class="tabular-nums text-body-secondary">
            {{
              it.old_norm_price ? formatUnitPrice(it.old_norm_price, alert.currency, it.unit) : ''
            }}
            →
            {{
              it.new_norm_price ? formatUnitPrice(it.new_norm_price, alert.currency, it.unit) : ''
            }}
          </span>
          <DeltaBadge :value="it.delta_pct" :threshold="0" />
          <FlagBadges v-if="!compact" :flags="it.flags" />
        </li>
      </ul>
      <div v-if="alert.recipes.length" class="mt-2 small">
        <span class="fw-semibold">{{ t('alerts.dishes') }}:</span>
        <span v-for="(r, i) in alert.recipes" :key="r.recipe_id">
          <RouterLink :to="{ name: 'recipe-edit', params: { id: r.recipe_id } }">{{
            r.name
          }}</RouterLink>
          {{ Number(r.old_food_cost_pct).toFixed(1) }}% →
          <strong>{{ Number(r.new_food_cost_pct).toFixed(1) }}%</strong
          ><span v-if="i < alert.recipes.length - 1">, </span>
        </span>
      </div>
    </div>
  </div>
</template>
