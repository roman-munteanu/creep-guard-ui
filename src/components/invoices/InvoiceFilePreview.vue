<script setup lang="ts">
import { BSpinner } from 'bootstrap-vue-next'
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { getInvoiceFile } from '@/api/invoices'
import type { FileLink } from '@/types/api'

// The original file next to the review table (photos inline, PDFs as a link). The file is
// stored only until the invoice is confirmed; links expire after 15 minutes.
const props = defineProps<{ invoiceId: string }>()
const { t } = useI18n()

const link = ref<FileLink | null>(null)
const loading = ref(true)
const failed = ref(false)

onMounted(async () => {
  try {
    link.value = await getInvoiceFile(props.invoiceId)
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="card shadow-sm preview" data-test="file-preview">
    <div class="card-header bg-body d-flex justify-content-between align-items-center">
      <span class="fw-semibold">{{ t('invoices.preview.title') }}</span>
      <a
        v-if="link"
        :href="link.url"
        target="_blank"
        rel="noopener noreferrer"
        class="small"
        data-test="file-open"
      >
        {{ t('invoices.preview.open') }} <i class="bi bi-box-arrow-up-right" aria-hidden="true" />
      </a>
    </div>
    <div class="card-body p-2 text-center">
      <BSpinner v-if="loading" small class="my-4" />
      <p v-else-if="failed" class="small text-body-secondary my-3">
        {{ t('invoices.preview.unavailable') }}
      </p>
      <img
        v-else-if="link?.content_type.startsWith('image/')"
        :src="link.url"
        :alt="t('invoices.preview.alt')"
        class="img-fluid rounded"
        data-test="file-image"
      />
      <p v-else class="small text-body-secondary my-3">{{ t('invoices.preview.pdf') }}</p>
    </div>
  </div>
</template>

<style scoped>
/* Keep the photo in view while scrolling through long tables on wide screens. */
@media (min-width: 992px) {
  .preview {
    position: sticky;
    top: 1rem;
  }
}
</style>
