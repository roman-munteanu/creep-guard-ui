<script setup lang="ts">
import { BAlert } from 'bootstrap-vue-next'
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { listRecipes } from '@/api/recipes'
import FoodCostBadge from '@/components/recipes/FoodCostBadge.vue'
import type { Recipe } from '@/types/domain'
import { formatMoney } from '@/utils/format'
import LoadingBlock from '@/components/common/LoadingBlock.vue'

const { t } = useI18n()
const recipes = ref<Recipe[]>([])
const loading = ref(true)
const error = ref('')

onMounted(async () => {
  try {
    recipes.value = (await listRecipes()).items
  } catch (err) {
    error.value = (err as Error).message
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <section>
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-1">
      <h1 class="h3 mb-0">{{ t('recipes.title') }}</h1>
      <RouterLink :to="{ name: 'recipe-new' }" class="btn btn-primary" data-test="new-recipe">
        <i class="bi bi-plus-lg me-1" aria-hidden="true" />{{ t('recipes.new') }}
      </RouterLink>
    </div>
    <p class="text-body-secondary small">{{ t('recipes.subtitle') }}</p>

    <BAlert v-if="error" :model-value="true" variant="danger">{{ error }}</BAlert>
    <LoadingBlock v-if="loading" />
    <div v-else class="card shadow-sm">
      <div class="table-responsive">
        <table class="table table-hover align-middle mb-0" data-test="recipes-table">
          <thead class="table-light small">
            <tr>
              <th>{{ t('recipes.name') }}</th>
              <th class="text-end">{{ t('recipes.menuPrice') }}</th>
              <th class="text-end">{{ t('recipes.portionCost') }}</th>
              <th class="text-end">{{ t('recipes.foodCost') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in recipes" :key="r.recipe_id" :data-test="`recipe-${r.recipe_id}`">
              <td>
                <RouterLink
                  :to="{ name: 'recipe-edit', params: { id: r.recipe_id } }"
                  class="fw-semibold"
                  >{{ r.name }}</RouterLink
                >
                <div v-if="r.missing_costs" class="small text-warning-emphasis">
                  <i class="bi bi-exclamation-triangle me-1" aria-hidden="true" />{{
                    t('recipes.missing')
                  }}
                </div>
              </td>
              <td class="text-end tabular-nums">{{ formatMoney(r.menu_price_gross, 'MDL') }}</td>
              <td class="text-end tabular-nums">{{ formatMoney(r.portion_cost, 'MDL') }}</td>
              <td class="text-end"><FoodCostBadge :pct="r.food_cost_pct" /></td>
            </tr>
            <tr v-if="!recipes.length">
              <td colspan="4" class="text-center text-body-secondary py-5" data-test="empty">
                {{ t('recipes.empty') }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </section>
</template>
