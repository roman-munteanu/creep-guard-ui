<script setup lang="ts">
import { BApp } from 'bootstrap-vue-next'
</script>

<template>
  <!-- BApp provides the toast / modal orchestrators used from Step 2 onwards. -->
  <BApp>
    <RouterView />
  </BApp>
</template>
