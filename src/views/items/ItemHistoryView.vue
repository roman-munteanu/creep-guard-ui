<script setup lang="ts">
import { BAlert, BButton, BSpinner } from 'bootstrap-vue-next'
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { listIngredients, listItems, listSkus } from '@/api/catalog'
import { listVendors } from '@/api/invoices'
import DeltaBadge from '@/components/common/DeltaBadge.vue'
import FlagBadges from '@/components/common/FlagBadges.vue'
import { useAuthStore } from '@/stores/auth'
import type { ItemFilters } from '@/types/api'
import type { Ingredient, InvoiceLine, Vendor } from '@/types/domain'
import { presetRange, type RangePreset } from '@/utils/dates'
import { formatAmount, formatUnitPrice } from '@/utils/format'

// The longitudinal price database: every confirmed line, filterable by date, supplier,
// ingredient and "price increases only".
const { t, d } = useI18n()
const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const q = (k: string) => (typeof route.query[k] === 'string' ? (route.query[k] as string) : '')
const filters = reactive({
  from: q('from'),
  to: q('to'),
  vendor: q('vendor'),
  ingredient: q('ingredient'),
  flagged: q('flagged') === 'true',
})

const items = ref<InvoiceLine[]>([])
const cursor = ref<string | undefined>()
const vendors = ref<Vendor[]>([])
const ingredients = ref<Ingredient[]>([])
const unmappedCount = ref(0)
const loading = ref(false)
const error = ref('')
const threshold = computed(() => Number(auth.tenant?.alert_threshold_pct ?? 3))

function query(): ItemFilters {
  const out: ItemFilters = {}
  if (filters.from) out.from = filters.from
  if (filters.to) out.to = filters.to
  if (filters.vendor) out.vendor = filters.vendor
  if (filters.ingredient) out.ingredient = filters.ingredient
  if (filters.flagged) out.flagged = true
  return out
}

async function load(append = false) {
  loading.value = true
  error.value = ''
  try {
    const page = await listItems({ ...query(), cursor: append ? cursor.value : undefined })
    items.value = append ? [...items.value, ...page.items] : page.items
    cursor.value = page.next_cursor
  } catch (err) {
    error.value = (err as Error).message
  } finally {
    loading.value = false
  }
}

watch(filters, () => {
  const qs: Record<string, string> = {}
  for (const [k, v] of Object.entries(query())) qs[k] = String(v)
  void router.replace({ query: qs })
  void load()
})

onMounted(async () => {
  void load()
  const [v, i, u] = await Promise.allSettled([
    listVendors(),
    listIngredients(),
    listSkus({ unmapped: true }),
  ])
  if (v.status === 'fulfilled') vendors.value = v.value.items
  if (i.status === 'fulfilled') ingredients.value = i.value.items
  if (u.status === 'fulfilled') unmappedCount.value = u.value.items.length
})

function applyPreset(p: RangePreset) {
  Object.assign(filters, presetRange(p))
}

const day = (s?: string) => (s ? d(new Date(`${s}T00:00:00`)) : '')

function exportCsv() {
  const header = [
    'date',
    'supplier',
    'invoice',
    'item',
    'qty',
    'unit',
    'unit_price_net',
    'norm_price',
    'norm_unit',
    'delta_vs_prev_pct',
    'delta_vs_month_pct',
    'flags',
  ]
  const rows = items.value.map((l) => [
    l.invoice_date,
    l.vendor_name,
    l.invoice_number,
    l.raw_desc,
    l.qty,
    l.unit,
    l.unit_price_net,
    l.norm_unit_price,
    l.norm_unit,
    l.delta_vs_prev_pct,
    l.delta_vs_prev_month_pct,
    (l.flags ?? []).join(' '),
  ])
  const csv = [header, ...rows]
    .map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(';'))
    .join('\n')
  const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'creepguard-items.csv'
  a.click()
  URL.revokeObjectURL(url)
}
</script>

