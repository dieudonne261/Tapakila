import { Body1, Body1Strong, makeStyles, mergeClasses, tokens } from '@fluentui/react-components'
import type { ReactNode } from 'react'
import { t } from '../../../shared/i18n'
import { TITLE_BAR_HEIGHT } from '../../../shared/window-colors'
import { BrandMark } from '../components/BrandMark'
import { useFullScreen } from '../hooks/useFullScreen'
import { win } from '../win11'
import { WindowButtons } from './WindowButtons'

const useStyles = makeStyles({
  // Sur le fond de la fenêtre, sans bordure : les boutons natifs (zone transparente) se posent dessus.
  root: {
    position: 'relative',
    height: `${TITLE_BAR_HEIGHT}px`,
    boxSizing: 'border-box'
  },
  // Les contrôles s'arrêtent avant les boutons réduire / agrandir / fermer.
  inner: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: tokens.spacingHorizontalM,
    height: '100%',
    width: 'env(titlebar-area-width, 100%)',
    paddingLeft: '20px',
    paddingRight: tokens.spacingHorizontalS,
    boxSizing: 'border-box'
  },
  // Plein écran : Windows masque ses boutons mais garde leur place réservée ; la barre reprend toute la largeur.
  // Les boutons de fenêtre de l'interface prennent alors le bord droit, comme ceux de Windows.
  innerFull: { width: '100%', paddingRight: 0 },
  start: { display: 'flex', alignItems: 'center', gap: '2px', minWidth: 0 },
  logo: { marginRight: tokens.spacingHorizontalL },
  title: { color: tokens.colorNeutralForeground1, whiteSpace: 'nowrap' },
  tagline: { marginLeft: tokens.spacingHorizontalS, color: win.textSecondary, whiteSpace: 'nowrap' },
  // Centré sur toute la largeur de la fenêtre (boutons natifs compris), pas seulement sur la zone libre.
  middle: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
    display: 'flex',
    alignItems: 'center'
  },
  end: { display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '2px', height: '100%' }
})

/**
 * Barre de titre déplaçable : logo à gauche (suivi du nom de l'application si `showName`), sélecteur au centre
 * de la fenêtre, boutons à droite.
 */
export function TitleBar(props: { showName?: boolean; middle?: ReactNode; end?: ReactNode; className?: string }) {
  const styles = useStyles()
  const fullScreen = useFullScreen()
  return (
    <header className={mergeClasses(styles.root, props.className, 'drag')}>
      <div className={mergeClasses(styles.inner, fullScreen && styles.innerFull)}>
        <div className={styles.start}>
          <BrandMark height={22} className={styles.logo} />
          {props.showName ? (
            <>
              <Body1Strong className={styles.title}>{t('app.name')}</Body1Strong>
              <Body1 className={styles.tagline}>{t('app.tagline')}</Body1>
            </>
          ) : null}
        </div>
        <div className={styles.end}>
          {props.end}
          {fullScreen ? <WindowButtons /> : null}
        </div>
      </div>
      {props.middle ? <div className={styles.middle}>{props.middle}</div> : null}
    </header>
  )
}
