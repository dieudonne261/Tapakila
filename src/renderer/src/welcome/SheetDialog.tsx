import { Button, Dialog, DialogSurface, makeStyles, tokens, Tooltip } from '@fluentui/react-components'
import { Dismiss20Regular } from '@fluentui/react-icons'
import { useEffect, useRef, type ReactNode } from 'react'
import { t } from '../../../shared/i18n'
import { win } from '../win11'
import { TicketSheet, type TicketSheetProps } from './TicketSheet'

const useStyles = makeStyles({
  surface: { width: 'calc(100vw - 48px)', maxWidth: '680px', padding: 0, overflow: 'hidden' },
  columns: { display: 'grid', gridTemplateColumns: '264px minmax(0, 1fr)', minHeight: '432px' },
  body: { display: 'flex', flexDirection: 'column', padding: '32px 32px 24px' },
  title: {
    margin: '0 32px 6px 0',
    fontFamily: win.fontDisplay,
    fontSize: tokens.fontSizeBase600,
    lineHeight: '32px',
    fontWeight: tokens.fontWeightSemibold,
    overflowWrap: 'anywhere'
  },
  subtitle: { margin: 0, color: win.textSecondary },
  actions: { display: 'flex', justifyContent: 'flex-end', gap: tokens.spacingHorizontalS, marginTop: 'auto' },
  close: { position: 'absolute', top: '12px', right: '12px' }
})

/** Fenêtre à deux volets : à gauche la feuille de tickets, à droite le texte. Un clic à côté ne la ferme pas. */
export function SheetDialog(props: {
  title: string
  subtitle: string
  sheet: TicketSheetProps
  children: ReactNode
  /** Bouton discret, qui ferme aussi. */
  closeLabel: string
  action: { label: string; onClick: () => void }
  onClose: () => void
}) {
  const styles = useStyles()
  const { action } = props
  // Fluent choisirait le premier bouton : Entrée fermerait la fenêtre pour de bon.
  const main = useRef<HTMLButtonElement>(null)
  useEffect(() => main.current?.focus(), [])
  return (
    <Dialog open onOpenChange={(_e, data) => (data.type === 'escapeKeyDown' ? props.onClose() : undefined)}>
      <DialogSurface className={styles.surface} aria-label={props.title}>
        <div className={styles.columns}>
          <TicketSheet {...props.sheet} />
          <div className={styles.body}>
            <h2 className={styles.title}>{props.title}</h2>
            <p className={styles.subtitle} aria-live="polite">
              {props.subtitle}
            </p>
            {props.children}
            <div className={styles.actions}>
              <Button onClick={props.onClose}>{props.closeLabel}</Button>
              <Button ref={main} appearance="primary" onClick={action.onClick}>
                {action.label}
              </Button>
            </div>
          </div>
        </div>
        <Tooltip content={t('welcome.close')} relationship="label">
          <Button className={styles.close} appearance="subtle" icon={<Dismiss20Regular />} onClick={props.onClose} />
        </Tooltip>
      </DialogSurface>
    </Dialog>
  )
}
