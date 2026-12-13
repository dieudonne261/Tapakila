import { makeStyles, mergeClasses } from '@fluentui/react-components'
import logo from '../assets/logo-dede-services.png'
import { win } from '../win11'

// Proportions du logo Dede Services (1387 × 820).
const RATIO = 1387 / 820

const useStyles = makeStyles({
  img: {
    display: 'block',
    filter: win.logoFilter,
    userSelect: 'none',
    flexShrink: 0
  }
})

/** Logo Dede Services, noir en thème clair et blanc en thème sombre. Décoratif : le nom est écrit à côté. */
export function BrandMark(props: { height: number; className?: string }) {
  const styles = useStyles()
  return (
    <img
      src={logo}
      alt=""
      aria-hidden
      draggable={false}
      height={props.height}
      width={Math.round(props.height * RATIO)}
      className={mergeClasses(styles.img, props.className)}
    />
  )
}
