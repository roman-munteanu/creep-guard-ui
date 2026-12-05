import { reactive, ref } from 'vue'
import { ApiError } from '@/api/client'
import { detailString } from '@/api/errors'
import { useAuthStore } from '@/stores/auth'
import type { SettingsPatch } from '@/types/api'

/** Form state for tenant settings, initialised from the auth store, with per-field API errors. */
export function useSettingsForm() {
  const auth = useAuthStore()
  const tenant = auth.tenant

  const form = reactive({
    businessName: tenant?.business_name ?? '',
    currency: tenant?.currency ?? 'MDL',
    threshold: tenant?.alert_threshold_pct ?? '3',
    emailAlertsEnabled: tenant?.email_alerts_enabled ?? true,
    trackPackShrink: tenant?.track_pack_shrink ?? true,
    foodCostTarget: tenant?.food_cost_target_pct ?? '30',
    foodCostMax: tenant?.food_cost_max_pct ?? '35',
    alertEmail: tenant?.alert_email ?? auth.user?.email ?? '',
  })
  const fieldErrors = ref<Record<string, string>>({})
  const saving = ref(false)

  /** Saves the patch; returns true on success, false on a field error, throws otherwise. */
  async function save(patch: SettingsPatch): Promise<boolean> {
    saving.value = true
    fieldErrors.value = {}
    try {
      await auth.updateSettings(patch)
      return true
    } catch (err) {
      const field = detailString(err, 'field')
      if (err instanceof ApiError && err.code === 'validation_error' && field) {
        fieldErrors.value = { [field]: err.message }
        return false
      }
      throw err
    } finally {
      saving.value = false
    }
  }

  return { form, fieldErrors, saving, save }
}
