import { makeStyles, tokens } from '@fluentui/react-components'
import { LOGO_VIEWBOX, TICKET } from '../brand/tapakila-logo'

const ROLL = 'linear(0, 0.33 12%, 0.72 26%, 0.93 38%, 1.02 48%, 1.03 56%, 1.005 72%, 1)'

const useStyles = makeStyles({
  // Le noir du film : la nouvelle version arrive comme un ticket qui se retourne.
  stage: { display: 'grid', placeItems: 'center', backgroundColor: '#000000', overflow: 'hidden', perspective: '900px' },
  ticket: {
    position: 'relative',
    width: '208px',
    height: '169px',
    animationName: {
      from: { transform: 'rotateY(-100deg) scale(0.9)', filter: 'brightness(0.2)' },
      to: { transform: 'none', filter: 'none' }
    },
    animationDuration: '760ms',
    animationTimingFunction: 'cubic-bezier(0.2, 0, 0, 1)',
    animationFillMode: 'both'
  },
  shape: { position: 'absolute', inset: 0, width: '100%', height: '100%', fill: '#ffffff' },
  text: { position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#000000' },
  label: { fontSize: '14px', lineHeight: '20px' },
  number: { display: 'flex', fontSize: '44px', lineHeight: '52px', height: '52px', overflow: 'hidden', fontWeight: tokens.fontWeightBold, fontVariantNumeric: 'tabular-nums' },
  digit: { display: 'grid', justifyItems: 'center' },
  // L'ancien chiffre monte, le nouveau prend sa place : le même rouleau que sur un compteur.
  rolling: {
    animationName: { from: { transform: 'none' }, to: { transform: 'translateY(-52px)' } },
    animationDuration: '900ms',
    animationTimingFunction: ROLL,
    animationFillMode: 'both'
  }
})

/** Numéro de version sur le ticket du logo : ses chiffres tournent de la version installée à la nouvelle. */
export function VersionTicket(props: { from: string; to: string; label: string }) {
  const styles = useStyles()
  const to = [...props.to]
  // Alignés à droite : « 0.9.9 » vers « 0.10.0 ».
  const from = [...props.from.padStart(to.length, ' ')].slice(-to.length)
  return (
    <div className={styles.stage} aria-hidden>
      <div className={styles.ticket}>
        <svg className={styles.shape} viewBox={LOGO_VIEWBOX}>
          <path d={TICKET} />
        </svg>
        <div className={styles.text}>
          <span className={styles.label}>{props.label}</span>
          <span className={styles.number}>
            {to.map((char, i) =>
              char === from[i] ? (
                <span key={i}>{char}</span>
              ) : (
                <span key={i} className={styles.digit} style={{ height: 52 }}>
                  <span className={styles.rolling} style={{ animationDelay: `${520 + i * 90}ms` }}>
                    <span style={{ display: 'block' }}>{from[i] === ' ' ? '\u00a0' : from[i]}</span>
                    <span style={{ display: 'block' }}>{char}</span>
                  </span>
                </span>
              )
            )}
          </span>
        </div>
      </div>
    </div>
  )
}
