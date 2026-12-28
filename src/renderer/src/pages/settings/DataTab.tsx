import { Button, Toast, ToastTitle, useToastController } from '@fluentui/react-components'
import { ArrowExport24Regular, ArrowImport24Regular, DeleteDismiss24Regular } from '@fluentui/react-icons'
import { useState } from 'react'
import { t } from '../../../../shared/i18n'
import { SettingsCard, SettingsGroup } from '../../components/SettingsCard'
import { TOASTER_ID } from '../../toaster'
import { ExportDialog } from './ExportDialog'
import { ResetDialog } from './ResetDialog'
import { useImport } from './useImport'

/** Réglages › Données : les emporter, les reprendre, ou tout effacer. */
export function DataTab() {
  const { dispatchToast } = useToastController(TOASTER_ID)
  const [open, setOpen] = useState<'export' | 'reset' | null>(null)
  const { pick, dialog } = useImport(true)
  const close = (): void => setOpen(null)

  return (
    <>
      <SettingsGroup>
        <SettingsCard
          icon={<ArrowExport24Regular />}
          title={t('data.export.card')}
          description={t('data.export.cardText')}
          control={<Button onClick={() => setOpen('export')}>{t('data.export.action')}</Button>}
        />
        <SettingsCard
          icon={<ArrowImport24Regular />}
          title={t('data.import.card')}
          description={t('data.import.cardText')}
          control={<Button onClick={pick}>{t('data.import.action')}</Button>}
        />
        <SettingsCard
          icon={<DeleteDismiss24Regular />}
          title={t('reset.card')}
          description={t('reset.cardText')}
          control={<Button onClick={() => setOpen('reset')}>{t('reset.open')}</Button>}
        />
      </SettingsGroup>
      {dialog}
      {open === 'export' ? (
        <ExportDialog
          onSaved={() => {
            close()
            dispatchToast(
              <Toast>
                <ToastTitle>{t('data.export.toast')}</ToastTitle>
              </Toast>,
              { intent: 'success' }
            )
          }}
          onClose={close}
        />
      ) : null}
      {open === 'reset' ? <ResetDialog onClose={close} /> : null}
    </>
  )
}
