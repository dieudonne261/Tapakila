import { Body1, Button, Dropdown, makeStyles, Option, tokens } from '@fluentui/react-components'
import { Add20Regular } from '@fluentui/react-icons'
import { t } from '../../../shared/i18n'
import { StatusText } from '../components/StatusText'
import { useNow } from '../hooks/useNow'
import { useRouterStatuses } from '../hooks/useRouterStatuses'
import { useSelectedRouter } from '../hooks/useSelectedRouter'
import { lastSeenText } from '../routers/router-form'
import { win } from '../win11'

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

/** Sélecteur du routeur courant, au centre de la barre de titre, avec son état et sa dernière réponse. */
export function RouterPicker(props: { onAddRouter: () => void }) {
  const styles = useStyles()
  const { routers, router, select } = useSelectedRouter()
  const statuses = useRouterStatuses()
  const now = useNow(5000)

  if (routers.length === 0) {
    return (
      <Button
        className="no-drag"
        data-guide="window.router"
        appearance="subtle"
        icon={<Add20Regular />}
        onClick={props.onAddRouter}
      >
        {t('routers.add')}
      </Button>
    )
  }

  const status = router ? statuses.get(router.id) : undefined
  return (
    <div className={`${styles.root} no-drag`}>
      <Dropdown
        className={styles.dropdown}
        data-guide="window.router"
        aria-label={t('routers.picker')}
        value={router?.name ?? ''}
        selectedOptions={router ? [String(router.id)] : []}
        onOptionSelect={(_e, data) => {
          if (data.optionValue) select(Number(data.optionValue))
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
      <span className={styles.status} data-guide="window.status">
        <StatusText status={status} />
        <Body1 className={styles.lastSeen}>{lastSeenText(status?.lastSeenAt ?? null, now)}</Body1>
      </span>
    </div>
  )
}
