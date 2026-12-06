<script setup lang="ts">
import { BAlert, BButton, BSpinner } from 'bootstrap-vue-next'
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { ApiError } from '@/api/client'
import { detailString } from '@/api/errors'
import * as invoicesApi from '@/api/invoices'
import ColumnMappingPanel from '@/components/invoices/ColumnMappingPanel.vue'
import InvoiceFilePreview from '@/components/invoices/InvoiceFilePreview.vue'
import LineReviewTable from '@/components/invoices/LineReviewTable.vue'
import StatusBadge from '@/components/invoices/StatusBadge.vue'
import { IN_PROGRESS, useInvoicePolling } from '@/composables/useInvoicePolling'
import {
  CURRENCIES,
  type ColumnMapping,
  type InvoiceDetail,
  type InvoiceLinePatch,
} from '@/types/api'
import { useAuthStore } from '@/stores/auth'
import { formatMoney } from '@/utils/format'

const { t, d } = useI18n()
const route = useRoute()
const router = useRouter()
const { polling, waitUntilProcessed } = useInvoicePolling()

const id = computed(() => String(route.params.id))
const detail = ref<InvoiceDetail | null>(null)
const loadError = ref('')
const busy = ref(false)
const message = ref<{ variant: 'success' | 'danger'; text: string } | null>(null)
const fieldErrors = ref<Record<string, string>>({})
const confirm = ref<'delete' | 'reprocess' | null>(null)
const showMapping = ref(false)
const mappingError = ref('')
const lineTable = ref<InstanceType<typeof LineReviewTable> | null>(null)

const header = reactive({
  vendor_name: '',
  invoice_number: '',
  invoice_date: '',
  currency: 'MDL',
  total_net: '',
  total_vat: '',
  total_gross: '',
})

const invoice = computed(() => detail.value?.invoice)
const auth = useAuthStore()
const threshold = computed(() => Number(auth.tenant?.alert_threshold_pct ?? 3))
const editable = computed(
  () => invoice.value?.status === 'EXTRACTED' || invoice.value?.status === 'NEEDS_REVIEW',
)
const inProgress = computed(() => !!invoice.value && IN_PROGRESS.includes(invoice.value.status))
const headerIssues = computed(() => invoice.value?.issues.filter((i) => !i.line_no) ?? [])
const lineIssueCount = computed(() => invoice.value?.issues.filter((i) => i.line_no).length ?? 0)
const isTable = computed(
  () => invoice.value?.source_type === 'csv' || invoice.value?.source_type === 'xlsx',
)
// AI-read invoices are checked against the original, shown next to the table (Step 8).
const aiParsed = computed(() => invoice.value?.extracted_by === 'ai')
const showPreview = computed(
  () => editable.value && (aiParsed.value || invoice.value?.source_type === 'image'),
)
// Scans that failed before photo support (Step 3) can be read now.
const canRetry = computed(() => invoice.value?.failure_reason !== 'scanned_pdf' || auth.photoUpload)
const needsMapping = computed(
  () => invoice.value?.issues.some((i) => i.code === 'columns_unmapped') ?? false,
)
const linesSum = computed(() =>
  (detail.value?.lines ?? []).reduce(
    (sum, l) => sum + (l.line_total_net ? Number(l.line_total_net) : 0),
    0,
  ),
)

function fillHeader() {
  const inv = invoice.value
  if (!inv) return
  Object.assign(header, {
    vendor_name: inv.vendor_name,
    invoice_number: inv.invoice_number,
    invoice_date: inv.invoice_date,
    currency: inv.currency || 'MDL',
    total_net: inv.total_net ?? '',
    total_vat: inv.total_vat ?? '',
    total_gross: inv.total_gross ?? '',
  })
}

function setDetail(next: InvoiceDetail) {
  detail.value = next
  fillHeader()
  showMapping.value = needsMapping.value
}

async function watchProcessing() {
  if (!inProgress.value) return
  try {
    setDetail(await waitUntilProcessed(id.value))
  } catch (err) {
    loadError.value = (err as Error).message
  }
}

async function load() {
  loadError.value = ''
  try {
    setDetail(await invoicesApi.getInvoice(id.value))
    void watchProcessing()
  } catch (err) {
    loadError.value =
      err instanceof ApiError && err.status === 404 ? t('pages.notFound') : (err as Error).message
  }
}

onMounted(load)
watch(id, load)

