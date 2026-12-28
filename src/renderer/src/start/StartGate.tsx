import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import type { AuthState } from '../../../shared/api'
import { api } from '../api'
import { useUiSettings } from '../hooks/useUiSettings'
import { BusinessScreen } from './BusinessScreen'
import { LoginScreen } from './LoginScreen'
import { morph } from './morph'
import { morphBetween, phaseOf, type Phase } from './phase'
import { SetupScreen } from './SetupScreen'
import { StartLayout } from './StartLayout'

/** Le film seul, plein cadre : assez long au premier lancement pour être vu, bref ensuite. */
const OPENING_MS = { setup: 1300, business: 1300, login: 350, app: 0 } as const satisfies Record<Phase, number>

const Farewell = createContext<() => void>(() => undefined)
/** Referme l'application sur le film, avant qu'elle ne se ferme pour de bon (réinitialisation). */
export const useFarewell = (): (() => void) => useContext(Farewell)

/** Premier lancement, connexion ou application ; chaque passage de l'un à l'autre est un morphing. */
export function StartGate(props: { children: ReactNode }) {
  const [auth, setAuth] = useState<AuthState | null>(null)
  const settings = useUiSettings()
  const phase = phaseOf(auth, settings)
  // `opening` : film plein cadre. L'écran montré suit `phase`, en morphing.
  const [shown, setShown] = useState<Phase | 'opening'>('opening')
  const [leaving, setLeaving] = useState(false)

  useEffect(() => {
    let alive = true
    void api.auth.state().then((res) => {
      if (alive && res.ok) setAuth(res.value)
    })
    const unsubscribe = api.on.authLocked((locked) => setAuth(locked))
    return () => {
      alive = false
      unsubscribe()
    }
  }, [])

  const wanted = leaving ? 'opening' : phase
  useEffect(() => {
    if (wanted === null || wanted === shown) return
    const wait = shown === 'opening' && wanted !== 'opening' ? OPENING_MS[wanted] : 0
    const timer = setTimeout(() => morph(morphBetween(shown, wanted), () => setShown(wanted)), wait)
    return () => clearTimeout(timer)
  }, [wanted, shown])

  const farewell = useCallback(() => setLeaving(true), [])
  if (shown === 'app') return <Farewell value={farewell}>{props.children}</Farewell>
  if (shown === 'opening' || !auth) return <StartLayout />
  return (
    <StartLayout>
      {shown === 'setup' ? (
        <SetupScreen onDone={setAuth} />
      ) : shown === 'business' ? (
        <BusinessScreen />
      ) : (
        <LoginScreen state={auth} onUnlocked={setAuth} />
      )}
    </StartLayout>
  )
}
