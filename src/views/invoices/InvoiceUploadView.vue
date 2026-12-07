<script setup lang="ts">
import { BButton, BProgress } from 'bootstrap-vue-next'
import { computed, reactive } from 'vue'
import { useI18n } from 'vue-i18n'
import { detailString, errorCode } from '@/api/errors'
import { requestUpload, uploadFile } from '@/api/invoices'
import FileDropzone from '@/components/invoices/FileDropzone.vue'
import StatusBadge from '@/components/invoices/StatusBadge.vue'
import { useInvoicePolling } from '@/composables/useInvoicePolling'
import { useAuthStore } from '@/stores/auth'
import type { InvoiceStatus } from '@/types/domain'
import { checkFile, formatBytes, isPhoto, preparePhoto, sha256Hex } from '@/utils/file'

// Upload one or more invoice files: check → hash → presigned POST to S3 → wait for the worker.
type State = 'queued' | 'hashing' | 'requesting' | 'uploading' | 'processing' | 'done' | 'error'

interface Item {
  id: number
  file: File
  state: State
  progress: number
  error?: string
  invoiceId?: string
  existingId?: string
  blocked?: boolean
  status?: InvoiceStatus
}

const { t } = useI18n()
const auth = useAuthStore()
const { waitUntilProcessed } = useInvoicePolling()

const items = reactive<Item[]>([])
let nextId = 1
let running = false

const trial = computed(() =>
  auth.tenant?.plan === 'trial'
    ? { used: auth.tenant.trial_invoices_used, limit: auth.tenant.trial_invoice_limit }
    : null,
)

function addFiles(files: File[]) {
  for (const file of files) items.push({ id: nextId++, file, state: 'queued', progress: 0 })
  void runQueue()
}

async function runQueue() {
  if (running) return
  running = true
  try {
    let item: Item | undefined
    while ((item = items.find((i) => i.state === 'queued'))) {
      await processItem(item)
    }
  } finally {
    running = false
  }
}

function problemKey(problem: string): string {
  return problem === 'unsupported_type' && auth.photoUpload ? 'unsupported_type_photos' : problem
}

function problemMessage(err: unknown): string {
  const code = errorCode(err)
  if (
    code === 'duplicate_file' ||
    code === 'trial_limit_reached' ||
    code === 'quota_reached' ||
    code === 'subscription_inactive' ||
    code === 'unsupported_file_type'
  ) {
    return t(
      `invoices.upload.problem.${code === 'unsupported_file_type' ? problemKey('unsupported_type') : code}`,
    )
  }
  return t('invoices.upload.problem.unknown', { message: (err as Error).message })
}

async function processItem(item: Item) {
  try {
    item.state = 'hashing'
    if (auth.photoUpload && isPhoto(item.file)) {
      // Downscale + JPEG before the size check: phone photos are often larger than the limit.
      const photo = await preparePhoto(item.file)
      if (!photo) {
        Object.assign(item, {
          state: 'error',
          error: t('invoices.upload.problem.photo_unreadable'),
        })
        return
      }
      item.file = photo
    }
    const problem = checkFile(item.file, auth.photoUpload)
    if (problem) {
      Object.assign(item, {
        state: 'error',
        error: t(`invoices.upload.problem.${problemKey(problem)}`),
      })
      return
    }
    const sha = await sha256Hex(item.file)
    item.state = 'requesting'
    const res = await requestUpload(item.file, sha)
    item.invoiceId = res.invoice.invoice_id
    item.status = res.invoice.status
    item.state = 'uploading'
    await uploadFile(res.upload, item.file, (p) => (item.progress = Math.round(p * 100)))
    item.state = 'processing'
    const detail = await waitUntilProcessed(res.invoice.invoice_id)
    item.status = detail.invoice.status
    item.state = 'done'
    // Processed invoices count towards the free trial: refresh the counter.
    void auth.fetchMe()
  } catch (err) {
    item.state = 'error'
    item.error = problemMessage(err)
    const code = errorCode(err)
    item.blocked =
      code === 'trial_limit_reached' || code === 'quota_reached' || code === 'subscription_inactive'
    item.existingId = detailString(err, 'invoice_id')
  }
}

