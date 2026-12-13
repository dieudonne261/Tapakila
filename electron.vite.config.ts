import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'

// Sans champ "type" dans package.json, electron-vite produit main et preload en CommonJS :
// le preload doit l'être, car la sandbox est active.
export default defineConfig({
  main: {},
  preload: {},
  renderer: {
    plugins: [react()]
  }
})
