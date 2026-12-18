import { Body1, Button, Dropdown, makeStyles, Option, tokens } from '@fluentui/react-components'
import { Add20Regular } from '@fluentui/react-icons'
import { useEffect, useState } from 'react'
import { t } from '../../../shared/i18n'
import { StatusText } from '../components/StatusText'
import { useNow } from '../hooks/useNow'
import { useRouters } from '../hooks/useRouters'
import { useRouterStatuses } from '../hooks/useRouterStatuses'
import { lastSeenText, pickRouter } from '../routers/router-form'
import { win } from '../win11'

const STORAGE_KEY = 'mikrodede.selectedRouter'

const useStyles = makeStyles({
  // Seul le champ compte pour le centrage : l'état du routeur est accroché à sa droite.
  root: { position: 'relative', display: 'flex', alignItems: 'center' },
  status: {
    position: 'absolute',
    left: '100%',
    top: '50%',
    transform: 'translateY(-50%)',
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalM,
    marginLeft: tokens.spacingHorizontalM,
    width: 'max-content',
    whiteSpace: 'nowrap'
  },
  dropdown: { minWidth: '320px', maxWidth: '420px' },
  option: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.spacingHorizontalL,
    width: '100%'
  },
  lastSeen: { color: win.textSecondary, whiteSpace: 'nowrap' }
})

function readSaved(): number | null {
  const raw = localStorage.getItem(STORAGE_KEY)
  const id = raw === null ? Number.NaN : Number(raw)
  return Number.isInteger(id) ? id : null
}

/** Sélecteur du routeur courant, au centre de la barre de titre, avec son état et sa dernière réponse. */
export function RouterPicker(props: { onAddRouter: () => void }) {
  const styles = useStyles()
  const { routers } = useRouters()
  const statuses = useRouterStatuses()
  const now = useNow(5000)
  const [saved, setSaved] = useState(readSaved)
  const selected = pickRouter(routers, saved)

  // Routeur gardé supprimé : le premier de la liste devient le routeur choisi.
  useEffect(() => {
    if (selected !== null && selected !== saved) {
      localStorage.setItem(STORAGE_KEY, String(selected))
      setSaved(selected)
    }
  }, [selected, saved])

  if (routers.length === 0) {
    return (
      <Button className="no-drag" appearance="subtle" icon={<Add20Regular />} onClick={props.onAddRouter}>
        {t('routers.add')}
      </Button>
    )
  }

  const router = routers.find((r) => r.id === selected)
  const status = selected === null ? undefined : statuses.get(selected)
  return (
    <div className={`${styles.root} no-drag`}>
      <Dropdown
        className={styles.dropdown}
        aria-label={t('routers.picker')}
        value={router?.name ?? ''}
        selectedOptions={selected === null ? [] : [String(selected)]}
        onOptionSelect={(_e, data) => {
          if (!data.optionValue) return
          localStorage.setItem(STORAGE_KEY, data.optionValue)
          setSaved(Number(data.optionValue))
        }}
      >
        {routers.map((r) => (
          <Option key={r.id} value={String(r.id)} text={r.name}>
            <span className={styles.option}>
              {r.name}
              <StatusText status={statuses.get(r.id)} />
            </span>
          </Option>
        ))}
      </Dropdown>
      <span className={styles.status}>
        <StatusText status={status} />
        <Body1 className={styles.lastSeen}>{lastSeenText(status?.lastSeenAt ?? null, now)}</Body1>
      </span>
    </div>
  )
}
