/// <reference types="astro/client" />

interface ImportMetaEnv {
  /** Base URL of the Hapag API, e.g. http://localhost:8000/api. Required for live data. */
  readonly PUBLIC_API_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
