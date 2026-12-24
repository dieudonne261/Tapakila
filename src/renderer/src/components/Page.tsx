import { makeStyles, tokens } from '@fluentui/react-components'
import { ChevronRight16Regular } from '@fluentui/react-icons'
import type { ReactNode } from 'react'
import { t } from '../../../shared/i18n'
import { win } from '../win11'

const useStyles = makeStyles({
  // Dans le grand panneau : marges larges, comme une page de document.
  root: {
    display: 'flex',
    flexDirection: 'column',
    gap: '28px',
    minHeight: '100%',
    boxSizing: 'border-box',
    padding: '36px 44px 44px'
  },
  // En-tête : fil d'Ariane (sous-pages), grand titre, sous-titre, actions alignées en bas à droite.
  header: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: tokens.spacingHorizontalL
  },
  heading: { display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0 },
  subtitle: {
    margin: 0,
    color: tokens.colorNeutralForeground2,
    fontSize: tokens.fontSizeBase400,
    lineHeight: tokens.lineHeightBase400
  },
  crumbs: {
    display: 'flex',
    alignItems: 'center',
    gap: '2px',
    margin: 0,
    padding: 0,
    listStyle: 'none',
    color: win.textSecondary,
    fontSize: tokens.fontSizeBase300,
    lineHeight: tokens.lineHeightBase300
  },
  parent: {
    font: 'inherit',
    color: 'inherit',
    background: 'none',
    border: 'none',
    // 24 px de haut : cible minimale au clic.
    padding: '2px 4px',
    marginLeft: '-4px',
    borderRadius: '6px',
    cursor: 'pointer',
    ':hover': { color: tokens.colorNeutralForeground1, backgroundColor: win.itemHover },
    ':focus-visible': { outline: `2px solid ${tokens.colorStrokeFocus2}` }
  },
  chevron: { display: 'flex', flexShrink: 0 },
  title: {
    margin: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    fontFamily: win.fontDisplay,
    fontSize: tokens.fontSizeHero800,
    lineHeight: tokens.lineHeightHero800,
    fontWeight: tokens.fontWeightSemibold,
    letterSpacing: '-0.01em'
  },
  actions: { display: 'flex', alignItems: 'center', gap: tokens.spacingHorizontalS, flexShrink: 0 },
  body: { flexGrow: 1, display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalL }
})

/** Page de la zone de travail : fil d'Ariane (sous-pages), titre, sous-titre, actions, puis contenu pleine largeur. */
export function Page(props: {
  title: string
  /** Ligne sous le titre (date, résumé). */
  subtitle?: ReactNode
  parent?: { label: string; onClick: () => void }
  actions?: ReactNode
  children?: ReactNode
}) {
  const styles = useStyles()
  return (
    <div className={styles.root}>
      <div className={styles.header}>
        <div className={styles.heading}>
          {props.parent ? (
            <nav aria-label={t('common.breadcrumb')}>
              <ol className={styles.crumbs}>
                <li>
                  <button type="button" className={styles.parent} onClick={props.parent.onClick}>
                    {props.parent.label}
                  </button>
                </li>
                <li className={styles.chevron} aria-hidden>
                  <ChevronRight16Regular />
                </li>
                <li aria-current="page">{props.title}</li>
              </ol>
            </nav>
          ) : null}
          <h1 className={styles.title}>{props.title}</h1>
          {props.subtitle ? <p className={styles.subtitle}>{props.subtitle}</p> : null}
        </div>
        {props.actions ? <div className={styles.actions}>{props.actions}</div> : null}
      </div>
      <div className={styles.body}>{props.children}</div>
    </div>
  )
}
