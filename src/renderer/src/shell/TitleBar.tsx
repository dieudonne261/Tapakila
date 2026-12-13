import { makeStyles, Text, tokens } from '@fluentui/react-components'
import type { ReactNode } from 'react'
import { t } from '../../../shared/i18n'

const useStyles = makeStyles({
  root: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalS,
    paddingLeft: tokens.spacingHorizontalXS,
    height: '40px',
    // Ne pas passer sous les boutons natifs réduire / agrandir / fermer.
    width: 'env(titlebar-area-width, 100%)',
    boxSizing: 'border-box'
  },
  plain: { paddingLeft: tokens.spacingHorizontalM },
  appName: { fontWeight: tokens.fontWeightSemibold },
  end: { marginLeft: 'auto', display: 'flex', alignItems: 'center' }
})

/** Barre du haut déplaçable ; `start` et `end` reçoivent des contrôles (classe `no-drag`). */
export function TitleBar(props: { start?: ReactNode; end?: ReactNode; className?: string }) {
  const styles = useStyles()
  return (
    <header className={`${styles.root} ${props.start ? '' : styles.plain} ${props.className ?? ''} drag`}>
      {props.start}
      <Text className={styles.appName}>{t('app.name')}</Text>
      {props.end ? <div className={styles.end}>{props.end}</div> : null}
    </header>
  )
}
