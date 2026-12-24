import {
  Body1,
  Button,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  makeStyles,
  MessageBar,
  MessageBarBody,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
  tokens
} from '@fluentui/react-components'
import { useEffect, useState } from 'react'
import type { BatchView, TicketView } from '../../../../shared/api'
import { errorMessage, t } from '../../../../shared/i18n'
import { api } from '../../api'
import { priceText, validityText } from '../../profiles/profile-form'
import { batchState } from '../../tickets/ticket-form'

const useStyles = makeStyles({
  content: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalM },
  list: { maxHeight: '340px', overflowY: 'auto' },
  code: { fontFamily: tokens.fontFamilyMonospace }
})

/** Codes d'un lot, avec l'état de chacun. */
export function BatchDialog(props: { batch: BatchView; onClose: () => void }) {
  const styles = useStyles()
  const { batch } = props
  const [codes, setCodes] = useState<TicketView[]>([])
  const [failure, setFailure] = useState<string | null>(null)
  const done = batch.created + batch.failed + batch.cancelled

  useEffect(() => {
    let alive = true
    void api.tickets.codes({ id: batch.id }).then((res) => {
      if (!alive) return
      if (res.ok) setCodes(res.value)
      else setFailure(errorMessage(res.code, res.detail))
    })
    return () => {
      alive = false
    }
  }, [batch.id, batch.activity, done])

  const problem = failure ?? (batch.lastError ? errorMessage(batch.lastError.code, batch.lastError.detail) : null)
  return (
    <Dialog open onOpenChange={(_e, data) => (data.open ? undefined : props.onClose())}>
      <DialogSurface>
        <DialogBody>
          <DialogTitle>{t('tickets.batch.title', { n: batch.quantity, profile: batch.profile })}</DialogTitle>
          <DialogContent className={styles.content}>
            <Body1>
              {t('tickets.batch.summary', {
                price: priceText(batch.price, batch.currency),
                validity: validityText(batch.validity),
                state: batchState(batch).text
              })}
            </Body1>
            {problem ? (
              <MessageBar intent="error" layout="multiline">
                <MessageBarBody>{problem}</MessageBarBody>
              </MessageBar>
            ) : null}
            <div className={styles.list} tabIndex={0}>
              <Table size="small" aria-label={t('tickets.batch.codes')}>
                <TableHeader>
                  <TableRow>
                    <TableHeaderCell>{t(batch.mode === 'code' ? 'tickets.batch.code' : 'tickets.batch.user')}</TableHeaderCell>
                    {batch.mode === 'pair' ? <TableHeaderCell>{t('tickets.batch.password')}</TableHeaderCell> : null}
                    <TableHeaderCell>{t('tickets.columns.state')}</TableHeaderCell>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {codes.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className={styles.code}>{c.code}</TableCell>
                      {batch.mode === 'pair' ? <TableCell className={styles.code}>{c.password}</TableCell> : null}
                      <TableCell>
                        {c.error ? t('tickets.batch.refused', { detail: c.error }) : t(`tickets.ticketState.${c.state}`)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </DialogContent>
          <DialogActions>
            <Button appearance="primary" onClick={props.onClose}>
              {t('tickets.batch.close')}
            </Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  )
}
