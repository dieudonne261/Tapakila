import { makeStyles, tokens } from '@fluentui/react-components'
import { ChevronRight16Regular } from '@fluentui/react-icons'
import type { ReactNode } from 'react'
import { t } from '../../../shared/i18n'
import { win } from '../win11'

const useStyles = makeStyles({
  root: { display: 'flex', flexDirection: 'column', minHeight: '100%' },
  // Barre d'outils de la page, comme la barre de titre d'un éditeur de VS Code : titre ou fil d'Ariane, actions à droite.
  toolbar: {
    position: 'sticky',
    top: 0,
    zIndex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.spacingHorizontalL,
    minHeight: '48px',
    padding: `0 ${tokens.spacingHorizontalXXL}`,
    boxSizing: 'border-box',
    backgroundColor: win.editor,
    borderBottom: `1px solid ${win.border}`
  },
  title: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalXS,
    minWidth: 0,
    margin: 0,
    fontFamily: win.fontDisplay,
    fontSize: tokens.fontSizeBase500,
    lineHeight: tokens.lineHeightBase500,
    fontWeight: tokens.fontWeightSemibold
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
  current: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  actions: { display: 'flex', alignItems: 'center', gap: tokens.spacingHorizontalS, flexShrink: 0 },
  // Contenu sur toute la largeur de la zone de travail.
  body: {
    flexGrow: 1,
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalL,
    padding: `${tokens.spacingVerticalXL} ${tokens.spacingHorizontalXXL}`
  }
})

/** Page de la zone de travail : barre d'outils (titre, fil d'Ariane, actions) puis contenu pleine largeur. */
export function Page(props: {
  title: string
  parent?: { label: string; onClick: () => void }
  actions?: ReactNode
  children?: ReactNode
}) {
  const styles = useStyles()
  return (
    <div className={styles.root}>
      <div className={styles.toolbar}>
        {props.parent ? (
          <nav aria-label={t('common.breadcrumb')}>
            <h1 className={styles.title}>
              <button type="button" className={styles.parent} onClick={props.parent.onClick}>
                {props.parent.label}
              </button>
              <ChevronRight16Regular className={styles.chevron} aria-hidden />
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
      <div className={styles.body}>{props.children}</div>
    </div>
  )
}
