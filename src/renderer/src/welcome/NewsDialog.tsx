import { makeStyles, mergeClasses, tokens } from '@fluentui/react-components'
import { useState } from 'react'
import type { UiSettings } from '../../../shared/api'
import { wholeOnly } from '../../../shared/currency'
import { priceText } from '../../../shared/format'
import { t } from '../../../shared/i18n'
import type { Navigate } from '../shell/routes'
import { win } from '../win11'
import type { News } from './news'
import { SheetDialog } from './SheetDialog'
import { useLogo } from './useLogo'

const useStyles = makeStyles({
  list: { listStyleType: 'none', margin: '20px -12px', padding: 0 },
  item: {
    display: 'block',
    width: '100%',
    boxSizing: 'border-box',
    marginBottom: '2px',
    padding: '10px 12px',
    border: 'none',
    borderRadius: win.radiusControl,
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    lineHeight: 'inherit',
    textAlign: 'left',
    cursor: 'pointer',
    ':hover': { backgroundColor: win.itemHover },
    ':focus-visible': { outline: `2px solid ${tokens.colorStrokeFocus2}` }
  },
  selected: { backgroundColor: win.itemSelected, ':hover': { backgroundColor: win.itemSelected } },
  name: { display: 'block', fontWeight: tokens.fontWeightSemibold },
  secondary: { color: win.textSecondary }
})

/** Nouveautés d'une version, chacune encadrée à sa place sur le ticket. */
export function NewsDialog(props: { news: News; settings: UiSettings; onNavigate: Navigate; onClose: () => void }) {
  const styles = useStyles()
  const { news, settings } = props
  const [selected, setSelected] = useState(0)
  const logo = useLogo()

  return (
    <SheetDialog
      title={t('news.title', { version: news.version })}
      subtitle={t('news.intact')}
      sheet={{
        businessName: settings.businessName,
        logo,
        contact: settings.ticketContact,
        wifiName: t('welcome.sample.wifi'),
        loginAddress: t('welcome.sample.address'),
        code: t('welcome.sample.code'),
        duration: t('welcome.sample.duration'),
        price: priceText(wholeOnly(settings.currency) ? 500 : 0.5, settings.currency),
        ...(news.items[selected] ? { mark: news.items[selected].zone } : {})
      }}
      onClose={props.onClose}
      closeLabel={t('news.continue')}
      action={{
        label: t(news.action.label),
        onClick: () => {
          props.onClose()
          props.onNavigate(news.action.route)
        }
      }}
    >
      <ul className={styles.list}>
        {news.items.map((item, i) => (
          <li key={item.zone}>
            <button
              type="button"
              className={mergeClasses(styles.item, i === selected && styles.selected)}
              aria-pressed={i === selected}
              onClick={() => setSelected(i)}
            >
              <span className={styles.name}>{t(item.title)}</span>
              <span className={styles.secondary}>{t(item.text)}</span>
            </button>
          </li>
        ))}
      </ul>
    </SheetDialog>
  )
}
