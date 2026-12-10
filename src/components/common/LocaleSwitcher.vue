<script setup lang="ts">
import { BDropdownItem, BNavItemDropdown } from 'bootstrap-vue-next'
import { useI18n } from 'vue-i18n'
import { LOCALE_NAMES, SUPPORTED_LOCALES, type SupportedLocale } from '@/i18n'
import { useAuthStore } from '@/stores/auth'

// Language switcher (navbar and public header). Saved in this browser and, when logged in,
// on the account (used for alert emails).
const { locale, t } = useI18n()
const auth = useAuthStore()

function pick(l: SupportedLocale) {
  void auth.changeLocale(l)
}
</script>

<template>
  <BNavItemDropdown end :aria-label="t('nav.language')" data-test="locale-switcher">
    <template #button-content>
      <i class="bi bi-translate me-1" aria-hidden="true" />{{ locale.toUpperCase() }}
    </template>
    <BDropdownItem
      v-for="l in SUPPORTED_LOCALES"
      :key="l"
      :active="l === locale"
      :lang="l"
      :data-test="`locale-${l}`"
      @click="pick(l)"
    >
      {{ LOCALE_NAMES[l] }}
    </BDropdownItem>
  </BNavItemDropdown>
</template>
