import { useEffect, useState } from 'react'
import { api } from '../api'
import { updateSettings, useUiSettings } from '../hooks/useUiSettings'
import type { Navigate } from '../shell/routes'
import { settled } from '../start/morph'
import { newsSince } from './news'
import { NewsDialog } from './NewsDialog'
import { WelcomeGuide } from './WelcomeDialog'

/** Bienvenue d'un nouveau commerce, ou nouveautés après une mise à jour : jamais les deux, chacune une seule fois. */
export function Welcome(props: { onNavigate: Navigate }) {
  const settings = useUiSettings()
  const [version, setVersion] = useState<string | null>(null)
  useEffect(() => {
    void settled()
      .then(() => api.app.info())
      .then((res) => res.ok && setVersion(res.value.version))
  }, [])
  if (!settings || version === null) return null

  const seen = (): void => void updateSettings({ seenVersion: version })
  if (settings.seenVersion === '') return <WelcomeGuide settings={settings} onNavigate={props.onNavigate} onFinish={seen} />
  const news = newsSince(settings.seenVersion, version)
  return news ? <NewsDialog news={news} settings={settings} onNavigate={props.onNavigate} onClose={seen} /> : null
}