function clearFinished() {
  for (let i = items.length - 1; i >= 0; i--) {
    if (items[i]!.state === 'done' || items[i]!.state === 'error') items.splice(i, 1)
  }
}

// Plan limits reached: point to the Billing page.
const blocked = computed(() => items.some((i) => i.blocked))
const hasFinished = computed(() => items.some((i) => i.state === 'done' || i.state === 'error'))
</script>

<template>
  <section class="row justify-content-center">
    <div class="col-12 col-lg-10 col-xl-9">
      <div class="d-flex flex-wrap justify-content-between align-items-baseline mb-2 gap-2">
        <h1 class="h3 mb-0">{{ t('invoices.upload.title') }}</h1>
        <span v-if="trial" class="small text-body-secondary" data-test="trial">
          {{ t('invoices.upload.trial', trial) }}
        </span>
      </div>
      <p class="text-body-secondary">
        {{ t(auth.photoUpload ? 'invoices.upload.subtitlePhotos' : 'invoices.upload.subtitle') }}
      </p>

      <FileDropzone :photos="auth.photoUpload" @files="addFiles" />
      <p v-if="auth.photoUpload" class="small text-body-secondary mt-2" data-test="photo-tip">
        <i class="bi bi-camera me-1" aria-hidden="true" />{{ t('invoices.upload.photoTip') }}
      </p>

      <ul v-if="items.length" class="list-group mt-4" data-test="upload-list">
        <li
          v-for="item in items"
          :key="item.id"
          class="list-group-item"
          :data-test="`upload-item-${item.state}`"
        >
          <div class="d-flex flex-wrap align-items-center gap-2">
            <i
              class="bi text-body-secondary"
              :class="isPhoto(item.file) ? 'bi-file-earmark-image' : 'bi-file-earmark-text'"
              aria-hidden="true"
            />
            <span class="fw-semibold text-truncate file-name">{{ item.file.name }}</span>
            <span class="small text-body-secondary">{{ formatBytes(item.file.size) }}</span>
            <span class="ms-auto d-flex align-items-center gap-2">
              <StatusBadge v-if="item.state === 'done' && item.status" :status="item.status" />
              <span v-else-if="item.state !== 'error'" class="small text-body-secondary">
                {{ t(`invoices.upload.state.${item.state}`, { percent: item.progress }) }}
              </span>
              <RouterLink
                v-if="item.state === 'done' && item.invoiceId"
                :to="{ name: 'invoice-detail', params: { id: item.invoiceId } }"
                class="btn btn-sm btn-outline-primary"
                data-test="open-invoice"
              >
                {{ t('invoices.upload.open') }}
              </RouterLink>
            </span>
          </div>
          <BProgress
            v-if="item.state === 'uploading' || item.state === 'processing'"
            :value="item.state === 'processing' ? 100 : item.progress"
            :animated="item.state === 'processing'"
            :striped="item.state === 'processing'"
            height="4px"
            class="mt-2"
          />
          <div
            v-if="item.state === 'error'"
            class="small text-danger mt-1"
            data-test="upload-error"
          >
            {{ item.error }}
            <RouterLink
              v-if="item.existingId"
              :to="{ name: 'invoice-detail', params: { id: item.existingId } }"
              class="ms-2"
            >
              {{ t('invoices.upload.openExisting') }}
            </RouterLink>
          </div>
        </li>
      </ul>
      <p v-if="auth.billing && blocked" class="small mt-2" data-test="upgrade-link">
        <RouterLink :to="{ name: 'billing' }">{{ t('billing.upgradeLink') }}</RouterLink>
      </p>
      <div v-if="hasFinished" class="text-end mt-2">
        <BButton variant="link" size="sm" @click="clearFinished">{{
          t('invoices.upload.clear')
        }}</BButton>
      </div>
    </div>
  </section>
</template>

<style scoped>
.file-name {
  max-width: 22rem;
}
</style>
