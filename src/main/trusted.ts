export interface TrustedOrigins {
  /** Origine du serveur de dev Vite, ou null en production. */
  devOrigin: string | null
  /** URL file:// de la page de l'application compilée. */
  rendererFileUrl: string
}

/** Vrai si `url` est la page de l'application (ou le serveur de dev en dev). */
export function isTrustedSender(url: string, trusted: TrustedOrigins): boolean {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return false
  }
  if (trusted.devOrigin !== null && parsed.protocol !== 'file:') {
    try {
      return parsed.origin === new URL(trusted.devOrigin).origin
    } catch {
      return false
    }
  }
  if (parsed.protocol !== 'file:') return false
  parsed.hash = ''
  parsed.search = ''
  try {
    return parsed.href === new URL(trusted.rendererFileUrl).href
  } catch {
    return false
  }
}
