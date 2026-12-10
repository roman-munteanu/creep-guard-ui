import { createI18n } from 'vue-i18n'
import en from './locales/en.json'
import ro from './locales/ro.json'
import ru from './locales/ru.json'

// Step 9: English, Romanian, Russian. Every user-visible string goes through t('…').

export type MessageSchema = typeof en

export const SUPPORTED_LOCALES = ['en', 'ro', 'ru'] as const
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number]

/** Names shown in the language switcher (each in its own language). */
export const LOCALE_NAMES: Record<SupportedLocale, string> = {
  en: 'English',
  ro: 'Română',
  ru: 'Русский',
}

/** The user's explicit choice (switcher); without it the browser language is used. */
const STORAGE_KEY = 'cg_locale'

export function isSupported(l: unknown): l is SupportedLocale {
  return typeof l === 'string' && (SUPPORTED_LOCALES as readonly string[]).includes(l)
}

function stored(): SupportedLocale | null {
  try {
    const l = localStorage.getItem(STORAGE_KEY)
    return isSupported(l) ? l : null
  } catch {
    return null
  }
}

/**
 * `?lang=ro` from links on gemheap.com/creepguard/ro: counts as an explicit choice (so it is
 * also saved to the account after login) and is removed from the address bar.
 */
function fromUrl(): SupportedLocale | null {
  if (typeof window === 'undefined') return null
  const url = new URL(window.location.href)
  const l = url.searchParams.get('lang')
  if (!isSupported(l)) return null
  try {
    localStorage.setItem(STORAGE_KEY, l)
  } catch {
    /* private mode */
  }
  url.searchParams.delete('lang')
  window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
  return l
}

/** First supported browser language ("ro-MD" → "ro"), or English. */
export function browserLocale(): SupportedLocale {
  const langs =
    typeof navigator !== 'undefined' ? (navigator.languages ?? [navigator.language]) : []
  for (const tag of langs) {
    const l = tag?.toLowerCase().split('-')[0]
    if (isSupported(l)) return l
  }
  return 'en'
}

/** CLDR plural forms "one | few | many" (vue-i18n's default rule is English-only). */
function slavic(choice: number): number {
  const n = Math.abs(choice)
  if (n % 10 === 1 && n % 100 !== 11) return 0
  if (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)) return 1
  return 2
}
function romanian(choice: number): number {
  const n = Math.abs(choice)
  if (n === 1) return 0
  if (n === 0 || (n % 100 >= 1 && n % 100 <= 19)) return 1
  return 2
}

const i18n = createI18n<[MessageSchema], SupportedLocale, false>({
  legacy: false,
  locale: fromUrl() ?? stored() ?? browserLocale(),
  fallbackLocale: 'en',
  messages: { en, ro, ru },
  pluralRules: { ru: slavic, ro: romanian },
})

export function currentLocale(): SupportedLocale {
  return i18n.global.locale.value
}

export function hasExplicitLocale(): boolean {
  return stored() !== null
}

/** Switches the UI language; `remember` stores it as the user's explicit choice. */
export function setLocale(l: SupportedLocale, remember = false): void {
  i18n.global.locale.value = l
  if (typeof document !== 'undefined') document.documentElement.lang = l
  if (remember) {
    try {
      localStorage.setItem(STORAGE_KEY, l)
    } catch {
      /* private mode: the choice lasts for this page load */
    }
  }
}

if (typeof document !== 'undefined') document.documentElement.lang = currentLocale()

export default i18n
