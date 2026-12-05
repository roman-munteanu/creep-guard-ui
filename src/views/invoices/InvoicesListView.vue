<script setup lang="ts">
import { BAlert, BButton, BSpinner } from 'bootstrap-vue-next'
import { onMounted, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { listInvoices, listVendors } from '@/api/invoices'
import StatusBadge from '@/components/invoices/StatusBadge.vue'
import type { InvoiceFilters } from '@/types/api'
import type { Invoice, InvoiceStatus, Vendor } from '@/types/domain'
import { formatMoney } from '@/utils/format'
import LoadingRows from '@/components/common/LoadingRows.vue'

const STATUSES: InvoiceStatus[] = [
  'NEEDS_REVIEW',
  'EXTRACTED',
  'PROCESSING',
  'UPLOADED',
  'CONFIRMED',
  'FAILED',
]

const { t, d } = useI18n()
const route = useRoute()
const router = useRouter()

const q = (k: string) => (typeof route.query[k] === 'string' ? (route.query[k] as string) : '')
const filters = reactive({ from: q('from'), to: q('to'), vendor: q('vendor'), status: q('status') })

const invoices = ref<Invoice[]>([])
const vendors = ref<Vendor[]>([])
const cursor = ref<string | undefined>()
const loading = ref(false)
const error = ref('')

function query(): InvoiceFilters {
  const out: InvoiceFilters = {}
  for (const [k, v] of Object.entries(filters)) if (v) out[k as keyof typeof filters] = v
  return out
}

async function load(append = false) {
  loading.value = true
  error.value = ''
  try {
    const page = await listInvoices({ ...query(), cursor: append ? cursor.value : undefined })
    invoices.value = append ? [...invoices.value, ...page.items] : page.items
    cursor.value = page.next_cursor
  } catch (err) {
    error.value = (err as Error).message
  } finally {
    loading.value = false
  }
}

watch(filters, () => {
  void router.replace({ query: query() as Record<string, string> })
  void load()
})

onMounted(async () => {
  void load()
  try {
    vendors.value = (await listVendors()).items
  } catch {
    // filter dropdown stays empty
  }
})

function reset() {
  Object.assign(filters, { from: '', to: '', vendor: '', status: '' })
}

function displayDate(inv: Invoice) {
  return inv.invoice_date ? d(new Date(`${inv.invoice_date}T00:00:00`)) : ''
}

function open(inv: Invoice) {
  void router.push({ name: 'invoice-detail', params: { id: inv.invoice_id } })
}

const hasFilters = () => Object.values(filters).some(Boolean)
</script>

<template>
  <section>
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
      <h1 class="h3 mb-0">{{ t('invoices.list.title') }}</h1>
      <RouterLink :to="{ name: 'invoice-upload' }" class="btn btn-primary" data-test="upload-link">
        <i class="bi bi-cloud-arrow-up me-1" aria-hidden="true" />{{ t('invoices.list.upload') }}
      </RouterLink>
    </div>

    <form class="row g-2 align-items-end mb-3" @submit.prevent>
      <div class="col-6 col-md-2">
        <label class="form-label small mb-1" for="f-from">{{ t('invoices.list.from') }}</label>
        <input
          id="f-from"
          v-model="filters.from"
          type="date"
          class="form-control form-control-sm"
        />
      </div>
      <div class="col-6 col-md-2">
        <label class="form-label small mb-1" for="f-to">{{ t('invoices.list.to') }}</label>
        <input id="f-to" v-model="filters.to" type="date" class="form-control form-control-sm" />
      </div>
      <div class="col-6 col-md-3">
        <label class="form-label small mb-1" for="f-vendor">{{ t('invoices.list.vendor') }}</label>
        <select
          id="f-vendor"
          v-model="filters.vendor"
          class="form-select form-select-sm"
          data-test="f-vendor"
        >
          <option value="">{{ t('invoices.list.allVendors') }}</option>
          <option v-for="v in vendors" :key="v.slug" :value="v.slug">{{ v.name }}</option>
        </select>
      </div>
      <div class="col-6 col-md-3">
        <label class="form-label small mb-1" for="f-status">{{ t('invoices.list.status') }}</label>
        <select
          id="f-status"
          v-model="filters.status"
          class="form-select form-select-sm"
          data-test="f-status"
        >
          <option value="">{{ t('invoices.list.allStatuses') }}</option>
          <option v-for="s in STATUSES" :key="s" :value="s">{{ t(`invoices.status.${s}`) }}</option>
        </select>
      </div>
      <div class="col-12 col-md-2">
        <BButton v-if="hasFilters()" variant="link" size="sm" @click="reset">{{
          t('invoices.list.reset')
        }}</BButton>
      </div>
    </form>

    <BAlert v-if="error" :model-value="true" variant="danger">{{ error }}</BAlert>

    <div class="card shadow-sm">
      <div class="table-responsive">
        <table class="table table-hover align-middle mb-0" data-test="invoices-table">
          <thead class="table-light small">
            <tr>
              <th>{{ t('invoices.list.date') }}</th>
              <th>{{ t('invoices.list.vendor') }}</th>
              <th>{{ t('invoices.list.number') }}</th>
              <th class="text-end">{{ t('invoices.list.total') }}</th>
              <th class="text-end">{{ t('invoices.list.lines') }}</th>
              <th>{{ t('invoices.list.status') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="inv in invoices"
              :key="inv.invoice_id"
              class="clickable"
              :data-test="`invoice-${inv.invoice_id}`"
              @click="open(inv)"
            >
              <td class="text-nowrap">
                {{ displayDate(inv) }}
                <div v-if="!inv.invoice_date" class="small text-body-secondary">
                  {{ t('invoices.list.uploadedOn', { date: d(new Date(inv.uploaded_at)) }) }}
                </div>
              </td>
              <td>
                {{ inv.vendor_name || t('invoices.list.unknownVendor') }}
                <div class="small text-body-secondary text-truncate filename">
                  {{ inv.filename }}
                </div>
              </td>
              <td class="text-nowrap">{{ inv.invoice_number }}</td>
              <td class="text-end text-nowrap tabular-nums">
                {{ inv.total_net ? formatMoney(inv.total_net, inv.currency) : '' }}
              </td>
              <td class="text-end tabular-nums">{{ inv.line_count || '' }}</td>
              <td class="text-nowrap">
                <StatusBadge :status="inv.status" />
                <span v-if="inv.issues.length" class="small text-body-secondary ms-1">
                  {{ inv.issues.length }} {{ t('invoices.list.issues').toLowerCase() }}
                </span>
              </td>
            </tr>
            <LoadingRows v-if="!invoices.length && loading" :cols="6" />
            <tr v-if="!invoices.length && !loading">
              <td colspan="6" class="text-center text-body-secondary py-5" data-test="empty">
                {{ hasFilters() ? t('invoices.list.emptyFiltered') : t('invoices.list.empty') }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div class="text-center mt-3">
      <BSpinner v-if="loading" small />
      <BButton
        v-else-if="cursor"
        variant="outline-secondary"
        size="sm"
        data-test="load-more"
        @click="load(true)"
      >
        {{ t('invoices.list.loadMore') }}
      </BButton>
    </div>
  </section>
</template>

<style scoped>
.clickable {
  cursor: pointer;
}
.filename {
  max-width: 18rem;
}
</style>
