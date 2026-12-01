<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ACCEPT_ATTRIBUTE } from '@/utils/file'

defineProps<{ disabled?: boolean }>()
const emit = defineEmits<{ files: [files: File[]] }>()
const { t } = useI18n()

const dragging = ref(false)

function onDrop(e: DragEvent) {
  dragging.value = false
  const files = Array.from(e.dataTransfer?.files ?? [])
  if (files.length) emit('files', files)
}

function onPick(e: Event) {
  const el = e.target as HTMLInputElement
  const files = Array.from(el.files ?? [])
  if (files.length) emit('files', files)
  el.value = '' // allow picking the same file again
}
</script>

<template>
  <div
    class="dropzone rounded-3 p-5 text-center"
    :class="{ 'dropzone-active': dragging, 'opacity-50': disabled }"
    data-test="dropzone"
    @dragover.prevent="dragging = true"
    @dragleave.prevent="dragging = false"
    @drop.prevent="onDrop"
  >
    <i class="bi bi-cloud-arrow-up display-5 text-primary" aria-hidden="true" />
    <p class="mt-2 mb-1 fw-semibold">{{ t('invoices.upload.drop') }}</p>
    <p class="text-body-secondary small mb-3">{{ t('invoices.upload.or') }}</p>
    <label class="btn btn-primary" :class="{ disabled }">
      {{ t('invoices.upload.browse') }}
      <input
        type="file"
        class="d-none"
        multiple
        :accept="ACCEPT_ATTRIBUTE"
        :disabled="disabled"
        data-test="file-input"
        @change="onPick"
      />
    </label>
  </div>
</template>

<style scoped>
.dropzone {
  border: 2px dashed var(--bs-border-color);
  background: var(--bs-tertiary-bg);
  transition:
    border-color 0.15s ease,
    background-color 0.15s ease;
}
.dropzone-active {
  border-color: var(--bs-primary);
  background: rgba(var(--bs-primary-rgb), 0.06);
}
</style>
