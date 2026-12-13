import type { MikroApi } from '../../shared/api'

declare global {
  interface Window {
    mikro: MikroApi
  }
}

/** API du processus principal, exposée par le preload. */
export const api: MikroApi = window.mikro
