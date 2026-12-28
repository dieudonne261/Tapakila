import { FluentProvider, Toaster } from '@fluentui/react-components'
import { useLayoutEffect, useState } from 'react'
import { StartGate } from './start/StartGate'
import { useSystemDark } from './hooks/useSystemDark'
import { useDialogMotion } from './motion/useDialogMotion'
import { AppShell } from './shell/AppShell'
import type { Route } from './shell/routes'
import { darkTheme, lightTheme } from './theme'
import { TOASTER_ID } from './toaster'
import { applyWin11Vars } from './win11'

export function App() {
  const dark = useSystemDark()
  useDialogMotion()
  // Au-dessus de StartGate : après reconnexion, le gérant retrouve la même page.
  const [route, setRoute] = useState<Route>({ page: 'dashboard' })
  // Sur la racine du document : aussi valables dans les dialogues et menus (rendus hors de l'arbre).
  useLayoutEffect(() => applyWin11Vars(document.documentElement, dark), [dark])
  return (
    <FluentProvider theme={dark ? darkTheme : lightTheme} style={{ background: 'transparent', height: '100%' }}>
      <StartGate>
        <AppShell route={route} onNavigate={setRoute} />
      </StartGate>
      <Toaster toasterId={TOASTER_ID} position="bottom-end" />
    </FluentProvider>
  )
}
