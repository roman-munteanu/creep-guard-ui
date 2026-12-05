<script setup lang="ts">
// Card-list skeleton shown while a page's data loads.
defineProps<{ rows?: number }>()
</script>

<template>
  <div class="placeholder-glow" aria-busy="true" data-test="skeleton">
    <div v-for="r in rows ?? 3" :key="r" class="card shadow-sm mb-2">
      <div class="card-body py-3">
        <span class="placeholder col-5 rounded d-block mb-2" />
        <span class="placeholder placeholder-sm col-8 rounded d-block" />
      </div>
    </div>
  </div>
</template>
