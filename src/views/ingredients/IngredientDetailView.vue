<script setup lang="ts">
import { BAlert, BButton, BSpinner } from 'bootstrap-vue-next'
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { ingredientHistory, updateSku } from '@/api/catalog'
import PriceTrendChart from '@/components/charts/PriceTrendChart.vue'
import DeltaBadge from '@/components/common/DeltaBadge.vue'
import FlagBadges from '@/components/common/FlagBadges.vue'
import type { IngredientHistory } from '@/types/api'
import type { VendorSku } from '@/types/domain'
import { presetRange, type RangePreset } from '@/utils/dates'
import { formatAmount, formatUnitPrice } from '@/utils/format'

const { t, d } = useI18n()
const route = useRoute()
const id = computed(() => String(route.params.id))

const data = ref<IngredientHistory | null>(null)
const error = ref('')
const range = reactive({ from: '', to: '' })

async function load() {
  error.value = ''
  try {
    data.value = await ingredientHistory(id.value, range)
  } catch (err) {
    error.value = (err as Error).message
  }
}
onMounted(load)
watch([id, () => range.from, () => range.to], load)

const purchases = computed(() =>
  (data.value?.series ?? [])
    .flatMap((s) => s.points.map((p) => ({ ...p, vendor_name: s.vendor_name })))
    .sort((a, b) => b.date.localeCompare(a.date)),
)

async function unlink(sku: VendorSku) {
  try {
    await updateSku(sku, { ingredient_id: '' })
    await load()
  } catch (err) {
    error.value = (err as Error).message
  }
}

const day = (s?: string) => (s ? d(new Date(`${s}T00:00:00`)) : '')
</script>

<template>
  <section>
    <RouterLink :to="{ name: 'ingredients' }" class="small text-decoration-none">
      <i class="bi bi-arrow-left me-1" aria-hidden="true" />{{ t('ingredients.back') }}
    </RouterLink>
    <BAlert v-if="error" :model-value="true" variant="danger" class="mt-3">{{ error }}</BAlert>
    <div v-else-if="!data" class="text-center py-5"><BSpinner /></div>

    <template v-else>
      <div class="d-flex flex-wrap align-items-baseline gap-3 mt-2 mb-3">
        <h1 class="h3 mb-0" data-test="title">{{ data.ingredient.name }}</h1>
        <span v-if="data.ingredient.latest_unit_cost" class="fs-5 tabular-nums" data-test="cost">
          {{
            formatUnitPrice(data.ingredient.latest_unit_cost, 'MDL', data.ingredient.canonical_unit)
          }}
        </span>
        <DeltaBadge :value="data.ingredient.latest_delta_pct" />
      </div>

      <div class="card shadow-sm mb-4">
        <div
          class="card-header bg-body d-flex flex-wrap justify-content-between align-items-center gap-2"
        >
          <span class="fw-semibold">{{
            t('ingredients.trend', { unit: data.ingredient.canonical_unit })
          }}</span>
          <div class="btn-group btn-group-sm">
            <BButton
              v-for="p in ['lastMonth', 'last90', 'all'] as const"
              :key="p"
              variant="outline-secondary"
              @click="Object.assign(range, presetRange(p as RangePreset))"
            >
              {{ t(`range.${p}`) }}
            </BButton>
          </div>
        </div>
        <div class="card-body">
          <PriceTrendChart
            v-if="purchases.length"
            :series="data.series"
            :unit-label="data.ingredient.canonical_unit"
            currency="MDL"
          />
          <p v-else class="text-center text-body-secondary py-4 mb-0">
            {{ t('ingredients.noHistory') }}
          </p>
        </div>
      </div>

      <div class="row g-4">
        <div class="col-lg-5">
          <div class="card shadow-sm h-100">
            <div class="card-header bg-body fw-semibold">{{ t('ingredients.mapped') }}</div>
            <ul class="list-group list-group-flush">
              <li
                v-for="s in data.skus"
                :key="`${s.vendor_slug}/${s.sku_key}`"
                class="list-group-item d-flex align-items-center gap-2"
                :data-test="`mapped-${s.sku_key}`"
              >
                <div class="me-auto">
                  <div>{{ s.raw_desc }}</div>
                  <div class="small text-body-secondary">{{ s.vendor_name }}</div>
                </div>
                <BButton
                  size="sm"
                  variant="link"
                  class="link-secondary"
                  data-test="unlink"
                  @click="unlink(s)"
                  >{{ t('ingredients.unlink') }}</BButton
                >
              </li>
              <li v-if="!data.skus.length" class="list-group-item text-body-secondary small">
                {{ t('ingredients.noItems') }}
              </li>
            </ul>
          </div>
        </div>
        <div class="col-lg-7">
          <div class="card shadow-sm h-100">
            <div class="card-header bg-body fw-semibold">{{ t('ingredients.history') }}</div>
            <div class="table-responsive">
              <table class="table table-sm mb-0 align-middle">
                <tbody>
                  <tr v-for="p in purchases" :key="`${p.invoice_id}-${p.raw_desc}`">
                    <td class="small text-nowrap">
                      <RouterLink :to="{ name: 'invoice-detail', params: { id: p.invoice_id } }">{{
                        day(p.date)
                      }}</RouterLink>
                    </td>
                    <td class="small">
                      {{ p.vendor_name }}
                      <div class="text-body-secondary">{{ p.raw_desc }}</div>
                    </td>
                    <td class="text-end tabular-nums">{{ formatAmount(p.norm_unit_price) }}</td>
                    <td class="text-end"><DeltaBadge :value="p.delta_vs_prev_pct" /></td>
                    <td><FlagBadges :flags="p.flags" /></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </template>
  </section>
</template>
