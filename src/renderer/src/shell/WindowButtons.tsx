import { makeStyles, mergeClasses, tokens, Tooltip } from '@fluentui/react-components'
import {
  Dismiss20Regular,
  FullScreenMinimize20Regular,
  Subtract20Regular,
  type FluentIcon
} from '@fluentui/react-icons'
import type { WindowAction } from '../../../shared/api'
import { t, type MessageKey } from '../../../shared/i18n'
import { api } from '../api'
import { win } from '../win11'

// Comme les boutons de Windows 11 : 46 px de large, toute la hauteur de la barre, fermer en rouge au survol.
const useStyles = makeStyles({
  root: { display: 'flex', alignSelf: 'stretch', marginLeft: tokens.spacingHorizontalS },
  button: {
    display: 'grid',
    placeItems: 'center',
    width: '46px',
    height: '100%',
    padding: 0,
    border: 'none',
    backgroundColor: 'transparent',
    color: tokens.colorNeutralForeground1,
    fontSize: '20px',
    cursor: 'default',
    transitionProperty: 'background-color, color',
    transitionDuration: '120ms',
    transitionTimingFunction: tokens.curveEasyEase,
    ':hover': { backgroundColor: win.itemHover },
    ':active': { backgroundColor: win.itemSelected },
    ':focus-visible': { outline: `2px solid ${tokens.colorStrokeFocus2}`, outlineOffset: '-2px' }
  },
  close: {
    ':hover': { backgroundColor: '#C42B1C', color: '#FFFFFF' },
    ':active': { backgroundColor: '#C42B1CCC', color: '#FFFFFF' }
  }
})

const BUTTONS: { action: WindowAction; Icon: FluentIcon; label: MessageKey }[] = [
  { action: 'minimize', Icon: Subtract20Regular, label: 'shell.window.minimize' },
  { action: 'exitFullScreen', Icon: FullScreenMinimize20Regular, label: 'shell.window.exitFullScreen' },
  { action: 'close', Icon: Dismiss20Regular, label: 'shell.window.close' }
]

/** Réduire, quitter le plein écran, fermer : affichés en plein écran, où Windows masque ses propres boutons. */
export function WindowButtons() {
  const styles = useStyles()
  return (
    <div className={mergeClasses(styles.root, 'no-drag')}>
      {BUTTONS.map(({ action, Icon, label }) => (
        <Tooltip key={action} content={t(label)} relationship="label">
          <button
            type="button"
            className={mergeClasses(styles.button, action === 'close' && styles.close)}
            onClick={() => void api.app.window(action)}
          >
            <Icon aria-hidden />
          </button>
        </Tooltip>
      ))}
    </div>
  )
}