<template>
  <section>
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-1">
      <h1 class="h3 mb-0">{{ t('items.title') }}</h1>
      <RouterLink
        v-if="unmappedCount"
        :to="{ name: 'unmapped-items' }"
        class="btn btn-sm btn-outline-warning"
        data-test="unmapped-link"
      >
        <i class="bi bi-link-45deg me-1" aria-hidden="true" />{{
          t('items.unmappedLink', { n: unmappedCount })
        }}
      </RouterLink>
    </div>
    <p class="text-body-secondary small">{{ t('items.subtitle') }}</p>

    <form class="row g-2 align-items-end mb-3" @submit.prevent>
      <div class="col-6 col-md-2">
        <label class="form-label small mb-1" for="i-from">{{ t('range.from') }}</label>
        <input
          id="i-from"
          v-model="filters.from"
          type="date"
          class="form-control form-control-sm"
        />
      </div>
      <div class="col-6 col-md-2">
        <label class="form-label small mb-1" for="i-to">{{ t('range.to') }}</label>
        <input id="i-to" v-model="filters.to" type="date" class="form-control form-control-sm" />
      </div>
      <div class="col-6 col-md-2">
        <label class="form-label small mb-1" for="i-vendor">{{ t('items.vendor') }}</label>
        <select id="i-vendor" v-model="filters.vendor" class="form-select form-select-sm">
          <option value="">{{ t('items.allVendors') }}</option>
          <option v-for="v in vendors" :key="v.slug" :value="v.slug">{{ v.name }}</option>
        </select>
      </div>
      <div class="col-6 col-md-2">
        <label class="form-label small mb-1" for="i-ingredient">{{ t('items.ingredient') }}</label>
        <select
          id="i-ingredient"
          v-model="filters.ingredient"
          class="form-select form-select-sm"
          data-test="i-ingredient"
        >
          <option value="">{{ t('items.allIngredients') }}</option>
          <option v-for="i in ingredients" :key="i.ingredient_id" :value="i.ingredient_id">
            {{ i.name }}
          </option>
        </select>
      </div>
      <div class="col-12 col-md-4 d-flex flex-wrap align-items-center gap-2">
        <div class="form-check form-switch mb-0">
          <input
            id="i-flagged"
            v-model="filters.flagged"
            type="checkbox"
            class="form-check-input"
            role="switch"
            data-test="i-flagged"
          />
          <label for="i-flagged" class="form-check-label small">{{ t('items.flaggedOnly') }}</label>
        </div>
        <div class="btn-group btn-group-sm">
          <BButton
            v-for="p in ['thisMonth', 'lastMonth', 'last90', 'all'] as const"
            :key="p"
            variant="outline-secondary"
            @click="applyPreset(p)"
          >
            {{ t(`range.${p}`) }}
          </BButton>
        </div>
      </div>
    </form>

    <BAlert v-if="error" :model-value="true" variant="danger">{{ error }}</BAlert>

    <div class="card shadow-sm">
      <div class="table-responsive">
        <table class="table table-sm table-hover align-middle mb-0" data-test="items-table">
          <thead class="table-light small">
            <tr>
              <th>{{ t('items.date') }}</th>
              <th>{{ t('items.item') }}</th>
              <th class="text-end">{{ t('items.qty') }}</th>
              <th class="text-end">{{ t('items.price') }}</th>
              <th class="text-end">{{ t('items.norm') }}</th>
              <th class="text-end">{{ t('items.vsPrev') }}</th>
              <th class="text-end">{{ t('items.vsMonth') }}</th>
              <th>{{ t('items.flags') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="l in items"
              :key="`${l.invoice_id}-${l.line_no}`"
              :data-test="`item-${l.sku_key}-${l.invoice_date}`"
            >
              <td class="text-nowrap small">
                <RouterLink :to="{ name: 'invoice-detail', params: { id: l.invoice_id } }">{{
                  day(l.invoice_date)
                }}</RouterLink>
              </td>
              <td>
                {{ l.raw_desc }}
                <div class="small text-body-secondary">
                  {{ l.vendor_name }} · {{ l.invoice_number }}
                </div>
              </td>
              <td class="text-end tabular-nums text-nowrap">
                {{ l.qty ? formatAmount(l.qty) : '' }} {{ l.unit }}
              </td>
              <td class="text-end tabular-nums">
                {{ l.unit_price_net ? formatAmount(l.unit_price_net) : '—' }}
              </td>
              <td
                class="text-end tabular-nums text-nowrap"
                :title="
                  l.prev_norm_unit_price
                    ? t('items.prevPrice', {
                        price: formatAmount(l.prev_norm_unit_price),
                        date: day(l.prev_date),
                      })
                    : undefined
                "
              >
                {{
                  l.norm_unit_price && l.norm_unit
                    ? formatUnitPrice(l.norm_unit_price, l.currency ?? '', l.norm_unit)
                    : '—'
                }}
              </td>
              <td class="text-end">
                <DeltaBadge :value="l.delta_vs_prev_pct" :threshold="threshold" />
              </td>
              <td class="text-end">
                <DeltaBadge :value="l.delta_vs_prev_month_pct" :threshold="threshold" />
              </td>
              <td><FlagBadges :flags="l.flags" :backdated="l.is_backdated" /></td>
            </tr>
            <tr v-if="!items.length && !loading">
              <td colspan="8" class="text-center text-body-secondary py-5" data-test="empty">
                {{ t('items.empty') }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div class="d-flex justify-content-between align-items-center mt-3">
      <BButton v-if="items.length" variant="link" size="sm" data-test="export" @click="exportCsv">
        <i class="bi bi-download me-1" aria-hidden="true" />{{ t('items.export') }}
      </BButton>
      <span />
      <BSpinner v-if="loading" small />
      <BButton v-else-if="cursor" variant="outline-secondary" size="sm" @click="load(true)">{{
        t('items.loadMore')
      }}</BButton>
    </div>
  </section>
</template>
