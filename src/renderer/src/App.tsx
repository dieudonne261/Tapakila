import { FluentProvider } from '@fluentui/react-components'
import { useState } from 'react'
import { useSystemDark } from './hooks/useSystemDark'
import { AppShell } from './shell/AppShell'
import type { PageId } from './shell/NavMenu'
import { darkTheme, lightTheme } from './theme'

export function App() {
  const dark = useSystemDark()
  const [page, setPage] = useState<PageId>('dashboard')
  return (
    <FluentProvider theme={dark ? darkTheme : lightTheme} style={{ background: 'transparent', height: '100%' }}>
      <AppShell page={page} onNavigate={setPage} />
    </FluentProvider>
  )
}
