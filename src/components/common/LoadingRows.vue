<script setup lang="ts">
// Table skeleton shown while the first page of data loads.
defineProps<{ rows?: number; cols: number }>()
</script>

<template>
  <tr
    v-for="r in rows ?? 4"
    :key="r"
    class="placeholder-glow"
    aria-hidden="true"
    data-test="skeleton"
  >
    <td v-for="c in cols" :key="c"><span class="placeholder col-8 rounded" /></td>
  </tr>
</template>
