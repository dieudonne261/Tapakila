import { Body1, Button, Field, Input, makeStyles, Title2, tokens } from '@fluentui/react-components'
import { useEffect, useState, type FormEvent } from 'react'
import type { AuthState } from '../../../shared/api'
import { errorMessage, t } from '../../../shared/i18n'
import { api } from '../api'
import { AuthLayout } from './AuthLayout'

const useStyles = makeStyles({
  form: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalL },
  manager: { color: tokens.colorNeutralForeground2 },
  actions: { display: 'flex', justifyContent: 'flex-end', paddingTop: tokens.spacingVerticalS }
})

export function LoginScreen(props: { state: AuthState; onUnlocked: (state: AuthState) => void }) {
  const styles = useStyles()
  const [businessName, setBusinessName] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // Fin du blocage après trop d'essais (horloge locale), 0 si aucun blocage.
  const [blockedUntil, setBlockedUntil] = useState(() => (props.state.retryAfterMs > 0 ? Date.now() + props.state.retryAfterMs : 0))
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    void api.settings.get().then((res) => res.ok && setBusinessName(res.value.businessName))
  }, [])

  const secondsLeft = Math.max(0, Math.ceil((blockedUntil - now) / 1000))
  useEffect(() => {
    if (blockedUntil <= Date.now()) return
    const timer = setInterval(() => {
      setNow(Date.now())
      if (Date.now() >= blockedUntil) {
        clearInterval(timer)
        setError(null)
      }
    }, 250)
    return () => clearInterval(timer)
  }, [blockedUntil])

  async function submit(e: FormEvent): Promise<void> {
    e.preventDefault()
    if (secondsLeft > 0) return
    if (password.length === 0) {
      setError(t('auth.passwordRequired'))
      return
    }
    setBusy(true)
    const res = await api.auth.login({ password })
    setBusy(false)
    setPassword('')
    if (res.ok) {
      props.onUnlocked(res.value)
      return
    }
    if (res.code === 'TOO_MANY_ATTEMPTS') {
      startBlock(Number(res.detail ?? '60') * 1000)
      setError(null)
      return
    }
    setError(errorMessage(res.code, res.detail))
    if (res.code === 'BAD_PASSWORD') {
      // Le dernier essai permis vient peut-être de déclencher le blocage : l'afficher tout de suite.
      const state = await api.auth.state()
      if (state.ok && state.value.retryAfterMs > 0) {
        startBlock(state.value.retryAfterMs)
        setError(null)
      }
    }
  }

  function startBlock(ms: number): void {
    setBlockedUntil(Date.now() + ms)
    setNow(Date.now())
  }

  const message = secondsLeft > 0 ? errorMessage('TOO_MANY_ATTEMPTS', undefined, { seconds: secondsLeft }) : error

  return (
    <AuthLayout>
      <form className={styles.form} onSubmit={(e) => void submit(e)} noValidate>
        <Title2 as="h1">{businessName || t('app.name')}</Title2>
        {props.state.managerName ? (
          <Body1 className={styles.manager}>{t('auth.manager', { name: props.state.managerName })}</Body1>
        ) : null}
        <Field label={t('auth.password')} validationMessage={message ?? undefined}>
          <Input
            type="password"
            value={password}
            maxLength={128}
            autoFocus
            onChange={(_e, data) => {
              setPassword(data.value)
              if (secondsLeft === 0) setError(null)
            }}
          />
        </Field>
        <div className={styles.actions}>
          <Button appearance="primary" type="submit" disabled={busy || secondsLeft > 0}>
            {t('auth.login')}
          </Button>
        </div>
      </form>
    </AuthLayout>
  )
}
