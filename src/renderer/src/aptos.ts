// Aptos est une police de Microsoft : ses fichiers ne sont ni dans le dépôt Git ni nécessaires à la compilation.
// S'ils sont présents dans assets/fonts, l'interface les utilise ; sinon, elle prend celle que Microsoft 365 a posée sur
// ce PC. À défaut des deux, elle s'affiche en Google Sans.
import type { LocalFont } from '../../shared/api'
import type { Result } from '../../shared/result'

const WEIGHTS: Record<string, string> = {
  'aptos.ttf': '400',
  'aptos-semibold.ttf': '600',
  'aptos-bold.ttf': '700'
}

export type AptosFace = { weight: string; url: string }

/** Graisses utilisées par l'interface parmi les fichiers trouvés (chemin → adresse). */
export function aptosFaces(files: Record<string, string>): AptosFace[] {
  return Object.entries(files).flatMap(([path, url]) => {
    const weight = WEIGHTS[path.split('/').at(-1) ?? '']
    return weight ? [{ weight, url }] : []
  })
}

/** Déclare Aptos auprès du navigateur, si elle est là. `local` : celle de ce PC. */
export function registerAptos(local: () => Promise<Result<LocalFont[]>>): void {
  const files = import.meta.glob<string>('./assets/fonts/aptos*.ttf', { eager: true, query: '?url', import: 'default' })
  const faces = aptosFaces(files)
  for (const { weight, url } of faces) {
    document.fonts.add(new FontFace('Aptos', `url("${url}")`, { weight, display: 'block' }))
  }
  if (faces.length > 0) return
  // Lue avant la première ligne de texte : le film d'ouverture ne montre que le logo.
  void local().then((res) => {
    if (!res.ok) return
    for (const { weight, data } of res.value) document.fonts.add(new FontFace('Aptos', new Uint8Array(data), { weight: String(weight) }))
  })
}
