import { Caption1, Dropdown, Link, makeStyles, Option, tokens } from '@fluentui/react-components'
import { useEffect, useState } from 'react'
import { t } from '../../../shared/i18n'
import { StatusBadge } from '../components/StatusBadge'
import { useNow } from '../hooks/useNow'
import { useRouters } from '../hooks/useRouters'
import { useRouterStatuses } from '../hooks/useRouterStatuses'
import { lastSeenText, pickRouter } from '../routers/router-form'

const STORAGE_KEY = 'mikrodede.selectedRouter'

const useStyles = makeStyles({
  root: { display: 'flex', alignItems: 'center', gap: tokens.spacingHorizontalS, minWidth: 0 },
  dropdown: { minWidth: '180px', maxWidth: '260px' },
  option: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: tokens.spacingHorizontalM, width: '100%' },
  lastSeen: { color: tokens.colorNeutralForeground2, whiteSpace: 'nowrap' }
})

function readSaved(): number | null {
  const raw = localStorage.getItem(STORAGE_KEY)
  const id = raw === null ? Number.NaN : Number(raw)
  return Number.isInteger(id) ? id : null
}

/** Sélecteur du routeur courant (barre du haut), avec son état et sa dernière réponse. */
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
      <Link className="no-drag" onClick={props.onAddRouter}>
        {t('routers.add')}
      </Link>
    )
  }

  const router = routers.find((r) => r.id === selected)
  const status = selected === null ? undefined : statuses.get(selected)
  return (
    <div className={`${styles.root} no-drag`}>
      <Dropdown
        className={styles.dropdown}
        size="small"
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
              <StatusBadge status={statuses.get(r.id)} />
            </span>
          </Option>
        ))}
      </Dropdown>
      <StatusBadge status={status} />
      <Caption1 className={styles.lastSeen}>
        {t('routers.lastSeen', { when: lastSeenText(status?.lastSeenAt ?? null, now) })}
      </Caption1>
    </div>
  )
}
