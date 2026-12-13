import { Caption1, makeStyles, mergeClasses, tokens } from '@fluentui/react-components'
import type { ReactNode } from 'react'
import { t } from '../../../shared/i18n'
import { TITLE_BAR_HEIGHT } from '../../../shared/window-colors'
import { BrandMark } from '../components/BrandMark'
import { win } from '../win11'

const useStyles = makeStyles({
  // Fond et bordure sur toute la largeur : les boutons natifs (zone transparente) se posent dessus.
  root: {
    height: `${TITLE_BAR_HEIGHT}px`,
    boxSizing: 'border-box',
    backgroundColor: win.chrome,
    borderBottom: `1px solid ${win.border}`
  },
  // Les contrôles s'arrêtent avant les boutons réduire / agrandir / fermer.
  inner: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr)',
    alignItems: 'center',
    columnGap: tokens.spacingHorizontalM,
    height: '100%',
    width: 'env(titlebar-area-width, 100%)',
    paddingLeft: tokens.spacingHorizontalM,
    paddingRight: tokens.spacingHorizontalS,
    boxSizing: 'border-box'
  },
  start: { display: 'flex', alignItems: 'center', gap: '2px', minWidth: 0 },
  logo: { marginRight: tokens.spacingHorizontalS },
  title: { color: tokens.colorNeutralForeground1, whiteSpace: 'nowrap' },
  middle: { display: 'flex', alignItems: 'center', minWidth: 0 },
  end: { display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '2px' }
})

/**
 * Barre de titre déplaçable, comme celle de VS Code : logo et menus à gauche, sélecteur au centre,
 * boutons de disposition à droite. Sans menus, le nom de l'application suit le logo.
 */
export function TitleBar(props: { menus?: ReactNode; middle?: ReactNode; end?: ReactNode; className?: string }) {
  const styles = useStyles()
  return (
    <header className={mergeClasses(styles.root, props.className, 'drag')}>
      <div className={styles.inner}>
        <div className={styles.start}>
          <BrandMark height={16} className={styles.logo} />
          {props.menus ?? <Caption1 className={styles.title}>{t('app.name')}</Caption1>}
        </div>
        <div className={styles.middle}>{props.middle}</div>
        <div className={styles.end}>{props.end}</div>
      </div>
    </header>
  )
}
