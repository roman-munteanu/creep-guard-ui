<script setup lang="ts">
import { BButton, BSpinner } from 'bootstrap-vue-next'
import { computed, reactive } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ColumnMapping, TablePreview } from '@/types/domain'

// Lets the user say which CSV/XLSX columns hold description, quantity, prices…
// The backend saves the mapping for this file layout and re-reads the invoice.
const props = defineProps<{ preview: TablePreview; busy?: boolean; error?: string }>()
const emit = defineEmits<{ apply: [mapping: ColumnMapping]; cancel: [] }>()
const { t } = useI18n()

type Field = Exclude<keyof ColumnMapping, 'header_row'>
const FIELDS: { key: Field; required?: boolean }[] = [
  { key: 'description', required: true },
  { key: 'qty', required: true },
  { key: 'unit' },
  { key: 'unit_price' },
  { key: 'line_total' },
  { key: 'vat_rate' },
  { key: 'sku' },
]

const initial = props.preview.mapping
const mapping = reactive<ColumnMapping>({
  header_row: initial?.header_row ?? 0,
  description: initial?.description ?? -1,
  qty: initial?.qty ?? -1,
  unit: initial?.unit ?? -1,
  unit_price: initial?.unit_price ?? -1,
  line_total: initial?.line_total ?? -1,
  vat_rate: initial?.vat_rate ?? -1,
  sku: initial?.sku ?? -1,
})

const width = computed(() => Math.max(0, ...props.preview.rows.map((r) => r.length)))
const columns = computed(() => Array.from({ length: width.value }, (_, i) => i))

function columnLabel(i: number): string {
  const header = mapping.header_row >= 0 ? props.preview.rows[mapping.header_row]?.[i] : undefined
  const name = t('invoices.mapping.column', { n: i + 1 })
  return header ? `${name}: ${header}` : name
}

const valid = computed(
  () =>
    mapping.description >= 0 &&
    mapping.qty >= 0 &&
    (mapping.unit_price >= 0 || mapping.line_total >= 0),
)

/** Which field a column is mapped to (for highlighting the preview). */
const fieldOfColumn = computed(() => {
  const out: Record<number, Field> = {}
  for (const f of FIELDS) if (mapping[f.key] >= 0) out[mapping[f.key]] = f.key
  return out
})

function choose(field: Field, value: string) {
  const col = Number(value)
  // A column can hold only one field.
  for (const f of FIELDS) if (f.key !== field && mapping[f.key] === col) mapping[f.key] = -1
  mapping[field] = col
}
</script>

<template>
  <div class="card border-warning shadow-sm mb-4" data-test="mapping-panel">
    <div class="card-header bg-warning-subtle fw-semibold">{{ t('invoices.mapping.title') }}</div>
    <div class="card-body">
      <p class="small text-body-secondary">{{ t('invoices.mapping.help') }}</p>

      <div class="row g-3 mb-3">
        <div class="col-sm-6 col-lg-3">
          <label class="form-label small" for="map-header">{{
            t('invoices.mapping.headerRow')
          }}</label>
          <select
            id="map-header"
            v-model.number="mapping.header_row"
            class="form-select form-select-sm"
          >
            <option :value="-1">{{ t('invoices.mapping.noHeader') }}</option>
            <option v-for="(_, i) in preview.rows" :key="i" :value="i">
              {{ t('invoices.mapping.row', { n: i + 1 }) }}
            </option>
          </select>
        </div>
        <div v-for="f in FIELDS" :key="f.key" class="col-sm-6 col-lg-3">
          <label class="form-label small" :for="`map-${f.key}`">
            {{ t(`invoices.mapping.fields.${f.key}`) }}<span v-if="f.required"> *</span>
          </label>
          <select
            :id="`map-${f.key}`"
            :value="mapping[f.key]"
            class="form-select form-select-sm"
            :data-test="`map-${f.key}`"
            @change="choose(f.key, ($event.target as HTMLSelectElement).value)"
          >
            <option :value="-1">{{ t('invoices.mapping.none') }}</option>
            <option v-for="c in columns" :key="c" :value="c">{{ columnLabel(c) }}</option>
          </select>
        </div>
      </div>

      <p class="small fw-semibold mb-1">{{ t('invoices.mapping.preview') }}</p>
      <div class="table-responsive border rounded mb-3 preview">
        <table class="table table-sm table-bordered small mb-0">
          <thead>
            <tr>
              <th class="text-body-secondary">#</th>
              <th v-for="c in columns" :key="c" :class="{ 'table-success': fieldOfColumn[c] }">
                {{ fieldOfColumn[c] ? t(`invoices.mapping.fields.${fieldOfColumn[c]}`) : '' }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(row, r) in preview.rows"
              :key="r"
              :class="{ 'fw-semibold table-light': r === mapping.header_row }"
            >
              <td class="text-body-secondary">{{ r + 1 }}</td>
              <td v-for="c in columns" :key="c" class="text-nowrap">{{ row[c] ?? '' }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <p v-if="!valid" class="small text-danger mb-2">{{ t('invoices.mapping.required') }}</p>
      <p v-if="error" class="small text-danger mb-2" data-test="mapping-error">{{ error }}</p>
      <div class="d-flex gap-2 justify-content-end">
        <BButton variant="link" size="sm" @click="emit('cancel')">{{
          t('invoices.mapping.cancel')
        }}</BButton>
        <BButton
          variant="primary"
          size="sm"
          :disabled="!valid || busy"
          data-test="mapping-apply"
          @click="emit('apply', { ...mapping })"
        >
          <BSpinner v-if="busy" small class="me-1" />{{ t('invoices.mapping.apply') }}
        </BButton>
      </div>
    </div>
  </div>
</template>

<style scoped>
.preview {
  max-height: 22rem;
}
</style>
