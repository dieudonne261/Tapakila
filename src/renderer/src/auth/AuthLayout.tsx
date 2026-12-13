import { Card, makeStyles, tokens } from '@fluentui/react-components'
import type { ReactNode } from 'react'
import { TitleBar } from '../shell/TitleBar'

const useStyles = makeStyles({
  root: { display: 'grid', gridTemplateRows: '40px 1fr', height: '100vh', color: tokens.colorNeutralForeground1 },
  center: { display: 'grid', placeItems: 'center', overflow: 'auto', padding: tokens.spacingHorizontalXXL },
  card: { width: '400px', maxWidth: '100%', padding: tokens.spacingHorizontalXXL }
})

/** Écran centré (création du compte, connexion) sous la barre du haut déplaçable. */
export function AuthLayout(props: { children: ReactNode }) {
  const styles = useStyles()
  return (
    <div className={styles.root}>
      <TitleBar />
      <div className={styles.center}>
        <Card className={styles.card}>{props.children}</Card>
      </div>
    </div>
  )
}
