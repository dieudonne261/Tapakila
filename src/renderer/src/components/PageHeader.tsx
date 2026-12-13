import { makeStyles, mergeClasses, tokens } from '@fluentui/react-components'
import { ChevronRight20Regular } from '@fluentui/react-icons'
import type { ReactNode } from 'react'
import { t } from '../../../shared/i18n'
import { win } from '../win11'

const useStyles = makeStyles({
  root: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.spacingHorizontalL,
    marginBottom: tokens.spacingVerticalXXL
  },
  title: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalS,
    margin: 0,
    fontFamily: win.fontDisplay,
    fontSize: tokens.fontSizeHero700,
    lineHeight: tokens.lineHeightHero700,
    fontWeight: tokens.fontWeightSemibold,
    minWidth: 0
  },
  parent: {
    font: 'inherit',
    color: win.textSecondary,
    background: 'none',
    border: 'none',
    padding: `0 ${tokens.spacingHorizontalXXS}`,
    borderRadius: win.radiusControl,
    cursor: 'pointer',
    ':hover': { color: tokens.colorNeutralForeground1 },
    ':focus-visible': { outline: `2px solid ${tokens.colorStrokeFocus2}` }
  },
  chevron: { color: win.textSecondary, flexShrink: 0 },
  current: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap'
  },
  actions: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalS,
    flexShrink: 0
  }
})

/** Titre de page de 28 px ; avec `parent`, fil d'Ariane comme dans Paramètres (« Réglages › Routeurs »). */
export function PageHeader(props: {
  title: string
  parent?: { label: string; onClick: () => void }
  actions?: ReactNode
  className?: string
}) {
  const styles = useStyles()
  return (
    <div className={mergeClasses(styles.root, props.className)}>
      {props.parent ? (
        <nav aria-label={t('common.breadcrumb')}>
          <h1 className={styles.title}>
            <button type="button" className={styles.parent} onClick={props.parent.onClick}>
              {props.parent.label}
            </button>
            <ChevronRight20Regular className={styles.chevron} aria-hidden />
            <span className={styles.current} aria-current="page">
              {props.title}
            </span>
          </h1>
        </nav>
      ) : (
        <h1 className={styles.title}>{props.title}</h1>
      )}
      {props.actions ? <div className={styles.actions}>{props.actions}</div> : null}
    </div>
  )
}
