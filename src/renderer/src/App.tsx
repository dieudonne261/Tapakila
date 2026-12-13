import { FluentProvider, Toaster } from '@fluentui/react-components'
import { useState } from 'react'
import { AuthGate } from './auth/AuthGate'
import { useSystemDark } from './hooks/useSystemDark'
import { AppShell } from './shell/AppShell'
import type { PageId } from './shell/NavMenu'
import { darkTheme, lightTheme } from './theme'
import { TOASTER_ID } from './toaster'

export function App() {
  const dark = useSystemDark()
  // Au-dessus d'AuthGate : après reconnexion, le gérant retrouve la même page.
  const [page, setPage] = useState<PageId>('dashboard')
  return (
    <FluentProvider theme={dark ? darkTheme : lightTheme} style={{ background: 'transparent', height: '100%' }}>
      <AuthGate>
        <AppShell page={page} onNavigate={setPage} />
      </AuthGate>
      <Toaster toasterId={TOASTER_ID} position="bottom-end" />
    </FluentProvider>
  )
}
