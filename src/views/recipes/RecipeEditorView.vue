<script setup lang="ts">
import { BAlert, BButton, BSpinner } from 'bootstrap-vue-next'
import { computed, onMounted, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { listIngredients } from '@/api/catalog'
import { detailString } from '@/api/errors'
import { createRecipe, deleteRecipe, getRecipe, updateRecipe } from '@/api/recipes'
import FoodCostBadge from '@/components/recipes/FoodCostBadge.vue'
import type { Ingredient } from '@/types/domain'
import { formatAmount, formatMoney, formatUnitPrice } from '@/utils/format'
import LoadingBlock from '@/components/common/LoadingBlock.vue'

// Recipe editor with a live cost breakdown (same formula as the API: qty / yield × unit cost).
const { t } = useI18n()
const route = useRoute()
const router = useRouter()

const id = computed(() => (route.name === 'recipe-edit' ? String(route.params.id) : ''))
const ingredients = ref<Ingredient[]>([])
const loading = ref(true)
const saving = ref(false)
const confirmDelete = ref(false)
const message = ref<{ variant: 'success' | 'danger'; text: string } | null>(null)
const errorField = ref('')

interface Row {
  ingredient_id: string
  qty: string
  unit: string
  yield_pct: string
}
const form = reactive({ name: '', menu_price_gross: '', vat_rate: '20', rows: [] as Row[] })

const UNITS: Record<Ingredient['canonical_unit'], string[]> = {
  kg: ['kg', 'g'],
  L: ['L', 'ml'],
  pcs: ['pcs'],
}
const FACTOR: Record<string, number> = { kg: 1, g: 0.001, L: 1, ml: 0.001, pcs: 1 }

const byId = computed(() => new Map(ingredients.value.map((i) => [i.ingredient_id, i])))

onMounted(async () => {
  try {
    ingredients.value = (await listIngredients()).items
    if (id.value) {
      const r = await getRecipe(id.value)
      Object.assign(form, {
        name: r.name,
        menu_price_gross: r.menu_price_gross,
        vat_rate: r.vat_rate,
        rows: r.ingredients.map((i) => ({
          ingredient_id: i.ingredient_id,
          qty: i.qty,
          unit: i.unit,
          yield_pct: i.yield_pct,
        })),
      })
    } else {
      addRow()
    }
  } catch (err) {
    message.value = { variant: 'danger', text: (err as Error).message }
  } finally {
    loading.value = false
  }
})

function addRow() {
  form.rows.push({ ingredient_id: '', qty: '', unit: 'g', yield_pct: '100' })
}

function onIngredient(row: Row) {
  const ing = byId.value.get(row.ingredient_id)
  if (ing && !UNITS[ing.canonical_unit].includes(row.unit))
    row.unit = ing.canonical_unit === 'kg' ? 'g' : ing.canonical_unit === 'L' ? 'ml' : 'pcs'
}

const num = (s: string) => Number(String(s).replace(',', '.'))

const breakdown = computed(() =>
  form.rows.map((row) => {
    const ing = byId.value.get(row.ingredient_id)
    const qty = num(row.qty) * (FACTOR[row.unit] ?? 1)
    const yieldPct = num(row.yield_pct) > 0 ? num(row.yield_pct) : 100
    const cost =
      ing?.latest_unit_cost != null && qty > 0
        ? (qty / (yieldPct / 100)) * Number(ing.latest_unit_cost)
        : null
    return { ing, cost }
  }),
)
const portionCost = computed(() => breakdown.value.reduce((s, r) => s + (r.cost ?? 0), 0))
const menuNet = computed(() => num(form.menu_price_gross) / (1 + num(form.vat_rate || '0') / 100))
const foodCostPct = computed(() =>
  menuNet.value > 0 ? String(((portionCost.value / menuNet.value) * 100).toFixed(1)) : null,
)

async function save() {
  saving.value = true
  message.value = null
  errorField.value = ''
  const input = {
    name: form.name,
    menu_price_gross: String(form.menu_price_gross),
    vat_rate: String(form.vat_rate),
    ingredients: form.rows.filter((r) => r.ingredient_id),
  }
  try {
    const r = id.value ? await updateRecipe(id.value, input) : await createRecipe(input)
    message.value = { variant: 'success', text: t('recipes.editor.saved') }
    if (!id.value) await router.replace({ name: 'recipe-edit', params: { id: r.recipe_id } })
  } catch (err) {
    errorField.value = detailString(err, 'field') ?? ''
    message.value = { variant: 'danger', text: (err as Error).message }
  } finally {
    saving.value = false
  }
}

async function remove() {
  try {
    await deleteRecipe(id.value)
    await router.replace({ name: 'recipes' })
  } catch (err) {
    message.value = { variant: 'danger', text: (err as Error).message }
  }
}

const invalid = (field: string) => errorField.value === field
</script>

<template>
  <section class="row justify-content-center">
    <div class="col-12 col-xl-10">
      <RouterLink :to="{ name: 'recipes' }" class="small text-decoration-none">
        <i class="bi bi-arrow-left me-1" aria-hidden="true" />{{ t('recipes.editor.back') }}
      </RouterLink>
      <h1 class="h3 mt-2 mb-3">
        {{ id ? t('recipes.editor.titleEdit') : t('recipes.editor.titleNew') }}
      </h1>

      <BAlert v-if="message" :model-value="true" :variant="message.variant" data-test="message">{{
        message.text
      }}</BAlert>
      <LoadingBlock v-if="loading" />

      <form v-else novalidate @submit.prevent="save">
        <div class="card shadow-sm mb-4">
          <div class="card-body row g-3">
            <div class="col-md-6">
              <label class="form-label small" for="r-name">{{ t('recipes.editor.name') }}</label>
              <input
                id="r-name"
                v-model="form.name"
                class="form-control"
                :class="{ 'is-invalid': invalid('name') }"
                :placeholder="t('recipes.editor.namePlaceholder')"
                data-test="r-name"
              />
            </div>
            <div class="col-6 col-md-3">
              <label class="form-label small" for="r-price">{{
                t('recipes.editor.menuGross')
              }}</label>
              <input
                id="r-price"
                v-model="form.menu_price_gross"
                inputmode="decimal"
                class="form-control text-end"
                :class="{ 'is-invalid': invalid('menu_price_gross') }"
                data-test="r-price"
              />
            </div>
            <div class="col-6 col-md-3">
              <label class="form-label small" for="r-vat">{{ t('recipes.editor.vat') }}</label>
              <input
                id="r-vat"
                v-model="form.vat_rate"
                inputmode="decimal"
                class="form-control text-end"
                :class="{ 'is-invalid': invalid('vat_rate') }"
              />
            </div>
          </div>
        </div>

        <div class="card shadow-sm mb-4">
          <div class="card-header bg-body fw-semibold">{{ t('recipes.editor.ingredients') }}</div>
          <p v-if="!ingredients.length" class="small text-body-secondary m-3">
            {{ t('recipes.editor.noIngredients') }}
          </p>
          <div class="table-responsive">
            <table class="table table-sm align-middle mb-0" data-test="rows">
              <thead class="table-light small">
                <tr>
                  <th>{{ t('recipes.editor.ingredient') }}</th>
                  <th class="text-end">{{ t('recipes.editor.qty') }}</th>
                  <th>{{ t('recipes.editor.unit') }}</th>
                  <th class="text-end" :title="t('recipes.editor.yieldHelp')">
                    {{ t('recipes.editor.yield') }}
                  </th>
                  <th class="text-end">{{ t('recipes.editor.unitCost') }}</th>
                  <th class="text-end">{{ t('recipes.editor.cost') }}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                <tr v-for="(row, i) in form.rows" :key="i" :data-test="`row-${i}`">
                  <td>
                    <select
                      v-model="row.ingredient_id"
                      class="form-select form-select-sm"
                      :class="{ 'is-invalid': invalid(`ingredients[${i}].ingredient_id`) }"
                      data-test="row-ingredient"
                      @change="onIngredient(row)"
                    >
                      <option value="">{{ t('recipes.editor.choose') }}</option>
                      <option
                        v-for="ing in ingredients"
                        :key="ing.ingredient_id"
                        :value="ing.ingredient_id"
                      >
                        {{ ing.name }}
                      </option>
                    </select>
                  </td>
                  <td>
                    <input
                      v-model="row.qty"
                      inputmode="decimal"
                      class="form-control form-control-sm text-end qty"
                      :class="{ 'is-invalid': invalid(`ingredients[${i}].qty`) }"
                      data-test="row-qty"
                    />
                  </td>
                  <td>
                    <select
                      v-model="row.unit"
                      class="form-select form-select-sm unit"
                      :class="{ 'is-invalid': invalid(`ingredients[${i}].unit`) }"
                      data-test="row-unit"
                    >
                      <option
                        v-for="u in UNITS[breakdown[i]?.ing?.canonical_unit ?? 'kg']"
                        :key="u"
                        :value="u"
                      >
                        {{ u }}
                      </option>
                    </select>
                  </td>
                  <td>
                    <input
                      v-model="row.yield_pct"
                      inputmode="decimal"
                      class="form-control form-control-sm text-end yield"
                      :class="{ 'is-invalid': invalid(`ingredients[${i}].yield_pct`) }"
                    />
                  </td>
                  <td class="text-end tabular-nums small text-nowrap">
                    <template v-if="breakdown[i]?.ing?.latest_unit_cost">
                      {{
                        formatUnitPrice(
                          breakdown[i]!.ing!.latest_unit_cost!,
                          'MDL',
                          breakdown[i]!.ing!.canonical_unit,
                        )
                      }}
                    </template>
                    <span v-else-if="breakdown[i]?.ing" class="text-warning-emphasis">{{
                      t('recipes.editor.noCost')
                    }}</span>
                  </td>
                  <td class="text-end tabular-nums" :data-test="`row-cost-${i}`">
                    {{
                      breakdown[i]?.cost != null ? formatAmount(String(breakdown[i]!.cost)) : '—'
                    }}
                  </td>
                  <td class="text-end">
                    <BButton
                      size="sm"
                      variant="link"
                      class="link-danger p-1"
                      :aria-label="t('recipes.editor.remove')"
                      @click="form.rows.splice(i, 1)"
                    >
                      <i class="bi bi-x-lg" aria-hidden="true" />
                    </BButton>
                  </td>
                </tr>
              </tbody>
              <tfoot class="small">
                <tr>
                  <td colspan="7">
                    <BButton
                      size="sm"
                      variant="link"
                      :disabled="!ingredients.length"
                      data-test="add-row"
                      @click="addRow"
                    >
                      <i class="bi bi-plus-lg me-1" aria-hidden="true" />{{
                        t('recipes.editor.addRow')
                      }}
                    </BButton>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
          <div
            class="card-footer bg-body d-flex flex-wrap justify-content-end align-items-center gap-4"
          >
            <span class="small text-body-secondary"
              >{{ t('recipes.editor.menuNet') }}:
              <strong class="tabular-nums">{{
                menuNet > 0 ? formatMoney(String(menuNet), 'MDL') : '—'
              }}</strong></span
            >
            <span
              >{{ t('recipes.editor.total') }}:
              <strong class="tabular-nums" data-test="portion-cost">{{
                formatMoney(String(portionCost), 'MDL')
              }}</strong></span
            >
            <span>{{ t('recipes.editor.foodCost') }}: <FoodCostBadge :pct="foodCostPct" /></span>
          </div>
        </div>

        <div class="d-flex flex-wrap gap-2 justify-content-between mb-5">
          <span>
            <template v-if="id && confirmDelete">
              <span class="small me-2">{{ t('recipes.editor.deleteConfirm') }}</span>
              <BButton size="sm" variant="danger" class="me-1" @click="remove">{{
                t('recipes.editor.yes')
              }}</BButton>
              <BButton size="sm" variant="link" @click="confirmDelete = false">{{
                t('recipes.editor.no')
              }}</BButton>
            </template>
            <BButton
              v-else-if="id"
              size="sm"
              variant="outline-danger"
              @click="confirmDelete = true"
              >{{ t('recipes.editor.delete') }}</BButton
            >
          </span>
          <BButton type="submit" variant="primary" :disabled="saving" data-test="save">
            <BSpinner v-if="saving" small class="me-1" />{{ t('recipes.editor.save') }}
          </BButton>
        </div>
      </form>
    </div>
  </section>
</template>

<style scoped>
.qty {
  width: 6rem;
}
.unit {
  width: 5rem;
}
.yield {
  width: 4.5rem;
}
</style>
