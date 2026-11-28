/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** API prefix, same origin. Default "/api". */
  readonly VITE_API_BASE?: string
  /** Canonical app URL. Optional in the MVP (window.location.origin is used). */
  readonly VITE_APP_URL?: string
  /** Fallback locale. MVP: "en" only. */
  readonly VITE_DEFAULT_LOCALE?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
