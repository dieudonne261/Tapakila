const KEY = 'tapakila.guideHeard'

/** La visite n'a encore jamais été ouverte sur ce PC. */
export const neverHeard = (): boolean => localStorage.getItem(KEY) === null
export const markHeard = (): void => localStorage.setItem(KEY, '1')
