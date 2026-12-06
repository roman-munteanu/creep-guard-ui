<script setup lang="ts">
import { BAlert, BButton, BSpinner } from 'bootstrap-vue-next'
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { detailNumber, errorCode } from '@/api/errors'
import { afterLoginLocation, safeRedirect } from '@/router/guards'
import { useAuthStore } from '@/stores/auth'
import { LINKS } from '@/utils/links'

// Unified email-code login: the same screen signs up new users and logs in existing ones.
const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const step = ref<'email' | 'code'>('email')
const email = ref('')
const code = ref('')
const loading = ref(false)
const error = ref('')
const codeMinutes = ref(10)
const cooldown = ref(0)
const codeInput = ref<HTMLInputElement | null>(null)
let timer: ReturnType<typeof setInterval> | undefined

const redirect = computed(() => safeRedirect(route.query.redirect))
const canSubmitCode = computed(() => /^\d{6}$/.test(code.value) && !loading.value)

function startCooldown(seconds: number) {
  cooldown.value = seconds
  if (timer) clearInterval(timer)
  timer = setInterval(() => {
    cooldown.value = Math.max(0, cooldown.value - 1)
    if (cooldown.value === 0 && timer) clearInterval(timer)
  }, 1000)
}

onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
})

function messageFor(err: unknown): string {
  const code = errorCode(err)
  switch (code) {
    case 'rate_limited':
      return t('auth.errors.rate_limited', {
        seconds: detailNumber(err, 'retry_after_seconds') ?? 60,
      })
    case 'invalid_code':
      return t('auth.errors.invalid_code', {
        remaining: detailNumber(err, 'remaining_attempts') ?? 0,
      })
    case 'invalid_email':
    case 'code_expired':
    case 'too_many_attempts':
    case 'network_error':
      return t(`auth.errors.${code}`)
    default:
      return t('auth.errors.unknown')
  }
}

async function sendCode() {
  if (loading.value) return
  loading.value = true
  error.value = ''
  try {
    const res = await auth.requestCode(email.value)
    codeMinutes.value = Math.round(res.expires_in_seconds / 60)
    startCooldown(res.resend_after_seconds)
    code.value = ''
    step.value = 'code'
    await nextTick()
    codeInput.value?.focus()
  } catch (err) {
    error.value = messageFor(err)
    const retry = detailNumber(err, 'retry_after_seconds')
    if (retry) startCooldown(retry)
  } finally {
    loading.value = false
  }
}

async function submitCode() {
  if (!canSubmitCode.value) return
  loading.value = true
  error.value = ''
  try {
    await auth.verifyCode(email.value, code.value)
    await router.replace(afterLoginLocation(redirect.value, auth.needsOnboarding))
  } catch (err) {
    error.value = messageFor(err)
    code.value = ''
    codeInput.value?.focus()
  } finally {
    loading.value = false
  }
}

function onCodeInput(event: Event) {
  code.value = (event.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, 6)
  if (code.value.length === 6) void submitCode()
}

function changeEmail() {
  step.value = 'email'
  code.value = ''
  error.value = ''
}
</script>

<template>
  <div class="row justify-content-center">
    <div class="col-12 col-sm-10 col-md-7 col-lg-5">
      <div class="card shadow-sm">
        <div class="card-body p-4">
          <BAlert
            v-if="route.query.deleted === '1'"
            :model-value="true"
            variant="success"
            class="small"
            data-test="deleted-notice"
          >
            {{ t('auth.deleted') }}
          </BAlert>
          <BAlert v-if="auth.error" :model-value="true" variant="warning" class="small">
            {{ t('auth.apiUnreachable', { message: auth.error.message }) }}
          </BAlert>

          <form v-if="step === 'email'" novalidate @submit.prevent="sendCode">
            <h1 class="h4 mb-2">{{ t('auth.title') }}</h1>
            <p class="text-body-secondary mb-4">{{ t('auth.subtitle') }}</p>

            <label for="login-email" class="form-label">{{ t('auth.email') }}</label>
            <input
              id="login-email"
              v-model.trim="email"
              type="email"
              class="form-control form-control-lg"
              :class="{ 'is-invalid': error }"
              :placeholder="t('auth.emailPlaceholder')"
              autocomplete="email"
              autofocus
              required
              data-test="email"
            />
            <div v-if="error" class="invalid-feedback d-block" data-test="error">{{ error }}</div>

            <BButton
              type="submit"
              variant="primary"
              size="lg"
              class="w-100 mt-4"
              :disabled="loading || !email || cooldown > 0"
              data-test="send-code"
            >
              <BSpinner v-if="loading" small class="me-2" />
              {{ cooldown > 0 ? t('auth.resendIn', { seconds: cooldown }) : t('auth.sendCode') }}
            </BButton>
            <p class="small text-body-secondary mt-3 mb-0">{{ t('auth.newAccountNote') }}</p>
            <i18n-t keypath="auth.consent" tag="p" class="small text-body-secondary mt-2 mb-0">
              <template #terms>
                <a :href="LINKS.terms" target="_blank" rel="noopener">{{ t('footer.terms') }}</a>
              </template>
              <template #privacy>
                <a :href="LINKS.privacy" target="_blank" rel="noopener">{{
                  t('footer.privacy')
                }}</a>
              </template>
            </i18n-t>
          </form>

          <form v-else novalidate @submit.prevent="submitCode">
            <h1 class="h4 mb-2">{{ t('auth.codeTitle') }}</h1>
            <p class="text-body-secondary mb-4">
              {{ t('auth.codeSentTo', { email, minutes: codeMinutes }) }}
            </p>

            <label for="login-code" class="form-label">{{ t('auth.code') }}</label>
            <input
              id="login-code"
              ref="codeInput"
              :value="code"
              type="text"
              inputmode="numeric"
              autocomplete="one-time-code"
              maxlength="6"
              class="form-control form-control-lg text-center fs-3 font-monospace code-input"
              :class="{ 'is-invalid': error }"
              placeholder="••••••"
              data-test="code"
              @input="onCodeInput"
            />
            <div v-if="error" class="invalid-feedback d-block" data-test="error">{{ error }}</div>

            <BButton
              type="submit"
              variant="primary"
              size="lg"
              class="w-100 mt-4"
              :disabled="!canSubmitCode"
              data-test="verify"
            >
              <BSpinner v-if="loading" small class="me-2" />{{ t('auth.verify') }}
            </BButton>

            <div class="d-flex flex-wrap justify-content-between gap-2 mt-3 small">
              <button type="button" class="btn btn-link btn-sm p-0" @click="changeEmail">
                {{ t('auth.changeEmail') }}
              </button>
              <button
                type="button"
                class="btn btn-link btn-sm p-0"
                :disabled="cooldown > 0 || loading"
                data-test="resend"
                @click="sendCode"
              >
                {{ cooldown > 0 ? t('auth.resendIn', { seconds: cooldown }) : t('auth.resend') }}
              </button>
            </div>
            <p class="small text-body-secondary mt-3 mb-0">{{ t('auth.checkSpam') }}</p>
          </form>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.code-input {
  letter-spacing: 0.5em;
}
</style>
