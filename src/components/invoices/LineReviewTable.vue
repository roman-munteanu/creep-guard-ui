<script setup lang="ts">
import { BButton, BSpinner } from 'bootstrap-vue-next'
import { computed, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import DeltaBadge from '@/components/common/DeltaBadge.vue'
import FlagBadges from '@/components/common/FlagBadges.vue'
import type { InvoiceLinePatch } from '@/types/api'
import type { InvoiceLine, ValidationIssue } from '@/types/domain'
import { formatAmount, formatUnitPrice } from '@/utils/format'

// Editable invoice lines. Cells with validation issues are highlighted with the message as tooltip.
const props = defineProps<{
  lines: InvoiceLine[]
  issues: ValidationIssue[]
  editable: boolean
  busy?: boolean
  /** Confirmed invoice: show normalized prices, deltas and flags. */
  confirmed?: boolean
  threshold?: number
}>()
const emit = defineEmits<{
  save: [lineNo: number, patch: InvoiceLinePatch]
  delete: [lineNo: number]
}>()
const { t } = useI18n()

const editing = ref<number | null>(null)
const confirmDelete = ref<number | null>(null)
const draft = reactive({
  vendor_sku: '',
  raw_desc: '',
  qty: '',
  unit: '',
  unit_price_net: '',
  line_total_net: '',
  vat_rate: '',
})

const issuesByCell = computed(() => {
  const out: Record<string, string[]> = {}
  for (const is of props.issues) {
    if (!is.line_no) continue
    const field = is.code === 'price_missing' ? 'unit_price_net' : (is.field ?? '')
    ;(out[`${is.line_no}:${field}`] ??= []).push(is.message)
    ;(out[`${is.line_no}:*`] ??= []).push(is.message)
  }
  return out
})

function cellIssue(line: InvoiceLine, field: string): string | undefined {
  return issuesByCell.value[`${line.line_no}:${field}`]?.join(' ')
}

function num(v: string | null): string {
  return v === null || v === '' ? '—' : formatAmount(v)
}

function startEdit(line: InvoiceLine) {
  confirmDelete.value = null
  editing.value = line.line_no
  Object.assign(draft, {
    vendor_sku: line.vendor_sku ?? '',
    raw_desc: line.raw_desc,
    qty: line.qty ?? '',
    unit: line.unit || line.unit_raw || '',
    unit_price_net: line.unit_price_net ?? '',
    line_total_net: line.line_total_net ?? '',
    vat_rate: line.vat_rate ?? '',
  })
}

function unsure(line: InvoiceLine): boolean {
  return props.issues.some((i) => i.line_no === line.line_no && i.code === 'low_confidence')
}

function save(line: InvoiceLine) {
  emit('save', line.line_no, { ...draft })
}

defineExpose({ stopEditing: () => (editing.value = null) })
</script>

<template>
  <div class="table-responsive">
    <table class="table table-sm align-middle mb-0 lines-table" data-test="lines-table">
      <thead class="table-light small">
        <tr>
          <th>{{ t('invoices.lines.no') }}</th>
          <th>{{ t('invoices.lines.sku') }}</th>
          <th class="w-100">{{ t('invoices.lines.description') }}</th>
          <th class="text-end">{{ t('invoices.lines.qty') }}</th>
          <th>{{ t('invoices.lines.unit') }}</th>
          <th class="text-end">{{ t('invoices.lines.price') }}</th>
          <th class="text-end">{{ t('invoices.lines.total') }}</th>
          <th class="text-end">{{ t('invoices.lines.vat') }}</th>
          <template v-if="confirmed">
            <th class="text-end">{{ t('invoices.lines.perUnit') }}</th>
            <th class="text-end">{{ t('invoices.lines.vsPrev') }}</th>
            <th class="text-end">{{ t('invoices.lines.vsMonth') }}</th>
            <th>{{ t('invoices.lines.flags') }}</th>
          </template>
          <th v-if="editable" />
        </tr>
      </thead>
      <tbody>
        <tr v-if="!lines.length">
          <td
            :colspan="(editable ? 9 : 8) + (confirmed ? 4 : 0)"
            class="text-center text-body-secondary py-4"
          >
            {{ t('invoices.lines.empty') }}
          </td>
        </tr>
        <template v-for="line in lines" :key="line.line_no">
          <tr v-if="editing === line.line_no" :data-test="`line-edit-${line.line_no}`">
            <td class="text-body-secondary">{{ line.line_no }}</td>
            <td>
              <input v-model="draft.vendor_sku" class="form-control form-control-sm sku-input" />
            </td>
            <td>
              <input
                v-model="draft.raw_desc"
                class="form-control form-control-sm"
                data-test="edit-desc"
              />
            </td>
            <td>
              <input
                v-model="draft.qty"
                class="form-control form-control-sm num-input"
                inputmode="decimal"
                data-test="edit-qty"
              />
            </td>
            <td>
              <input
                v-model="draft.unit"
                class="form-control form-control-sm unit-input"
                :placeholder="t('invoices.lines.unitPlaceholder')"
                data-test="edit-unit"
              />
            </td>
            <td>
              <input
                v-model="draft.unit_price_net"
                class="form-control form-control-sm num-input"
                inputmode="decimal"
                data-test="edit-price"
              />
            </td>
            <td>
              <input
                v-model="draft.line_total_net"
                class="form-control form-control-sm num-input"
                inputmode="decimal"
                data-test="edit-total"
              />
            </td>
            <td>
              <input
                v-model="draft.vat_rate"
                class="form-control form-control-sm vat-input"
                inputmode="decimal"
              />
            </td>
            <td class="text-nowrap">
              <BButton
                size="sm"
                variant="primary"
                class="me-1"
                :disabled="busy"
                data-test="line-save"
                @click="save(line)"
              >
                <BSpinner v-if="busy" small class="me-1" />{{ t('invoices.lines.save') }}
              </BButton>
              <BButton size="sm" variant="link" @click="editing = null">{{
                t('invoices.lines.cancel')
              }}</BButton>
            </td>
          </tr>
          <tr
            v-else
            :class="{ 'table-warning': cellIssue(line, '*') }"
            :data-test="`line-${line.line_no}`"
          >
            <td class="text-body-secondary">{{ line.line_no }}</td>
            <td class="small text-body-secondary text-nowrap">{{ line.vendor_sku }}</td>
            <td :title="cellIssue(line, 'raw_desc') ?? cellIssue(line, '')">
              <i
                v-if="unsure(line)"
                class="bi bi-question-circle-fill text-warning me-1"
                :title="t('invoices.lines.unsure')"
                :data-test="`line-unsure-${line.line_no}`"
              />{{ line.raw_desc || '—' }}
            </td>
            <td
              class="text-end tabular-nums"
              :class="{ 'text-danger fw-semibold': cellIssue(line, 'qty') }"
              :title="cellIssue(line, 'qty')"
            >
              {{ num(line.qty) }}
            </td>
            <td
              :class="{ 'text-danger fw-semibold': cellIssue(line, 'unit') }"
              :title="cellIssue(line, 'unit')"
            >
              {{ line.unit || line.unit_raw || '—' }}
            </td>
            <td
              class="text-end tabular-nums"
              :class="{ 'text-danger fw-semibold': cellIssue(line, 'unit_price_net') }"
              :title="cellIssue(line, 'unit_price_net')"
            >
              {{ num(line.unit_price_net) }}
            </td>
            <td
              class="text-end tabular-nums"
              :class="{ 'text-danger fw-semibold': cellIssue(line, 'line_total_net') }"
              :title="cellIssue(line, 'line_total_net')"
            >
              {{ num(line.line_total_net) }}
            </td>
            <td class="text-end tabular-nums small">{{ line.vat_rate ?? '' }}</td>
            <template v-if="confirmed">
              <td class="text-end tabular-nums" :data-test="`norm-${line.line_no}`">
                {{
                  line.norm_unit_price && line.norm_unit
                    ? formatUnitPrice(line.norm_unit_price, line.currency ?? '', line.norm_unit)
                    : '—'
                }}
              </td>
              <td class="text-end" :data-test="`delta-${line.line_no}`">
                <DeltaBadge :value="line.delta_vs_prev_pct" :threshold="threshold" />
              </td>
              <td class="text-end">
                <DeltaBadge :value="line.delta_vs_prev_month_pct" :threshold="threshold" />
              </td>
              <td><FlagBadges :flags="line.flags" :backdated="line.is_backdated" /></td>
            </template>
            <td v-if="editable" class="text-nowrap text-end">
              <template v-if="confirmDelete === line.line_no">
                <span class="small me-1">{{
                  t('invoices.lines.deleteConfirm', { no: line.line_no })
                }}</span>
                <BButton
                  size="sm"
                  variant="danger"
                  class="me-1"
                  data-test="line-delete-yes"
                  @click="emit('delete', line.line_no)"
                  >{{ t('invoices.detail.yes') }}</BButton
                >
                <BButton size="sm" variant="link" @click="confirmDelete = null">{{
                  t('invoices.detail.no')
                }}</BButton>
              </template>
              <template v-else>
                <BButton
                  v-if="unsure(line)"
                  size="sm"
                  variant="outline-success"
                  class="py-0 me-1"
                  :disabled="busy"
                  :title="t('invoices.lines.checkedHelp')"
                  :data-test="`line-checked-${line.line_no}`"
                  @click="emit('save', line.line_no, {})"
                >
                  <i class="bi bi-check2 me-1" aria-hidden="true" />{{
                    t('invoices.lines.checked')
                  }}
                </BButton>
                <BButton
                  size="sm"
                  variant="link"
                  class="p-1"
                  :aria-label="t('invoices.lines.edit')"
                  :data-test="`line-edit-btn-${line.line_no}`"
                  @click="startEdit(line)"
                >
                  <i class="bi bi-pencil" aria-hidden="true" />
                </BButton>
                <BButton
                  size="sm"
                  variant="link"
                  class="p-1 link-danger"
                  :aria-label="t('invoices.lines.delete')"
                  :data-test="`line-delete-btn-${line.line_no}`"
                  @click="confirmDelete = line.line_no"
                >
                  <i class="bi bi-trash" aria-hidden="true" />
                </BButton>
              </template>
            </td>
          </tr>
        </template>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.sku-input {
  width: 6rem;
}
.num-input {
  width: 6.5rem;
  text-align: right;
}
.unit-input {
  width: 4.5rem;
}
.vat-input {
  width: 4rem;
  text-align: right;
}
.lines-table td {
  white-space: nowrap;
}
.lines-table td:nth-child(3) {
  white-space: normal;
  min-width: 14rem;
}
</style>
