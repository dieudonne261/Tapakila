/** Mica (`backgroundMaterial`) n'existe qu'à partir de Windows 11 22H2, build 22621. */
export function supportsMica(platform: string, release: string): boolean {
  if (platform !== 'win32') return false
  const build = Number(release.split('.')[2])
  return Number.isInteger(build) && build >= 22621
}
