import { makeStyles, mergeClasses, tokens } from '@fluentui/react-components'
import type { ReactNode } from 'react'
import { t } from '../../../shared/i18n'
import { TITLE_BAR_HEIGHT } from '../../../shared/window-colors'
import { SiteLink } from '../components/SiteLink'
import { TitleBar } from '../shell/TitleBar'
import { win } from '../win11'
import { Stage } from './Stage'

// Même charpente que l'application : le film est à la place du menu, le panneau blanc à celle des pages. À l'ouverture de
// session, l'un devient l'autre (voir les règles `view-transition` de global.css).
const useStyles = makeStyles({
  root: {
    display: 'grid',
    gridTemplateRows: `${TITLE_BAR_HEIGHT}px minmax(0, 1fr)`,
    gridTemplateColumns: 'minmax(0, 46fr) minmax(0, 54fr)',
    columnGap: win.gutter,
    height: '100vh',
    boxSizing: 'border-box',
    padding: `0 ${win.gutter} ${win.gutter}`,
    color: tokens.colorNeutralForeground1,
    backgroundColor: win.canvas
  },
  bar: { gridColumn: '1 / -1', margin: `0 -${win.gutter}` },
  stage: {
    minHeight: 0,
    overflow: 'hidden',
    borderRadius: win.radiusPanel,
    backgroundColor: '#000000',
    viewTransitionName: 'start-stage'
  },
  // Au lancement : le film occupe toute la fenêtre, puis se range à gauche.
  whole: { gridColumn: '1 / -1' },
  panel: {
    minHeight: 0,
    overflow: 'auto',
    display: 'grid',
    gridTemplateRows: 'minmax(max-content, 1fr) auto',
    justifyItems: 'center',
    alignItems: 'center',
    padding: '32px 32px 12px',
    boxSizing: 'border-box',
    backgroundColor: win.panel,
    border: `1px solid ${win.border}`,
    borderRadius: win.radiusPanel,
    viewTransitionName: 'start-panel'
  },
  site: { marginTop: '20px', color: win.textSecondary, fontWeight: tokens.fontWeightRegular }
})

/** Écrans de départ. Le film ne change pas de place dans l'arbre : il continue d'un écran à l'autre. */
export function StartLayout(props: { children?: ReactNode }) {
  const styles = useStyles()
  return (
    <div className={styles.root}>
      <TitleBar className={styles.bar} showName />
      <div className={mergeClasses(styles.stage, !props.children && styles.whole)}>
        <Stage />
      </div>
      {props.children ? (
        <main className={styles.panel}>
          {props.children}
          <SiteLink className={styles.site} subtle />
        </main>
      ) : null}
    </div>
  )
}

const useFormStyles = makeStyles({
  form: { display: 'flex', flexDirection: 'column', width: '380px', maxWidth: '100%' },
  // Pastille de l'étape en cours : elle glisse de la première à la seconde.
  steps: { display: 'flex', alignItems: 'center', gap: '6px', height: '20px', marginBottom: '20px' },
  step: { width: '8px', height: '8px', borderRadius: '4px', backgroundColor: win.track },
  current: { width: '28px', backgroundColor: tokens.colorBrandBackground, viewTransitionName: 'start-step' },
  count: { marginLeft: '6px', color: win.textSecondary, fontVariantNumeric: 'tabular-nums', viewTransitionName: 'start-count' },
  title: {
    margin: 0,
    width: 'fit-content',
    fontFamily: win.fontDisplay,
    fontSize: tokens.fontSizeHero700,
    lineHeight: tokens.lineHeightHero700,
    fontWeight: tokens.fontWeightSemibold,
    viewTransitionName: 'start-title'
  },
  fields: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalL, viewTransitionName: 'start-fields' },
  intro: { margin: '8px 0 12px', color: win.textSecondary, fontSize: '15px', lineHeight: '22px' }
})

/** Formulaire des deux étapes du premier lancement : pastilles, titre, champs, bouton. */
export function StartForm(props: {
  step: 1 | 2
  title: string
  intro: string
  onSubmit: () => void
  children: ReactNode
  /** Bouton principal, seul sur sa ligne. */
  action: ReactNode
  /** Autre chemin, sous le bouton principal. */
  other?: ReactNode
}) {
  const styles = useFormStyles()
  return (
    <form
      className={styles.form}
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        props.onSubmit()
      }}
    >
      <div className={styles.steps}>
        {([1, 2] as const).map((n) => (
          <span key={n} className={mergeClasses(styles.step, n === props.step && styles.current)} aria-hidden />
        ))}
        <span className={styles.count}>{t('guide.position', { n: props.step, total: 2 })}</span>
      </div>
      <h1 className={styles.title}>{props.title}</h1>
      <div className={styles.fields}>
        <p className={styles.intro}>{props.intro}</p>
        {props.children}
      </div>
      {props.action}
      {props.other}
    </form>
  )
}

/** Bouton principal des écrans de départ, sur toute la largeur : le libellé change, le bouton reste. */
export const useActionStyles = makeStyles({
  action: { marginTop: '24px', width: '100%', height: '40px', viewTransitionName: 'start-action' },
  other: { marginTop: '8px', width: '100%', height: '40px' }
})
