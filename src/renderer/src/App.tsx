import { FluentProvider, Toaster } from '@fluentui/react-components'
import { useLayoutEffect, useState } from 'react'
import { AuthGate } from './auth/AuthGate'
import { BusinessGate } from './auth/BusinessGate'
import { useSystemDark } from './hooks/useSystemDark'
import { AppShell } from './shell/AppShell'
import type { Route } from './shell/routes'
import { darkTheme, lightTheme } from './theme'
import { TOASTER_ID } from './toaster'
import { applyWin11Vars } from './win11'

export function App() {
  const dark = useSystemDark()
  // Au-dessus d'AuthGate : après reconnexion, le gérant retrouve la même page.
  const [route, setRoute] = useState<Route>({ page: 'dashboard' })
  // Sur la racine du document : aussi valables dans les dialogues et menus (rendus hors de l'arbre).
  useLayoutEffect(() => applyWin11Vars(document.documentElement, dark), [dark])
  return (
    <FluentProvider theme={dark ? darkTheme : lightTheme} style={{ background: 'transparent', height: '100%' }}>
      <AuthGate>
        <BusinessGate>
          <AppShell route={route} onNavigate={setRoute} />
        </BusinessGate>
      </AuthGate>
      <Toaster toasterId={TOASTER_ID} position="bottom-end" />
    </FluentProvider>
  )
}
