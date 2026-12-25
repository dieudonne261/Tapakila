import { Body1, Body1Strong, makeStyles, mergeClasses, tokens } from '@fluentui/react-components'
import { ChevronRight20Regular } from '@fluentui/react-icons'
import type { ReactElement, ReactNode } from 'react'
import type { StepId } from '../guide/steps'
import { win } from '../win11'

const useStyles = makeStyles({
  card: {
    display: 'grid',
    gridTemplateColumns: 'auto minmax(0, 1fr) auto',
    alignItems: 'center',
    columnGap: tokens.spacingHorizontalL,
    minHeight: '68px',
    padding: `${tokens.spacingVerticalM} ${tokens.spacingHorizontalL}`,
    boxSizing: 'border-box',
    width: '100%',
    backgroundColor: win.card,
    border: `1px solid ${win.cardStroke}`,
    borderRadius: win.radiusCard,
    boxShadow: win.shadow,
    color: tokens.colorNeutralForeground1,
    textAlign: 'left',
    fontFamily: 'inherit'
  },
  noIcon: { gridTemplateColumns: 'minmax(0, 1fr) auto' },
  clickable: {
    cursor: 'pointer',
    transitionProperty: 'background-color, border-color',
    transitionDuration: '150ms',
    transitionTimingFunction: tokens.curveEasyEase,
    ':hover': { backgroundColor: win.cardHover },
    ':active': { backgroundColor: win.cardPressed },
    ':focus-visible': {
      outline: `2px solid ${tokens.colorStrokeFocus2}`,
      outlineOffset: '1px'
    }
  },
  icon: {
    display: 'flex',
    fontSize: '20px',
    color: tokens.colorNeutralForeground1
  },
  text: { display: 'flex', flexDirection: 'column', minWidth: 0 },
  description: { color: win.textSecondary },
  control: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalM,
    justifySelf: 'end'
  },
  chevron: { color: win.textSecondary },
  below: { gridColumn: '1 / -1', paddingTop: tokens.spacingVerticalM }
})

export interface SettingsCardProps {
  icon?: ReactElement
  title: string
  description?: string
  /** Contrôle aligné à droite (interrupteur, champ, bouton). */
  control?: ReactNode
  /** Contenu sous l'en-tête (formulaire). */
  children?: ReactNode
  /** Carte qui mène à une sous-page : toute la carte devient un bouton avec un chevron. */
  onClick?: () => void
  className?: string
  /** Étape du guide vocal qui explique cette carte. */
  guide?: StepId
}

/** Carte de réglage de Windows 11 : icône, titre, description, contrôle à droite. */
export function SettingsCard(props: SettingsCardProps) {
  const styles = useStyles()
  const className = mergeClasses(
    styles.card,
    !props.icon && styles.noIcon,
    props.onClick && styles.clickable,
    props.className
  )
  const content = (
    <>
      {props.icon ? (
        <span className={styles.icon} aria-hidden>
          {props.icon}
        </span>
      ) : null}
      <span className={styles.text}>
        <Body1>{props.title}</Body1>
        {props.description ? <Body1 className={styles.description}>{props.description}</Body1> : null}
      </span>
      <span className={styles.control}>
        {props.control}
        {props.onClick ? <ChevronRight20Regular className={styles.chevron} aria-hidden /> : null}
      </span>
      {props.children ? <div className={styles.below}>{props.children}</div> : null}
    </>
  )
  if (props.onClick) {
    return (
      <button type="button" className={className} data-guide={props.guide} onClick={props.onClick}>
        {content}
      </button>
    )
  }
  return <section className={className} data-guide={props.guide}>{content}</section>
}

const useGroupStyles = makeStyles({
  group: { display: 'flex', flexDirection: 'column', gap: '6px' },
  title: { marginBottom: tokens.spacingVerticalXS }
})

/** Groupe de cartes : 6 px entre les cartes, titre facultatif au-dessus. */
export function SettingsGroup(props: { title?: string; guide?: StepId; children: ReactNode }) {
  const styles = useGroupStyles()
  return (
    <div
      className={styles.group}
      role={props.title ? 'group' : undefined}
      aria-label={props.title}
      data-guide={props.guide}
    >
      {props.title ? <Body1Strong className={styles.title}>{props.title}</Body1Strong> : null}
      {props.children}
    </div>
  )
}
