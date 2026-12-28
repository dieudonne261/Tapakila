import { Button, Spinner } from '@fluentui/react-components'
import { ArrowDownload24Regular } from '@fluentui/react-icons'
import { useEffect, useState } from 'react'
import { t } from '../../../../shared/i18n'
import { api } from '../../api'
import { SettingsCard } from '../../components/SettingsCard'
import { useUpdate } from '../../hooks/useUpdate'
import { useInstall } from '../../update/useInstall'

/** Version installée et mise à jour. */
export function UpdateCard() {
  const update = useUpdate()
  const install = useInstall()
  const [version, setVersion] = useState('')
  useEffect(() => {
    void api.app.info().then((res) => {
      if (res.ok) setVersion(res.value.version)
    })
  }, [])
  if (!update) return null
  const { status, percent } = update
  const busy = status === 'checking' || status === 'downloading'
  return (
    <SettingsCard
      guide="settings.updates"
      icon={<ArrowDownload24Regular />}
      title={t('update.title', { version })}
      description={t(`update.${status}`, { version: update.version ?? '', percent })}
      control={
        status === 'ready' ? (
          <Button appearance="primary" onClick={install}>
            {t('update.install')}
          </Button>
        ) : busy ? (
          <Spinner size="tiny" />
        ) : status === 'disabled' ? undefined : (
          <Button onClick={() => void api.update.check()}>{t('update.check')}</Button>
        )
      }
    />
  )
}
