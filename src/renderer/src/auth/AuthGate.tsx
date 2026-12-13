import { useEffect, useState, type ReactNode } from 'react'
import type { AuthState } from '../../../shared/api'
import { api } from '../api'
import { LoginScreen } from './LoginScreen'
import { SetupScreen } from './SetupScreen'

/** Affiche la création du compte, la connexion, ou l'application quand la session est ouverte. */
export function AuthGate(props: { children: ReactNode }) {
  const [state, setState] = useState<AuthState | null>(null)

  useEffect(() => {
    let alive = true
    void api.auth.state().then((res) => {
      if (alive && res.ok) setState(res.value)
    })
    const unsubscribe = api.on.authLocked((locked) => setState(locked))
    return () => {
      alive = false
      unsubscribe()
    }
  }, [])

  if (!state) return null
  if (!state.hasAccount) return <SetupScreen onDone={setState} />
  if (!state.unlocked) return <LoginScreen state={state} onUnlocked={setState} />
  return <>{props.children}</>
}