async function run<T>(action: () => Promise<T>, after?: (r: T) => void) {
  busy.value = true
  message.value = null
  fieldErrors.value = {}
  try {
    const r = await action()
    after?.(r)
    return true
  } catch (err) {
    const field = detailString(err, 'field')
    if (field) fieldErrors.value = { [field]: (err as Error).message }
    message.value = { variant: 'danger', text: (err as Error).message }
    return false
  } finally {
    busy.value = false
  }
}

function saveHeader() {
  void run(
    () => invoicesApi.updateInvoice(id.value, { ...header }),
    (r) => {
      setDetail(r)
      message.value = { variant: 'success', text: t('invoices.detail.saved') }
    },
  )
}

function saveLine(lineNo: number, patch: InvoiceLinePatch) {
  void run(
    () => invoicesApi.updateLine(id.value, lineNo, patch),
    (r) => {
      setDetail(r)
      lineTable.value?.stopEditing()
    },
  )
}

function removeLine(lineNo: number) {
  void run(() => invoicesApi.deleteLine(id.value, lineNo), setDetail)
}

async function applyMapping(mapping: ColumnMapping) {
  mappingError.value = ''
  const ok = await run(
    () => invoicesApi.setMapping(id.value, mapping),
    (r) => detail.value && (detail.value = { ...detail.value, invoice: r.invoice }),
  )
  if (!ok) {
    mappingError.value = message.value?.text ?? ''
    return
  }
  showMapping.value = false
  void watchProcessing()
}

function confirmInvoice() {
  void run(() => invoicesApi.confirmInvoice(id.value), setDetail)
}

async function reprocess() {
  confirm.value = null
  const ok = await run(
    () => invoicesApi.reprocessInvoice(id.value),
    (r) => detail.value && (detail.value = { ...detail.value, invoice: r.invoice }),
  )
  if (ok) void watchProcessing()
}

async function remove() {
  confirm.value = null
  const ok = await run(() => invoicesApi.deleteInvoice(id.value))
  if (ok) await router.replace({ name: 'invoices' })
}

const failureText = computed(() => {
  const reason = invoice.value?.failure_reason ?? 'unknown'
  const key = `invoices.failure.${reason}`
  const text = t(key)
  return text === key ? t('invoices.failure.unknown') : text
})
</script>

