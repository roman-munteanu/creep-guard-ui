import { createI18n } from 'vue-i18n'
import en from './locales/en.json'

// MVP: English only. Every user-visible string still goes through t('…') so that Step 9
// only has to add ro.json / ru.json and a language switcher.

export type MessageSchema = typeof en

export const SUPPORTED_LOCALES = ['en'] as const
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number]

const i18n = createI18n<[MessageSchema], SupportedLocale>({
  legacy: false,
  locale: 'en',
  fallbackLocale: 'en',
  messages: { en },
})

export default i18n
