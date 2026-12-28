import { useSyncExternalStore } from 'react'
import type { MikroApi } from '../../shared/api'
import type { ShopApi } from './demo/shop'

declare global {
  interface Window {
    mikro: MikroApi
  }
}

/** API du processus principal, exposée par le preload. */
export const realApi: MikroApi = window.mikro

let source: MikroApi = realApi
const watchers = new Set<() => void>()

/** Boutique d'exemple en place des vraies données ; voir demo/session.ts, seul à s'en servir. */
export function replaceWithShop(shop: ShopApi | null): void {
  source = shop ? { ...realApi, ...shop, on: { ...realApi.on, ...shop.on } } : realApi
  for (const watcher of watchers) watcher()
}
export const inDemo = (): boolean => source !== realApi
/** L'écran montre-t-il la boutique d'exemple ? */
export const useDemo = (): boolean =>
  useSyncExternalStore((watcher) => {
    watchers.add(watcher)
    return () => watchers.delete(watcher)
  }, inDemo)

/**
 * API employée par toute l'interface. Pendant une visite avec données d'exemple, les routeurs, les ventes et la caisse
 * viennent de la boutique d'exemple ; le compte, les réglages et les mises à jour restent les vrais.
 */
export const api: MikroApi = new Proxy({} as MikroApi, { get: (_target, group) => Reflect.get(source, group) })
