import type { ReactNode } from 'react'
import { useUiSettings } from '../hooks/useUiSettings'
import { BusinessScreen } from './BusinessScreen'

/** Demande le nom et la devise du commerce tant qu'ils manquent, même après une fermeture au milieu. */
export function BusinessGate(props: { children: ReactNode }) {
  const settings = useUiSettings()
  if (!settings) return null
  if (settings.businessName === '' || settings.currency === '') return <BusinessScreen />
  return <>{props.children}</>
}
