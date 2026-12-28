import { makeStyles } from '@fluentui/react-components'
import { Checkmark20Regular } from '@fluentui/react-icons'
import { useEffect, useState } from 'react'
import { t } from '../../../shared/i18n'
import { api } from '../api'
import { useUpdate } from '../hooks/useUpdate'
import { SheetDialog } from '../welcome/SheetDialog'
import { useInstall } from './useInstall'
import { VersionTicket } from './VersionTicket'

/** Le gérant n'est pas interrompu : ni pendant qu'il tape, ni par-dessus une autre fenêtre. */
const QUIET_MS = 4000
const LOOK_EVERY_MS = 1000

/** Version remise à plus tard. Elle est proposée de nouveau à la prochaine ouverture de Tapakila. */
let postponed: string | null = null

const useStyles = makeStyles({
  notes: { listStyleType: 'none', margin: '20px 0 24px', padding: 0, display: 'flex', flexDirection: 'column', gap: '10px' },
  note: { display: 'grid', gridTemplateColumns: '20px minmax(0, 1fr)', columnGap: '10px' }
})

/** Fenêtre qui s'ouvre d'elle-même quand une nouvelle version est téléchargée et prête à installer. */
export function UpdatePrompt() {
  const styles = useStyles()
  const install = useInstall()
  const update = useUpdate()
  const [installed, setInstalled] = useState('')
  const [open, setOpen] = useState(false)
  const version = update?.status === 'ready' ? update.version : null

  useEffect(() => {
    void api.app.info().then((res) => res.ok && setInstalled(res.value.version))
  }, [])

  useEffect(() => {
    if (version === null || version === postponed || open) return
    let last = performance.now()
    const busy = (): void => {
      last = performance.now()
    }
    const look = setInterval(() => {
      if (performance.now() - last < QUIET_MS || document.querySelector('[role=dialog], [role=alertdialog], [role=menu]')) return
      setOpen(true)
    }, LOOK_EVERY_MS)
    window.addEventListener('keydown', busy, { capture: true })
    window.addEventListener('pointerdown', busy, { capture: true })
    return () => {
      clearInterval(look)
      window.removeEventListener('keydown', busy, { capture: true })
      window.removeEventListener('pointerdown', busy, { capture: true })
    }
  }, [version, open])

  if (!open || !update || version === null) return null

  const later = (): void => {
    postponed = version
    setOpen(false)
  }

  return (
    <SheetDialog
      title={t('update.modal.title', { version })}
      subtitle={t('update.modal.text')}
      left={<VersionTicket from={installed || version} to={version} label={t('update.modal.version')} />}
      closeLabel={t('update.modal.later')}
      action={{
        label: t('update.install'),
        onClick: () => {
          later()
          install()
        }
      }}
      onClose={later}
    >
      <ul className={styles.notes}>
        {update.notes.map((note) => (
          <li key={note} className={styles.note}>
            <Checkmark20Regular aria-hidden />
            <span>{note}</span>
          </li>
        ))}
      </ul>
    </SheetDialog>
  )
}
