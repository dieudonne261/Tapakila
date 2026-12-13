import { Caption1, makeStyles, mergeClasses, tokens } from '@fluentui/react-components'
import type { ReactNode } from 'react'
import { t } from '../../../shared/i18n'
import { TITLE_BAR_HEIGHT } from '../../../shared/window-colors'
import { BrandMark } from '../components/BrandMark'

const useStyles = makeStyles({
  root: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr)',
    alignItems: 'center',
    columnGap: tokens.spacingHorizontalM,
    height: `${TITLE_BAR_HEIGHT}px`,
    paddingLeft: tokens.spacingHorizontalS,
    paddingRight: tokens.spacingHorizontalS,
    // Ne pas passer sous les boutons natifs réduire / agrandir / fermer.
    width: 'env(titlebar-area-width, 100%)',
    boxSizing: 'border-box'
  },
  plain: { paddingLeft: tokens.spacingHorizontalL },
  start: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalS,
    minWidth: 0
  },
  title: {
    color: tokens.colorNeutralForeground1,
    whiteSpace: 'nowrap',
    marginLeft: tokens.spacingHorizontalXS
  },
  middle: { display: 'flex', alignItems: 'center', minWidth: 0 },
  end: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: tokens.spacingHorizontalXS
  }
})

/**
 * Barre de titre déplaçable, à la manière des applications Windows 11 : logo et titre à gauche,
 * contrôle principal au centre, actions à droite. Les contrôles portent la classe `no-drag`.
 */
export function TitleBar(props: { start?: ReactNode; middle?: ReactNode; end?: ReactNode; className?: string }) {
  const styles = useStyles()
  return (
    <header className={mergeClasses(styles.root, !props.start && styles.plain, props.className, 'drag')}>
      <div className={styles.start}>
        {props.start}
        <BrandMark height={16} />
        <Caption1 className={styles.title}>{t('app.name')}</Caption1>
      </div>
      <div className={styles.middle}>{props.middle}</div>
      <div className={styles.end}>{props.end}</div>
    </header>
  )
}
