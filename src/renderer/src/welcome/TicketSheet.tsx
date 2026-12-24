import { makeStyles, mergeClasses, tokens } from '@fluentui/react-components'
import { Image16Regular } from '@fluentui/react-icons'
import { t } from '../../../shared/i18n'

export type TicketZone = 'logo' | 'wifi' | 'code' | 'duration' | 'price'

export interface TicketSheetProps {
  businessName: string
  logo: string | null
  contact: string
  wifiName: string
  loginAddress: string
  code: string
  duration: string
  price: string
  /** Zones encore à remplir, en gris ; celles de la prochaine étape, plus foncées. */
  empty?: readonly TicketZone[]
  next?: readonly TicketZone[]
  /** Zone encadrée. */
  mark?: TicketZone
}

/** Largeur du code sur le ticket (px), et largeur d'une lettre par rapport à sa taille. */
const CODE_WIDTH = 180
const CODE_LETTER = 0.71

const useStyles = makeStyles({
  // Du papier : blanc dans les deux thèmes, dans la police des vrais tickets.
  sheet: {
    display: 'flex',
    flexDirection: 'column',
    padding: '0 20px',
    overflow: 'hidden',
    backgroundColor: '#fff',
    color: '#000',
    borderRight: '1px dashed #000',
    fontFamily: '"Segoe UI", Arial, sans-serif',
    fontSize: '12px',
    lineHeight: '16px'
  },
  // Tickets voisins sur la feuille, coupés par le bord.
  neighbour: {
    flex: '1 1 0',
    minHeight: '40px',
    display: 'flex',
    justifyContent: 'space-between',
    padding: '12px',
    overflow: 'hidden',
    color: '#767676',
    borderLeft: '1px dashed #000',
    borderRight: '1px dashed #000'
  },
  above: { alignItems: 'flex-end', justifyContent: 'center' },
  ticket: { flex: 'none', padding: '14px 12px 10px', border: '1px dashed #000' },
  head: { display: 'flex', alignItems: 'center', gap: '8px', paddingBottom: '8px', borderBottom: '2px solid #000' },
  name: {
    flex: 1,
    minWidth: 0,
    display: '-webkit-box',
    WebkitBoxOrient: 'vertical',
    WebkitLineClamp: '2',
    overflow: 'hidden',
    overflowWrap: 'anywhere',
    fontSize: '15px',
    lineHeight: '20px',
    fontWeight: 700
  },
  logo: { display: 'flex', flex: 'none' },
  image: { display: 'block', height: '24px', maxWidth: '48px', objectFit: 'contain' },
  slot: {
    width: '24px',
    height: '24px',
    alignItems: 'center',
    justifyContent: 'center',
    boxSizing: 'border-box',
    border: '1px dashed #767676',
    color: '#767676'
  },
  codeBox: {
    margin: '10px 0',
    padding: '5px 4px 7px',
    border: '2px solid #000',
    borderRadius: '4px',
    textAlign: 'center',
    whiteSpace: 'nowrap'
  },
  code: { fontFamily: 'Consolas, monospace', fontWeight: 700, letterSpacing: '.16em', lineHeight: '28px', marginRight: '-.16em' },
  info: {
    display: 'flex',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    columnGap: '12px',
    marginBottom: '6px',
    fontSize: '16px',
    lineHeight: '22px',
    fontWeight: 700
  },
  how: { overflowWrap: 'anywhere' },
  contact: { marginTop: '8px', paddingTop: '6px', borderTop: '1px dotted #000', textAlign: 'center', overflowWrap: 'anywhere' },
  // Une zone se remplit quand son étape est faite, et s'encadre quand elle est désignée.
  zone: {
    borderRadius: '3px',
    outline: '2px solid transparent',
    outlineOffset: '4px',
    transitionProperty: 'color, background-color, outline-color',
    transitionDuration: '350ms',
    transitionTimingFunction: tokens.curveEasyEase,
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '1ms' }
  },
  marked: { outlineColor: '#000' },
  empty: { color: 'transparent', backgroundColor: '#E8E8E8' },
  next: { backgroundColor: '#BEBEBE' }
})

/** Un ticket sur sa feuille à découper, tel qu'il sortira de l'imprimante. Image : le texte est dit ailleurs. */
export function TicketSheet(props: TicketSheetProps) {
  const styles = useStyles()
  const { businessName, logo, contact, empty = [], next = [], mark } = props
  const zone = (name: TicketZone, extra?: string): string =>
    mergeClasses(
      styles.zone,
      extra,
      empty.includes(name) && styles.empty,
      next.includes(name) && styles.next,
      mark === name && styles.marked
    )
  const size = Math.min(24, Math.floor(CODE_WIDTH / (Math.max(props.code.length, 1) * CODE_LETTER)))

  return (
    <div className={styles.sheet} aria-hidden>
      <div className={mergeClasses(styles.neighbour, styles.above)}>{contact || t('print.sheet.typeCode')}</div>
      <div className={styles.ticket}>
        <div className={styles.head}>
          {logo ? (
            <span className={zone('logo', styles.logo)}>
              <img className={styles.image} src={logo} alt="" />
            </span>
          ) : mark === 'logo' ? (
            <span className={zone('logo', mergeClasses(styles.logo, styles.slot))}>
              <Image16Regular />
            </span>
          ) : null}
          <span className={styles.name}>{businessName}</span>
          <span>N° 1</span>
        </div>
        <div className={styles.codeBox}>
          <div>{t('print.sheet.code')}</div>
          <span className={zone('code', styles.code)} style={{ fontSize: size }}>
            {props.code}
          </span>
        </div>
        <div className={styles.info}>
          <span className={zone('duration')}>{props.duration}</span>
          <span className={zone('price')}>{props.price}</span>
        </div>
        <div className={styles.how}>
          {t('print.sheet.connect')} <b className={zone('wifi')}>{props.wifiName}</b>, {t('print.sheet.open')}{' '}
          <b className={zone('wifi')}>{props.loginAddress}</b> {t('print.sheet.typeCode')}
        </div>
        {contact === '' ? null : <div className={styles.contact}>{contact}</div>}
      </div>
      <div className={styles.neighbour}>
        <span className={styles.name}>{businessName}</span>
        <span>N° 2</span>
      </div>
    </div>
  )
}
