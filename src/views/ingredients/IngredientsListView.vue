<script setup lang="ts">
import { BAlert, BButton } from 'bootstrap-vue-next'
import { onMounted, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  createIngredient,
  deleteIngredient,
  listIngredients,
  renameIngredient,
} from '@/api/catalog'
import DeltaBadge from '@/components/common/DeltaBadge.vue'
import type { Ingredient } from '@/types/domain'
import { formatUnitPrice } from '@/utils/format'
import LoadingBlock from '@/components/common/LoadingBlock.vue'

const { t, d } = useI18n()

const ingredients = ref<Ingredient[]>([])
const loading = ref(true)
const error = ref('')
const adding = reactive({ name: '', unit: 'kg' as Ingredient['canonical_unit'], busy: false })
const editing = reactive({ id: '', name: '' })
const confirmDelete = ref('')

async function load() {
  loading.value = true
  try {
    ingredients.value = (await listIngredients()).items
  } catch (err) {
    error.value = (err as Error).message
  } finally {
    loading.value = false
  }
}
onMounted(load)

async function act(action: () => Promise<unknown>) {
  error.value = ''
  try {
    await action()
    await load()
    return true
  } catch (err) {
    error.value = (err as Error).message
    return false
  }
}

async function add() {
  adding.busy = true
  if (await act(() => createIngredient(adding.name, adding.unit))) adding.name = ''
  adding.busy = false
}

async function rename(id: string) {
  if (await act(() => renameIngredient(id, editing.name))) editing.id = ''
}

async function remove(id: string) {
  confirmDelete.value = ''
  await act(() => deleteIngredient(id))
}

const day = (s?: string) => (s ? d(new Date(`${s}T00:00:00`)) : '')
</script>

<template>
  <section>
    <h1 class="h3 mb-1">{{ t('ingredients.title') }}</h1>
    <p class="text-body-secondary small">{{ t('ingredients.subtitle') }}</p>

    <form class="row g-2 mb-3" novalidate data-test="add-form" @submit.prevent="add">
      <div class="col-md-5">
        <input
          v-model="adding.name"
          class="form-control form-control-sm"
          :placeholder="t('ingredients.namePlaceholder')"
          data-test="add-name"
        />
      </div>
      <div class="col-6 col-md-2">
        <select
          v-model="adding.unit"
          class="form-select form-select-sm"
          :aria-label="t('ingredients.unit')"
        >
          <option value="kg">kg</option>
          <option value="L">L</option>
          <option value="pcs">pcs</option>
        </select>
      </div>
      <div class="col-6 col-md-2">
        <BButton
          type="submit"
          size="sm"
          variant="primary"
          :disabled="!adding.name.trim() || adding.busy"
          data-test="add"
        >
          <i class="bi bi-plus-lg me-1" aria-hidden="true" />{{ t('ingredients.add') }}
        </BButton>
      </div>
    </form>

    <BAlert v-if="error" :model-value="true" variant="danger" data-test="error">{{ error }}</BAlert>
    <LoadingBlock v-if="loading" />

    <div v-else class="card shadow-sm">
      <div class="table-responsive">
        <table class="table table-hover align-middle mb-0" data-test="ingredients-table">
          <thead class="table-light small">
            <tr>
              <th>{{ t('ingredients.name') }}</th>
              <th class="text-end">{{ t('ingredients.cost') }}</th>
              <th class="text-end">{{ t('ingredients.change') }}</th>
              <th class="text-end">{{ t('ingredients.items') }}</th>
              <th>{{ t('ingredients.updated') }}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            <tr v-for="ing in ingredients" :key="ing.ingredient_id" :data-test="`ing-${ing.name}`">
              <td>
                <form
                  v-if="editing.id === ing.ingredient_id"
                  class="d-flex gap-1"
                  @submit.prevent="rename(ing.ingredient_id)"
                >
                  <input v-model="editing.name" class="form-control form-control-sm" />
                  <BButton type="submit" size="sm" variant="primary">{{
                    t('ingredients.save')
                  }}</BButton>
                  <BButton size="sm" variant="link" @click="editing.id = ''">{{
                    t('ingredients.cancel')
                  }}</BButton>
                </form>
                <RouterLink
                  v-else
                  :to="{ name: 'ingredient-detail', params: { id: ing.ingredient_id } }"
                  class="fw-semibold"
                >
                  {{ ing.name }}
                </RouterLink>
              </td>
              <td class="text-end tabular-nums text-nowrap">
                {{
                  ing.latest_unit_cost
                    ? formatUnitPrice(ing.latest_unit_cost, 'MDL', ing.canonical_unit)
                    : '—'
                }}
              </td>
              <td class="text-end"><DeltaBadge :value="ing.latest_delta_pct" /></td>
              <td class="text-end tabular-nums">{{ ing.sku_count }}</td>
              <td class="small text-body-secondary text-nowrap">{{ day(ing.latest_date) }}</td>
              <td class="text-end text-nowrap">
                <template v-if="confirmDelete === ing.ingredient_id">
                  <span class="small me-1">{{
                    t('ingredients.deleteConfirm', { name: ing.name })
                  }}</span>
                  <BButton
                    size="sm"
                    variant="danger"
                    class="me-1"
                    data-test="delete-yes"
                    @click="remove(ing.ingredient_id)"
                    >{{ t('ingredients.yes') }}</BButton
                  >
                  <BButton size="sm" variant="link" @click="confirmDelete = ''">{{
                    t('ingredients.no')
                  }}</BButton>
                </template>
                <template v-else>
                  <BButton
                    size="sm"
                    variant="link"
                    class="p-1"
                    :aria-label="t('ingredients.rename')"
                    @click="Object.assign(editing, { id: ing.ingredient_id, name: ing.name })"
                  >
                    <i class="bi bi-pencil" aria-hidden="true" />
                  </BButton>
                  <BButton
                    size="sm"
                    variant="link"
                    class="p-1 link-danger"
                    :aria-label="t('ingredients.delete')"
                    data-test="delete"
                    @click="confirmDelete = ing.ingredient_id"
                  >
                    <i class="bi bi-trash" aria-hidden="true" />
                  </BButton>
                </template>
              </td>
            </tr>
            <tr v-if="!ingredients.length">
              <td colspan="6" class="text-center text-body-secondary py-5" data-test="empty">
                {{ t('ingredients.empty') }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </section>
</template>
