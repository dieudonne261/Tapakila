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
  makeStyles,
  Toast,
  ToastTitle,
  tokens,
  useToastController
} from '@fluentui/react-components'
import { useState, type ReactNode } from 'react'
import type { ImportSummary } from '../../../../shared/api'
import { clockText } from '../../../../shared/format'
import { errorMessage, t } from '../../../../shared/i18n'
import { api } from '../../api'
import { useFarewell } from '../../start/farewell'
import { TOASTER_ID } from '../../toaster'
import { win } from '../../win11'
import { PasswordDialog } from './PasswordDialog'

const useStyles = makeStyles({
  content: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalL, paddingBottom: tokens.spacingVerticalS },
  summary: { padding: '14px 16px', borderRadius: win.radiusCard, backgroundColor: win.subtle },
  name: { display: 'block', overflowWrap: 'anywhere' },
  secondary: { color: win.textSecondary },
  counts: { display: 'flex', flexWrap: 'wrap', gap: '4px 24px', margin: '12px 0 0' },
  count: { display: 'flex', alignItems: 'baseline', gap: '6px', fontVariantNumeric: 'tabular-nums' }
})

/**
 * Importer : choisir un fichier, voir ce qu'il contient, puis remplacer. `account` : il y a déjà un compte sur ce PC,
 * donc des données à remplacer, et un mot de passe à demander.
 */
export function useImport(account: boolean): { pick: () => void; dialog: ReactNode } {
  const { dispatchToast } = useToastController(TOASTER_ID)
  const farewell = useFarewell()
  const [found, setFound] = useState<ImportSummary | null>(null)
  const fail = (text: string): void =>
    dispatchToast(
      <Toast>
        <ToastTitle>{text}</ToastTitle>
      </Toast>,
      { intent: 'error', timeout: 8000 }
    )

  async function pick(): Promise<void> {
    const res = await api.data.pick()
    if (!res.ok) fail(errorMessage(res.code, res.detail))
    else if (res.value) setFound(res.value)
  }
  async function replace(): Promise<void> {
    const res = await api.data.import({ password: null })
    if (res.ok) return farewell()
    setFound(null)
    fail(errorMessage(res.code, res.detail))
  }
  const close = (): void => setFound(null)

  let dialog: ReactNode = null
  if (found && account) {
    dialog = (
      <PasswordDialog
        title={t('data.import.title')}
        confirm={t('data.import.confirm')}
        run={(password) => api.data.import({ password })}
        onDone={() => farewell()}
        onClose={close}
      >
        <Summary found={found} />
        <Body1>{t('data.import.replaces')}</Body1>
        <Body1>{t('data.import.login', { name: found.managerName })}</Body1>
      </PasswordDialog>
    )
  } else if (found) {
    dialog = <NewPcDialog found={found} onConfirm={replace} onClose={close} />
  }
  return { pick: () => void pick(), dialog }
}

/** PC neuf : rien à remplacer, aucun mot de passe à vérifier. */
function NewPcDialog(props: { found: ImportSummary; onConfirm: () => Promise<void>; onClose: () => void }) {
  const styles = useStyles()
  const [busy, setBusy] = useState(false)
  return (
    <Dialog open onOpenChange={(_e, data) => (data.open || busy ? undefined : props.onClose())}>
      <DialogSurface>
        <DialogBody>
          <DialogTitle>{t('data.import.titleNew')}</DialogTitle>
          <DialogContent className={styles.content}>
            <Summary found={props.found} />
            <Body1>{t('data.import.login', { name: props.found.managerName })}</Body1>
          </DialogContent>
          <DialogActions>
            <Button appearance="secondary" disabled={busy} onClick={props.onClose}>
              {t('common.cancel')}
            </Button>
            <Button
              appearance="primary"
              disabled={busy}
              onClick={() => {
                setBusy(true)
                void props.onConfirm()
              }}
            >
              {t('data.import.confirm')}
            </Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  )
}

/** Ce que contient le fichier : le gérant reconnaît son commerce avant de remplacer quoi que ce soit. */
function Summary({ found }: { found: ImportSummary }) {
  const styles = useStyles()
  const counts = [
    [found.routers, 'routers'],
    [found.batches, 'batches'],
    [found.sales, 'sales']
  ] as const
  return (
    <div className={styles.summary}>
      <Body1Strong className={styles.name}>{found.businessName || t('app.name')}</Body1Strong>
      <Body1 className={styles.secondary}>{t('data.import.savedAt', { date: clockText(found.savedAt) })}</Body1>
      <div className={styles.counts}>
        {counts.map(([count, name]) => (
          <span key={name} className={styles.count}>
            <Body1Strong>{count.toLocaleString('fr-FR')}</Body1Strong>
            <Body1 className={styles.secondary}>{t(`data.import.${name}.${count < 2 ? 'one' : 'many'}`)}</Body1>
          </span>
        ))}
      </div>
    </div>
  )
}
