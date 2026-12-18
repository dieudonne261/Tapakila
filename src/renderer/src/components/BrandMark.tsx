import { makeStyles, mergeClasses } from '@fluentui/react-components'
import { LOGO_VIEWBOX, logoDrawing, logoWidth } from '../brand/tapakila-logo'
import { useSystemDark } from '../hooks/useSystemDark'

const useStyles = makeStyles({
  svg: { display: 'block', flexShrink: 0 }
})

/**
 * Logo Tapakila (ticket au Wi-Fi découpé), noir en thème clair et blanc en thème sombre ; version réduite sous 22 px
 * de haut. Décoratif : le nom est écrit à côté.
 */
export function BrandMark(props: { height: number; className?: string }) {
  const styles = useStyles()
  const dark = useSystemDark()
  const { d, fill } = logoDrawing(props.height, dark)
  return (
    <svg
      viewBox={LOGO_VIEWBOX}
      width={logoWidth(props.height)}
      height={props.height}
      aria-hidden
      focusable="false"
      className={mergeClasses(styles.svg, props.className)}
    >
      <path d={d} fill={fill} fillRule="evenodd" />
    </svg>
  )
}
