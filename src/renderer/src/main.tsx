import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { realApi } from './api'
import { registerAptos } from './aptos'
import './fonts.css'
import './global.css'

registerAptos(() => realApi.app.fonts())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
