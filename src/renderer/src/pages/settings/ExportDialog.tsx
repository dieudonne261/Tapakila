import { Body1, makeStyles } from '@fluentui/react-components'
import { t } from '../../../../shared/i18n'
import { api } from '../../api'
import { win } from '../../win11'
import { PasswordDialog } from './PasswordDialog'

const useStyles = makeStyles({ secondary: { color: win.textSecondary } })

/** Exporter : le mot de passe sert de clé à ceux des routeurs, puis Windows demande où enregistrer. */
export function ExportDialog(props: { onSaved: () => void; onClose: () => void }) {
  const styles = useStyles()
  return (
    <PasswordDialog
      title={t('data.export.title')}
      confirm={t('data.export.action')}
      run={(password) => api.data.export({ password })}
      // Enregistrement abandonné dans la fenêtre de Windows : celle-ci reste ouverte.
      onDone={(saved) => (saved ? props.onSaved() : undefined)}
      onClose={props.onClose}
    >
      <Body1>{t('data.export.message')}</Body1>
      <Body1 className={styles.secondary}>{t('data.export.secret')}</Body1>
    </PasswordDialog>
  )
}
