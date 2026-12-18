import { makeStyles, tokens } from '@fluentui/react-components'
import type { ReactNode } from 'react'
import { TITLE_BAR_HEIGHT } from '../../../shared/window-colors'
import { TitleBar } from '../shell/TitleBar'

const useStyles = makeStyles({
  root: {
    display: 'grid',
    gridTemplateRows: `${TITLE_BAR_HEIGHT}px minmax(0, 1fr)`,
    height: '100vh',
    color: tokens.colorNeutralForeground1
  },
  center: {
    display: 'grid',
    placeItems: 'center',
    overflow: 'auto',
    padding: tokens.spacingHorizontalXXXL
  }
})

/** Écran centré sur Mica (création du compte, connexion), sous la barre de titre déplaçable. */
export function AuthLayout(props: { children: ReactNode }) {
  const styles = useStyles()
  return (
    <div className={styles.root}>
      <TitleBar showName />
      <div className={styles.center}>{props.children}</div>
    </div>
  )
}
