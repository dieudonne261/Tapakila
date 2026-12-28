import {
  Body1,
  Body1Strong,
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
  MessageBar,
  MessageBarBody,
  tokens
} from '@fluentui/react-components'
import { CheckmarkCircle20Regular, Save20Regular } from '@fluentui/react-icons'
import { useState, type FormEvent } from 'react'
import { errorMessage, t } from '../../../../shared/i18n'
import { api } from '../../api'
import { useFarewell } from '../../start/StartGate'
import { win } from '../../win11'

const useStyles = makeStyles({
  content: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalL },
  list: { margin: 0, paddingLeft: '20px', display: 'grid', gridTemplateColumns: '1fr 1fr', rowGap: '4px', columnGap: '24px' },
  copy: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.spacingHorizontalL,
    padding: '12px 16px',
    borderRadius: win.radiusCard,
    backgroundColor: win.subtle
  },
  copyButton: { flexShrink: 0, whiteSpace: 'nowrap' },
  password: { paddingBottom: tokens.spacingVerticalS },
  secondary: { color: win.textSecondary },
  saved: { display: 'flex', alignItems: 'center', gap: '6px', color: win.success, whiteSpace: 'nowrap' },
  // Rouge réservé aux actions sans retour ; le libellé dit la même chose.
  erase: {
    backgroundColor: '#C42B1C',
    color: '#ffffff',
    ':hover': { backgroundColor: '#A82417', color: '#ffffff' },
    ':hover:active': { backgroundColor: '#8F1D12', color: '#ffffff' }
  }
})

const ERASED = ['account', 'routers', 'tickets', 'sales', 'cash', 'subscribers', 'settings', 'backups'] as const

/** Tout effacer et revenir au premier lancement. Demande le mot de passe, et propose d'abord une copie. */
export function ResetDialog(props: { onClose: () => void }) {
  const styles = useStyles()
  const farewell = useFarewell()
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState<'copy' | 'erase' | null>(null)
  const [saved, setSaved] = useState(false)
  const [refused, setRefused] = useState<string | null>(null)
  const [failure, setFailure] = useState<string | null>(null)

  async function saveCopy(): Promise<void> {
    setBusy('copy')
    setFailure(null)
    const res = await api.app.saveCopy()
    setBusy(null)
    if (!res.ok) setFailure(errorMessage(res.code, res.detail))
    else if (res.value) setSaved(true)
  }

  async function erase(e: FormEvent): Promise<void> {
    e.preventDefault()
    if (busy) return
    if (password === '') return setRefused(t('auth.passwordRequired'))
    setBusy('erase')
    setRefused(null)
    const res = await api.app.reset({ password })
    // Réussi : l'application se referme sur le film, puis Tapakila se ferme et se rouvre, vide.
    if (res.ok) return farewell()
    setBusy(null)
    setPassword('')
    setRefused(errorMessage(res.code, undefined, { seconds: res.detail ?? '60' }))
  }

  return (
    <Dialog open onOpenChange={(_e, data) => (data.open || busy ? undefined : props.onClose())}>
      <DialogSurface>
        <form onSubmit={(e) => void erase(e)} noValidate>
          <DialogBody>
            <DialogTitle>{t('reset.title')}</DialogTitle>
            <DialogContent className={styles.content}>
              <Body1>{t('reset.message')}</Body1>
              <ul className={styles.list}>
                {ERASED.map((key) => (
                  <li key={key}>
                    <Body1>{t(`reset.erased.${key}`)}</Body1>
                  </li>
                ))}
              </ul>
              <Body1 className={styles.secondary}>{t('reset.kept')}</Body1>
              <div className={styles.copy}>
                <Body1>{t('reset.copyText')}</Body1>
                {saved ? (
                  <span className={styles.saved} role="status">
                    <CheckmarkCircle20Regular aria-hidden />
                    <Body1Strong>{t('reset.copied')}</Body1Strong>
                  </span>
                ) : (
                  <Button className={styles.copyButton} icon={<Save20Regular />} disabled={busy !== null} onClick={() => void saveCopy()}>
                    {t('reset.copy')}
                  </Button>
                )}
              </div>
              {failure ? (
                <MessageBar intent="error" layout="multiline">
                  <MessageBarBody>{failure}</MessageBarBody>
                </MessageBar>
              ) : null}
              <Field className={styles.password} label={t('reset.password')} required validationMessage={refused ?? undefined}>
                <Input
                  type="password"
                  value={password}
                  maxLength={128}
                  autoFocus
                  disabled={busy === 'erase'}
                  onChange={(_e, d) => {
                    setPassword(d.value)
                    setRefused(null)
                  }}
                />
              </Field>
            </DialogContent>
            <DialogActions>
              <Button appearance="secondary" disabled={busy !== null} onClick={props.onClose}>
                {t('common.cancel')}
              </Button>
              <Button className={styles.erase} appearance="primary" type="submit" disabled={busy !== null}>
                {t('reset.confirm')}
              </Button>
            </DialogActions>
          </DialogBody>
        </form>
      </DialogSurface>
    </Dialog>
  )
}
