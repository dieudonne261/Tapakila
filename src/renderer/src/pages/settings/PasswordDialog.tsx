import {
  Button,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  Field,
  Input,
  makeStyles,
  tokens
} from '@fluentui/react-components'
import { useState, type FormEvent, type ReactNode } from 'react'
import { errorMessage, t } from '../../../../shared/i18n'
import type { Result } from '../../../../shared/result'

const useStyles = makeStyles({
  content: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalL },
  password: { paddingBottom: tokens.spacingVerticalS },
  // Rouge réservé aux actions sans retour ; le libellé dit la même chose.
  erase: {
    backgroundColor: '#C42B1C',
    color: '#ffffff',
    ':hover': { backgroundColor: '#A82417', color: '#ffffff' },
    ':hover:active': { backgroundColor: '#8F1D12', color: '#ffffff' }
  }
})

/** Fenêtre dont l'action demande le mot de passe du gérant : exporter, importer, tout effacer. */
export function PasswordDialog<T>(props: {
  title: string
  children: ReactNode
  confirm: string
  /** Action sans retour. */
  danger?: boolean
  run: (password: string) => Promise<Result<T>>
  /** Réussi. La fenêtre reste là : à l'appelant de la fermer. */
  onDone: (value: T) => void
  onClose: () => void
}) {
  const styles = useStyles()
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [refused, setRefused] = useState<string | null>(null)

  async function submit(e: FormEvent): Promise<void> {
    e.preventDefault()
    if (busy) return
    if (password === '') return setRefused(t('auth.passwordRequired'))
    setBusy(true)
    setRefused(null)
    const res = await props.run(password)
    if (res.ok) {
      setBusy(false)
      return props.onDone(res.value)
    }
    setBusy(false)
    if (res.code === 'BAD_PASSWORD') setPassword('')
    // Trop d'essais : `detail` est le nombre de secondes à attendre.
    setRefused(errorMessage(res.code, res.detail, { seconds: res.detail ?? '60' }))
  }

  return (
    <Dialog open onOpenChange={(_e, data) => (data.open || busy ? undefined : props.onClose())}>
      <DialogSurface>
        <form onSubmit={(e) => void submit(e)} noValidate>
          <DialogBody>
            <DialogTitle>{props.title}</DialogTitle>
            <DialogContent className={styles.content}>
              {props.children}
              <Field className={styles.password} label={t('data.password')} required validationMessage={refused ?? undefined}>
                <Input
                  type="password"
                  value={password}
                  maxLength={128}
                  autoFocus
                  disabled={busy}
                  onChange={(_e, d) => {
                    setPassword(d.value)
                    setRefused(null)
                  }}
                />
              </Field>
            </DialogContent>
            <DialogActions>
              <Button appearance="secondary" disabled={busy} onClick={props.onClose}>
                {t('common.cancel')}
              </Button>
              <Button className={props.danger ? styles.erase : undefined} appearance="primary" type="submit" disabled={busy}>
                {props.confirm}
              </Button>
            </DialogActions>
          </DialogBody>
        </form>
      </DialogSurface>
    </Dialog>
  )
}
