<script setup lang="ts">
import { BAlert, BButton, BSpinner } from 'bootstrap-vue-next'
import { computed, onMounted, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { createIngredient, listIngredients, listSkus, updateSku } from '@/api/catalog'
import { detailString } from '@/api/errors'
import type { Ingredient, VendorSku } from '@/types/domain'
import { formatUnitPrice } from '@/utils/format'
import { rankIngredients } from '@/utils/match'
import LoadingBlock from '@/components/common/LoadingBlock.vue'

// Inbox of supplier items without an ingredient. Linking is done once per item.
const { t, d } = useI18n()

const skus = ref<VendorSku[]>([])
const ingredients = ref<Ingredient[]>([])
const loading = ref(true)
const error = ref('')
const success = ref('')
const open = ref<string | null>(null)
const saving = ref(false)
const fieldError = ref<{ field: string; message: string } | null>(null)

const form = reactive({
  mode: 'existing' as 'existing' | 'new',
  ingredientId: '',
  newName: '',
  unit: 'kg' as Ingredient['canonical_unit'],
  pack: '',
})

const keyOf = (s: VendorSku) => `${s.vendor_slug}/${s.sku_key}`
const openSku = computed(() => skus.value.find((s) => keyOf(s) === open.value))

async function load() {
  loading.value = true
  try {
    const [s, i] = await Promise.all([listSkus({ unmapped: true }), listIngredients()])
    skus.value = s.items
    ingredients.value = i.items
  } catch (err) {
    error.value = (err as Error).message
  } finally {
    loading.value = false
  }
}
onMounted(load)

const suggestions = computed(() =>
  openSku.value ? rankIngredients(openSku.value, ingredients.value) : [],
)

function start(s: VendorSku) {
  open.value = keyOf(s)
  fieldError.value = null
  success.value = ''
  const best = rankIngredients(s, ingredients.value)[0]
  Object.assign(form, {
    mode: best && best.score > 0 ? 'existing' : 'new',
    ingredientId: best && best.score > 0 ? best.ingredient.ingredient_id : '',
    newName: s.suggested_ingredient_name ?? s.raw_desc,
    unit: s.latest_norm_unit ?? 'kg',
    pack: '',
  })
}

async function save(s: VendorSku) {
  saving.value = true
  fieldError.value = null
  try {
    let ingredient: Ingredient | undefined
    if (form.mode === 'new') {
      ingredient = await createIngredient(form.newName, form.unit)
      ingredients.value = [...ingredients.value, ingredient]
    } else {
      ingredient = ingredients.value.find((i) => i.ingredient_id === form.ingredientId)
    }
    if (!ingredient) {
      fieldError.value = { field: 'ingredient_id', message: t('unmapped.choose') }
      return
    }
    await updateSku(s, {
      ingredient_id: ingredient.ingredient_id,
      ...(form.pack ? { pack_size: form.pack } : {}),
    })
    skus.value = skus.value.filter((x) => keyOf(x) !== keyOf(s))
    success.value = t('unmapped.saved', { item: s.raw_desc, ingredient: ingredient.name })
    open.value = null
  } catch (err) {
    fieldError.value = { field: detailString(err, 'field') ?? '', message: (err as Error).message }
  } finally {
    saving.value = false
  }
}

const day = (s?: string) => (s ? d(new Date(`${s}T00:00:00`)) : '')
</script>

<template>
  <section>
    <h1 class="h3 mb-1">{{ t('unmapped.title') }}</h1>
    <p class="text-body-secondary small">{{ t('unmapped.subtitle') }}</p>

    <BAlert v-if="error" :model-value="true" variant="danger">{{ error }}</BAlert>
    <BAlert v-if="success" :model-value="true" variant="success" data-test="success">{{
      success
    }}</BAlert>

    <LoadingBlock v-if="loading" />
    <p
      v-else-if="!skus.length && !error"
      class="text-center text-body-secondary py-5"
      data-test="empty"
    >
      <i class="bi bi-check2-circle me-1" aria-hidden="true" />{{ t('unmapped.empty') }}
    </p>

    <ul v-else class="list-group shadow-sm" data-test="unmapped-list">
      <li v-for="s in skus" :key="keyOf(s)" class="list-group-item" :data-test="`sku-${s.sku_key}`">
        <div class="d-flex flex-wrap align-items-center gap-2">
          <div class="me-auto">
            <div class="fw-semibold">{{ s.raw_desc }}</div>
            <div class="small text-body-secondary">
              {{ s.vendor_name }}<span v-if="s.vendor_sku"> · {{ s.vendor_sku }}</span> ·
              {{ t('unmapped.purchases') }}: {{ s.purchase_count }} · {{ day(s.latest_date) }}
            </div>
          </div>
          <span class="tabular-nums small">
            {{
              s.latest_norm_price && s.latest_norm_unit
                ? formatUnitPrice(s.latest_norm_price, s.currency ?? '', s.latest_norm_unit)
                : ''
            }}
          </span>
          <BButton
            v-if="open !== keyOf(s)"
            size="sm"
            variant="outline-primary"
            data-test="map"
            @click="start(s)"
          >
            <i class="bi bi-link-45deg me-1" aria-hidden="true" />{{ t('unmapped.map') }}
          </BButton>
        </div>

        <form
          v-if="open === keyOf(s)"
          class="border-top mt-3 pt-3"
          novalidate
          data-test="map-form"
          @submit.prevent="save(s)"
        >
          <div class="d-flex gap-3 mb-2 small">
            <div class="form-check">
              <input
                :id="`m-existing-${s.sku_key}`"
                v-model="form.mode"
                class="form-check-input"
                type="radio"
                value="existing"
                :disabled="!ingredients.length"
              />
              <label class="form-check-label" :for="`m-existing-${s.sku_key}`">{{
                t('unmapped.ingredient')
              }}</label>
            </div>
            <div class="form-check">
              <input
                :id="`m-new-${s.sku_key}`"
                v-model="form.mode"
                class="form-check-input"
                type="radio"
                value="new"
                data-test="mode-new"
              />
              <label class="form-check-label" :for="`m-new-${s.sku_key}`">{{
                t('unmapped.createNew')
              }}</label>
            </div>
          </div>
          <div class="row g-2">
            <div v-if="form.mode === 'existing'" class="col-md-6">
              <select
                v-model="form.ingredientId"
                class="form-select form-select-sm"
                :class="{ 'is-invalid': fieldError?.field === 'ingredient_id' }"
                data-test="ingredient-select"
              >
                <option value="">{{ t('unmapped.choose') }}</option>
                <option
                  v-for="sg in suggestions"
                  :key="sg.ingredient.ingredient_id"
                  :value="sg.ingredient.ingredient_id"
                >
                  {{ sg.ingredient.name }} ({{ sg.ingredient.canonical_unit }}){{
                    sg.score > 0 ? ` · ${t('unmapped.suggested')}` : ''
                  }}
                </option>
              </select>
            </div>
            <template v-else>
              <div class="col-md-5">
                <input
                  v-model="form.newName"
                  class="form-control form-control-sm"
                  :placeholder="t('unmapped.newName')"
                  :class="{ 'is-invalid': fieldError?.field === 'name' }"
                  data-test="new-name"
                />
              </div>
              <div class="col-md-2">
                <select
                  v-model="form.unit"
                  class="form-select form-select-sm"
                  :aria-label="t('unmapped.unit')"
                  data-test="new-unit"
                >
                  <option value="kg">kg</option>
                  <option value="L">L</option>
                  <option value="pcs">pcs</option>
                </select>
              </div>
            </template>
            <div class="col-md-3">
              <input
                v-model="form.pack"
                class="form-control form-control-sm"
                :placeholder="t('unmapped.packSize')"
                :title="t('unmapped.packHelp')"
                :class="{ 'is-invalid': fieldError?.field === 'pack_size' }"
              />
            </div>
          </div>
          <p v-if="fieldError" class="small text-danger mt-2 mb-0" data-test="map-error">
            {{ fieldError.message }}
          </p>
          <div class="d-flex justify-content-end gap-2 mt-2">
            <BButton size="sm" variant="link" @click="open = null">{{
              t('unmapped.cancel')
            }}</BButton>
            <BButton
              size="sm"
              type="submit"
              variant="primary"
              :disabled="saving"
              data-test="map-save"
            >
              <BSpinner v-if="saving" small class="me-1" />{{ t('unmapped.save') }}
            </BButton>
          </div>
        </form>
      </li>
    </ul>
  </section>
</template>
