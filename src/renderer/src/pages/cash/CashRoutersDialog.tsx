import {
  Body1,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  makeStyles,
  MessageBar,
  MessageBarBody,
  tokens
} from '@fluentui/react-components'
import { useState } from 'react'
import type { CashRouter } from '../../../../shared/api'
import { errorMessage, t } from '../../../../shared/i18n'
import { api } from '../../api'
import { win } from '../../win11'

const useStyles = makeStyles({
  content: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalM },
  list: { display: 'flex', flexDirection: 'column' },
  secondary: { color: win.textSecondary }
})

/** Routeurs dont l'argent arrive dans ce tiroir. */
export function CashRoutersDialog(props: {
  routers: readonly CashRouter[]
  /** Devise de la caisse. */
  currency: string
  open: boolean
  onClose: () => void
  onDone: () => void
}) {
  const styles = useStyles()
  const [ids, setIds] = useState(() => new Set(props.routers.filter((r) => r.inCash).map((r) => r.id)))
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  const toggle = (id: number, on: boolean): void =>
    setIds((old) => {
      const next = new Set(old)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })

  async function save(): Promise<void> {
    setBusy(true)
    const res = await api.cash.setRouters({ ids: [...ids] })
    setBusy(false)
    if (res.ok) props.onDone()
    else setFailure(errorMessage(res.code, res.detail))
  }

  return (
    <Dialog open onOpenChange={(_e, data) => (data.open || busy ? undefined : props.onClose())}>
      <DialogSurface>
        <DialogBody>
          <DialogTitle>{t('cash.routers.title')}</DialogTitle>
          <DialogContent className={styles.content} data-guide="cash.routers">
            <Body1>{t(props.routers.length === 0 ? 'cash.routers.none' : 'cash.routers.message')}</Body1>
            <div className={styles.list}>
              {props.routers.map((r) => (
                <Checkbox
                  key={r.id}
                  checked={ids.has(r.id)}
                  label={
                    r.currency === props.currency
                      ? r.name
                      : t('cash.routers.otherCurrency', { name: r.name, currency: r.currency })
                  }
                  onChange={(_e, d) => toggle(r.id, d.checked === true)}
                />
              ))}
            </div>
            {props.open ? <Body1 className={styles.secondary}>{t('cash.routers.openNote')}</Body1> : null}
            {failure ? (
              <MessageBar intent="error" layout="multiline">
                <MessageBarBody>{failure}</MessageBarBody>
              </MessageBar>
            ) : null}
          </DialogContent>
          <DialogActions>
            <Button appearance="secondary" disabled={busy} onClick={props.onClose}>
              {t('common.cancel')}
            </Button>
            <Button appearance="primary" disabled={busy || props.routers.length === 0} onClick={() => void save()}>
              {t('cash.routers.save')}
            </Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  )
}
