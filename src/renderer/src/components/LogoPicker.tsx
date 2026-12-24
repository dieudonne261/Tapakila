import { Button, makeStyles, MessageBar, MessageBarBody, tokens } from '@fluentui/react-components'
import { useEffect, useState } from 'react'
import { errorMessage, t } from '../../../shared/i18n'
import type { Result } from '../../../shared/result'
import { api } from '../api'
import { win } from '../win11'

const useStyles = makeStyles({
  root: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalS },
  row: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: tokens.spacingHorizontalS },
  // Fond blanc dans les deux thèmes : comme sur le papier.
  paper: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '112px',
    height: '64px',
    boxSizing: 'border-box',
    padding: '6px',
    backgroundColor: '#fff',
    border: `1px solid ${win.cardStroke}`,
    borderRadius: win.radiusControl
  },
  image: { maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }
})

/** Logo du commerce, enregistré dès qu'il est choisi. */
export function LogoPicker() {
  const styles = useStyles()
  const [logo, setLogo] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  async function run(call: Promise<Result<string | null>>): Promise<void> {
    setBusy(true)
    const res = await call
    setBusy(false)
    if (res.ok) setLogo(res.value)
    setFailure(res.ok ? null : errorMessage(res.code, res.detail))
  }
  useEffect(() => void run(api.business.logo()), [])

  return (
    <div className={styles.root}>
      <div className={styles.row}>
        {logo ? (
          <span className={styles.paper}>
            <img className={styles.image} src={logo} alt={t('business.logoAlt')} />
          </span>
        ) : null}
        <Button disabled={busy} onClick={() => void run(api.business.chooseLogo())}>
          {t(logo ? 'business.logoChange' : 'business.logoChoose')}
        </Button>
        {logo ? (
          <Button appearance="subtle" disabled={busy} onClick={() => void run(api.business.removeLogo())}>
            {t('business.logoRemove')}
          </Button>
        ) : null}
      </div>
      {failure ? (
        <MessageBar intent="error" layout="multiline">
          <MessageBarBody>{failure}</MessageBarBody>
        </MessageBar>
      ) : null}
    </div>
  )
}
