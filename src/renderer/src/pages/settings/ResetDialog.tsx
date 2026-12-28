import { Body1, Body1Strong, Button, makeStyles, tokens } from '@fluentui/react-components'
import { ArrowExport20Regular, CheckmarkCircle20Regular } from '@fluentui/react-icons'
import { useState } from 'react'
import { t } from '../../../../shared/i18n'
import { api } from '../../api'
import { useFarewell } from '../../start/farewell'
import { win } from '../../win11'
import { ExportDialog } from './ExportDialog'
import { PasswordDialog } from './PasswordDialog'

const useStyles = makeStyles({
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
  secondary: { color: win.textSecondary },
  saved: { display: 'flex', alignItems: 'center', gap: '6px', color: win.success, whiteSpace: 'nowrap' }
})

const ERASED = ['account', 'routers', 'tickets', 'sales', 'cash', 'subscribers', 'settings', 'backups'] as const

/** Tout effacer et revenir au premier lancement. Propose d'abord d'exporter les données. */
export function ResetDialog(props: { onClose: () => void }) {
  const styles = useStyles()
  const farewell = useFarewell()
  const [exporting, setExporting] = useState(false)
  const [saved, setSaved] = useState(false)

  if (exporting) {
    return (
      <ExportDialog
        onSaved={() => {
          setSaved(true)
          setExporting(false)
        }}
        onClose={() => setExporting(false)}
      />
    )
  }
  return (
    <PasswordDialog
      title={t('reset.title')}
      confirm={t('reset.confirm')}
      danger
      run={(password) => api.data.reset({ password })}
      // L'application se referme sur le film, puis Tapakila se ferme et se rouvre, vide.
      onDone={() => farewell()}
      onClose={props.onClose}
    >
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
            <Body1Strong>{t('data.export.done')}</Body1Strong>
          </span>
        ) : (
          <Button className={styles.copyButton} icon={<ArrowExport20Regular />} onClick={() => setExporting(true)}>
            {t('data.export.action')}
          </Button>
        )}
      </div>
    </PasswordDialog>
  )
}