<template>
  <section>
    <RouterLink :to="{ name: 'invoices' }" class="small text-decoration-none">
      <i class="bi bi-arrow-left me-1" aria-hidden="true" />{{ t('invoices.detail.back') }}
    </RouterLink>

    <BAlert v-if="loadError" :model-value="true" variant="danger" class="mt-3">{{
      loadError
    }}</BAlert>
    <div v-else-if="!invoice" class="text-center py-5"><BSpinner /></div>

    <template v-else>
      <div class="d-flex flex-wrap align-items-center gap-2 mt-2 mb-3">
        <h1 class="h3 mb-0 me-2" data-test="title">
          {{ invoice.vendor_name || invoice.filename }}
          <span v-if="invoice.invoice_number" class="text-body-secondary fw-normal"
            >· {{ invoice.invoice_number }}</span
          >
        </h1>
        <StatusBadge :status="invoice.status" data-test="status" />
        <span
          v-if="aiParsed && invoice.status !== 'CONFIRMED'"
          class="badge text-bg-info"
          :title="t('invoices.detail.aiHelp')"
          data-test="ai-badge"
        >
          <i class="bi bi-stars me-1" aria-hidden="true" />{{ t('invoices.detail.aiBadge') }}
        </span>
        <span class="ms-auto d-flex flex-wrap gap-2">
          <template v-if="confirm">
            <span class="small align-self-center">
              {{
                confirm === 'delete'
                  ? t('invoices.detail.deleteConfirm')
                  : t('invoices.detail.reprocessConfirm')
              }}
            </span>
            <BButton
              size="sm"
              :variant="confirm === 'delete' ? 'danger' : 'primary'"
              data-test="confirm-yes"
              @click="confirm === 'delete' ? remove() : reprocess()"
            >
              {{ t('invoices.detail.yes') }}
            </BButton>
            <BButton size="sm" variant="link" @click="confirm = null">{{
              t('invoices.detail.no')
            }}</BButton>
          </template>
          <template v-else>
            <BButton
              v-if="isTable && editable && !showMapping"
              size="sm"
              variant="outline-secondary"
              data-test="map-columns"
              @click="showMapping = true"
            >
              <i class="bi bi-layout-three-columns me-1" aria-hidden="true" />{{
                t('invoices.detail.mapColumns')
              }}
            </BButton>
            <BButton
              v-if="editable"
              size="sm"
              variant="outline-secondary"
              data-test="reprocess"
              @click="confirm = 'reprocess'"
            >
              <i class="bi bi-arrow-repeat me-1" aria-hidden="true" />{{
                t('invoices.detail.reprocess')
              }}
            </BButton>
            <BButton
              v-if="!inProgress"
              size="sm"
              variant="outline-danger"
              data-test="delete"
              @click="confirm = 'delete'"
            >
              <i class="bi bi-trash me-1" aria-hidden="true" />{{ t('invoices.detail.delete') }}
            </BButton>
          </template>
        </span>
      </div>

      <BAlert v-if="message" :model-value="true" :variant="message.variant" data-test="message">{{
        message.text
      }}</BAlert>

      <div v-if="inProgress" class="card shadow-sm mb-4" data-test="processing">
        <div class="card-body text-center py-5">
          <BSpinner class="mb-3" />
          <p class="mb-1">{{ t('invoices.detail.processing') }}</p>
          <p v-if="!polling" class="small text-body-secondary mb-0">
            {{ t('invoices.detail.processingSlow') }}
          </p>
        </div>
      </div>

      <BAlert
        v-else-if="invoice.status === 'FAILED'"
        :model-value="true"
        variant="danger"
        data-test="failure"
      >
        <p class="mb-2">{{ failureText }}</p>
        <RouterLink
          v-if="invoice.duplicate_of"
          :to="{ name: 'invoice-detail', params: { id: invoice.duplicate_of } }"
          class="me-3"
        >
          {{ t('invoices.detail.openDuplicate') }}
        </RouterLink>
        <BButton
          v-if="canRetry"
          size="sm"
          variant="outline-danger"
          data-test="retry"
          @click="reprocess"
        >
          {{ t('invoices.detail.retry') }}
        </BButton>
      </BAlert>

      <template v-else>
        <BAlert
          v-if="invoice.issues.length"
          :model-value="true"
          variant="warning"
          data-test="issues"
        >
          <p class="fw-semibold mb-1">{{ t('invoices.detail.issuesTitle') }}</p>
          <ul class="mb-0 small">
            <li v-for="(is, i) in headerIssues" :key="i">{{ is.message }}</li>
            <li v-if="lineIssueCount">{{ t('invoices.lines.title') }}: {{ lineIssueCount }}</li>
          </ul>
        </BAlert>
        <BAlert
          v-else-if="invoice.status === 'EXTRACTED'"
          :model-value="true"
          variant="success"
          data-test="all-ok"
          class="d-flex flex-wrap align-items-center gap-2"
        >
          <span class="me-auto">
            <span class="fw-semibold">{{ t('invoices.detail.okTitle') }}</span>
            {{ t('invoices.detail.confirmHelp') }}
          </span>
          <BButton variant="success" :disabled="busy" data-test="confirm" @click="confirmInvoice">
            <BSpinner v-if="busy" small class="me-1" />
            <i v-else class="bi bi-check2-circle me-1" aria-hidden="true" />{{
              t('invoices.detail.confirm')
            }}
          </BButton>
        </BAlert>
        <BAlert
          v-else-if="invoice.status === 'CONFIRMED'"
          :model-value="true"
          :variant="invoice.flagged_count ? 'warning' : 'info'"
          data-test="confirmed"
        >
          <span class="fw-semibold">{{ t('invoices.detail.confirmedTitle') }}.</span>
          {{
            invoice.flagged_count
              ? t('invoices.detail.confirmedText', { n: invoice.flagged_count })
              : t('invoices.detail.confirmedNone')
          }}
        </BAlert>
        <details v-if="invoice.warnings?.length" class="small text-body-secondary mb-3">
          <summary>{{ t('invoices.detail.warnings') }}</summary>
          <ul class="mb-0">
            <li v-for="(w, i) in invoice.warnings" :key="i">{{ w }}</li>
          </ul>
        </details>

        <ColumnMappingPanel
          v-if="showMapping && invoice.table_preview"
          :preview="invoice.table_preview"
          :busy="busy"
          :error="mappingError"
          @apply="applyMapping"
          @cancel="showMapping = false"
        />
      </template>

      <div
        v-if="!inProgress && invoice.status !== 'FAILED'"
        :class="{ 'row g-4': showPreview }"
        data-test="review-layout"
      >
        <div v-if="showPreview" class="col-lg-5 order-lg-2">
          <InvoiceFilePreview :invoice-id="invoice.invoice_id" />
        </div>
        <div :class="{ 'col-lg-7 order-lg-1': showPreview }">
          <form class="card shadow-sm mb-4" novalidate @submit.prevent="saveHeader">
            <div class="card-header bg-body d-flex justify-content-between">
              <span class="fw-semibold">{{ t('invoices.detail.header') }}</span>
              <span class="small text-body-secondary">
                {{ t('invoices.detail.file') }}: {{ invoice.filename }} ·
                {{ t('invoices.detail.uploaded') }} {{ d(new Date(invoice.uploaded_at)) }}
              </span>
            </div>
            <div class="card-body">
              <fieldset :disabled="!editable || busy" class="row g-3">
                <div class="col-md-5">
                  <label class="form-label small" for="h-vendor">{{
                    t('invoices.detail.vendor')
                  }}</label>
                  <input
                    id="h-vendor"
                    v-model="header.vendor_name"
                    class="form-control"
                    :class="{
                      'is-invalid':
                        fieldErrors.vendor_name ||
                        headerIssues.some((i) => i.field === 'vendor_name'),
                    }"
                    data-test="h-vendor"
                  />
                </div>
                <div class="col-md-4">
                  <label class="form-label small" for="h-number">{{
                    t('invoices.detail.number')
                  }}</label>
                  <input
                    id="h-number"
                    v-model="header.invoice_number"
                    class="form-control"
                    :class="{
                      'is-invalid':
                        fieldErrors.invoice_number ||
                        headerIssues.some((i) => i.field === 'invoice_number'),
                    }"
                    data-test="h-number"
                  />
                  <div v-if="fieldErrors.invoice_number" class="invalid-feedback">
                    {{ fieldErrors.invoice_number }}
                  </div>
                </div>
                <div class="col-md-3">
                  <label class="form-label small" for="h-date">{{
                    t('invoices.detail.date')
                  }}</label>
                  <input
                    id="h-date"
                    v-model="header.invoice_date"
                    type="date"
                    class="form-control"
                    :class="{
                      'is-invalid':
                        fieldErrors.invoice_date ||
                        headerIssues.some((i) => i.field === 'invoice_date'),
                    }"
                    data-test="h-date"
                  />
                </div>
                <div class="col-6 col-md-2">
                  <label class="form-label small" for="h-currency">{{
                    t('invoices.detail.currency')
                  }}</label>
                  <select id="h-currency" v-model="header.currency" class="form-select">
                    <option v-for="c in CURRENCIES" :key="c" :value="c">{{ c }}</option>
                  </select>
                </div>
                <div class="col-6 col-md-3">
                  <label class="form-label small" for="h-net">{{
                    t('invoices.detail.totalNet')
                  }}</label>
                  <input
                    id="h-net"
                    v-model="header.total_net"
                    inputmode="decimal"
                    class="form-control text-end"
                    :class="{ 'is-invalid': headerIssues.some((i) => i.field === 'total_net') }"
                  />
                </div>
                <div class="col-6 col-md-3">
                  <label class="form-label small" for="h-vat">{{
                    t('invoices.detail.totalVat')
                  }}</label>
                  <input
                    id="h-vat"
                    v-model="header.total_vat"
                    inputmode="decimal"
                    class="form-control text-end"
                  />
                </div>
                <div class="col-6 col-md-3">
                  <label class="form-label small" for="h-gross">{{
                    t('invoices.detail.totalGross')
                  }}</label>
                  <input
                    id="h-gross"
                    v-model="header.total_gross"
                    inputmode="decimal"
                    class="form-control text-end"
                  />
                </div>
                <div v-if="editable" class="col-md-1 d-flex align-items-end">
                  <BButton type="submit" variant="primary" class="w-100" data-test="h-save">{{
                    t('invoices.detail.save')
                  }}</BButton>
                </div>
              </fieldset>
            </div>
          </form>

          <div class="card shadow-sm">
            <div class="card-header bg-body fw-semibold">{{ t('invoices.lines.title') }}</div>
            <LineReviewTable
              ref="lineTable"
              :lines="detail!.lines"
              :issues="invoice.issues"
              :editable="editable"
              :busy="busy"
              :confirmed="invoice.status === 'CONFIRMED'"
              :threshold="threshold"
              @save="saveLine"
              @delete="removeLine"
            />
            <div
              v-if="detail!.lines.length"
              class="card-footer bg-body small text-end text-body-secondary"
            >
              {{ t('invoices.detail.linesSum') }}:
              <strong class="tabular-nums" data-test="lines-sum">{{
                formatMoney(String(linesSum), invoice.currency)
              }}</strong>
            </div>
          </div>
        </div>
      </div>
    </template>
  </section>
</template>
