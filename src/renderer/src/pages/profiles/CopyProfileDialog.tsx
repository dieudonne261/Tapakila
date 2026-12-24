import {
  Body1,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  makeStyles,
  MessageBar,
  MessageBarBody,
  tokens
} from '@fluentui/react-components'
import { useState } from 'react'
import type { ProfileCopyResult, ProfileView, RouterView } from '../../../../shared/api'
import { errorMessage, t } from '../../../../shared/i18n'
import { api } from '../../api'
import { useRouterStatuses } from '../../hooks/useRouterStatuses'

const useStyles = makeStyles({
  content: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalS, paddingTop: tokens.spacingVerticalS }
})

/** Copie d'un profil vers d'autres routeurs, avec le résultat de chacun. */
export function CopyProfileDialog(props: {
  router: RouterView
  routers: RouterView[]
  profile: ProfileView
  onClose: () => void
}) {
  const styles = useStyles()
  const statuses = useRouterStatuses()
  const [chosen, setChosen] = useState<ReadonlySet<number>>(new Set())
  const [busy, setBusy] = useState(false)
  const [results, setResults] = useState<ProfileCopyResult[] | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const others = props.routers.filter((r) => r.id !== props.router.id)
  const online = (id: number): boolean => statuses.get(id)?.state === 'online'
  const targets = [...chosen].filter(online)

  async function copy(): Promise<void> {
    setBusy(true)
    setFailure(null)
    const res = await api.profiles.copy({ routerId: props.router.id, id: props.profile.id, targets })
    setBusy(false)
    if (res.ok) setResults(res.value)
    else setFailure(res.code === 'INVALID_INPUT' ? t('profiles.copy.unusable') : errorMessage(res.code, res.detail))
  }

  const toggle = (id: number, on: boolean): void =>
    setChosen((s) => {
      const next = new Set(s)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })

  return (
    <Dialog open onOpenChange={(_e, data) => (data.open ? undefined : props.onClose())}>
      <DialogSurface>
        <DialogBody>
          <DialogTitle>{t('profiles.copy.title', { name: props.profile.name })}</DialogTitle>
          <DialogContent className={styles.content}>
            {results ? (
              results.map((r) => (
                <MessageBar key={r.routerId} intent={r.ok ? 'success' : 'error'} layout="multiline">
                  <MessageBarBody>
                    {t('profiles.copy.result', {
                      router: others.find((o) => o.id === r.routerId)?.name ?? '',
                      result: r.ok ? t('profiles.copy.done') : errorMessage(r.code ?? 'INTERNAL', r.detail)
                    })}
                  </MessageBarBody>
                </MessageBar>
              ))
            ) : (
              <>
                <Body1>{t(others.length === 0 ? 'profiles.copy.noOther' : 'profiles.copy.intro')}</Body1>
                {others.map((r) => (
                  <Checkbox
                    key={r.id}
                    label={online(r.id) ? r.name : t('profiles.copy.offline', { name: r.name })}
                    disabled={!online(r.id)}
                    checked={online(r.id) && chosen.has(r.id)}
                    onChange={(_e, d) => toggle(r.id, d.checked === true)}
                  />
                ))}
              </>
            )}
            {failure ? (
              <MessageBar intent="error" layout="multiline">
                <MessageBarBody>{failure}</MessageBarBody>
              </MessageBar>
            ) : null}
          </DialogContent>
          <DialogActions>
            <Button appearance={results ? 'primary' : 'secondary'} onClick={props.onClose}>
              {t(results ? 'profiles.copy.close' : 'common.cancel')}
            </Button>
            {results ? null : (
              <Button appearance="primary" disabled={busy || targets.length === 0} onClick={() => void copy()}>
                {t(busy ? 'profiles.copy.copying' : 'profiles.copy.action')}
              </Button>
            )}
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  )
}
