import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'

const PROD_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'", // Griffel (moteur CSS de Fluent) insère des balises <style>
  "img-src 'self' data:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  'frame-src blob:', // aperçu avant impression (PDF en mémoire)
  "base-uri 'none'",
  "form-action 'none'"
].join('; ')

// En dev seulement : préambule React Refresh (script en ligne) et websocket HMR de Vite.
const DEV_CSP = PROD_CSP.replace("script-src 'self'", "script-src 'self' 'unsafe-inline'").replace(
  "connect-src 'self'",
  "connect-src 'self' ws://localhost:*"
)

function cspPlugin(): Plugin {
  let csp = PROD_CSP
  return {
    name: 'tapakila-csp',
    configResolved(config) {
      csp = config.command === 'serve' ? DEV_CSP : PROD_CSP
    },
    transformIndexHtml() {
      return [
        { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: csp }, injectTo: 'head-prepend' }
      ]
    }
  }
}

/** Version distribuée : Aptos, police de Microsoft, n'y entre pas même si elle est présente sur ce poste. */
function withoutAptos(): Plugin {
  return {
    name: 'tapakila-sans-aptos',
    enforce: 'pre',
    transform(code, id) {
      if (!/[\\/]src[\\/]aptos\.ts$/.test(id)) return undefined
      const without = code.replace(/import\.meta\.glob<string>\([^)]*\)/, '{}')
      if (without === code) throw new Error("aptos.ts a changé : l'exclusion d'Aptos est à revoir")
      return { code: without, map: null }
    }
  }
}

// Sans champ "type" dans package.json, electron-vite produit main et preload en CommonJS :
// le preload doit l'être, car la sandbox est active.
export default defineConfig(({ mode }) => ({
  main: {},
  preload: {},
  renderer: {
    plugins: [react(), cspPlugin(), ...(mode === 'distribution' ? [withoutAptos()] : [])]
  }
}))
