/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** URL base da API do SISLAR, ex.: https://api-sislar.onrender.com */
  readonly VITE_API_URL?: string
}
interface ImportMeta {
  readonly env: ImportMetaEnv
}
