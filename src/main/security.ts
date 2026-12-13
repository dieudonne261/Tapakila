import { app, session } from 'electron'
import { isTrustedSender, type TrustedOrigins } from './trusted'

/**
 * Durcissement : aucune nouvelle fenêtre, aucune navigation hors de l'application,
 * aucune webview, aucune permission (caméra, notifications…). À appeler une fois l'app prête.
 */
export function hardenApp(trusted: TrustedOrigins): void {
  app.on('web-contents-created', (_event, contents) => {
    contents.setWindowOpenHandler(() => ({ action: 'deny' }))
    contents.on('will-navigate', (event, url) => {
      if (!isTrustedSender(url, trusted)) event.preventDefault()
    })
    contents.on('will-attach-webview', (event) => event.preventDefault())
  })
  session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false))
}
