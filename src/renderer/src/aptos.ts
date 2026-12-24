// Aptos est une police de Microsoft : ses fichiers ne sont ni dans le dépôt Git ni nécessaires à la compilation.
// S'ils sont présents dans assets/fonts, l'interface les utilise ; sinon elle s'affiche en Google Sans.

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

/** Déclare Aptos auprès du navigateur. Sans fichier, la liste est vide et rien n'est déclaré. */
export function registerAptos(): void {
  const files = import.meta.glob<string>('./assets/fonts/aptos*.ttf', { eager: true, query: '?url', import: 'default' })
  for (const { weight, url } of aptosFaces(files)) {
    document.fonts.add(new FontFace('Aptos', `url("${url}")`, { weight, display: 'block' }))
  }
}
