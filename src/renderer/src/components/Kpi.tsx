import { Body1, makeStyles, tokens } from '@fluentui/react-components'
import type { FluentIcon } from '@fluentui/react-icons'
import type { ReactNode } from 'react'
import type { StepId } from '../guide/steps'
import { win } from '../win11'

const useStyles = makeStyles({
  // Indicateurs : une ligne de cartes égales, icône et libellé, grand chiffre, détail.
  kpis: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
    gap: tokens.spacingHorizontalL
  },
  kpi: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalS,
    padding: '24px 28px',
    backgroundColor: win.card,
    border: `1px solid ${win.cardStroke}`,
    borderRadius: win.radiusCard
  },
  kpiLabel: { display: 'flex', alignItems: 'center', gap: tokens.spacingHorizontalS, color: win.textSecondary },
  kpiIcon: { display: 'flex', fontSize: '20px', color: tokens.colorNeutralForeground1 },
  kpiValue: {
    margin: 0,
    fontFamily: win.fontDisplay,
    fontSize: tokens.fontSizeHero800,
    lineHeight: tokens.lineHeightHero800,
    fontWeight: tokens.fontWeightSemibold
  },
  secondary: { color: win.textSecondary }
})

export function KpiRow(props: { children: ReactNode }) {
  return <div className={useStyles().kpis}>{props.children}</div>
}

/** Indicateur : icône et libellé, grand chiffre, détail. */
export function Kpi(props: { icon: FluentIcon; label: string; value: string; detail: string; guide?: StepId; children?: ReactNode }) {
  const styles = useStyles()
  const Icon = props.icon
  return (
    <section className={styles.kpi} aria-label={props.label} data-guide={props.guide}>
      <Body1 className={styles.kpiLabel}>
        <span className={styles.kpiIcon} aria-hidden>
          <Icon />
        </span>
        {props.label}
      </Body1>
      <p className={styles.kpiValue}>{props.value}</p>
      {props.children}
      <Body1 className={styles.secondary}>{props.detail}</Body1>
    </section>
  )
}
