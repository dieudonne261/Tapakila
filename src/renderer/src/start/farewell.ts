import { createContext, useContext } from 'react'

export const Farewell = createContext<(leaving?: boolean) => void>(() => undefined)
/**
 * Referme l'application sur le film, avant qu'elle ne se ferme pour de bon (données remplacées, mise à jour).
 * `false` : elle revient, la fermeture n'a pas eu lieu.
 */
export const useFarewell = (): ((leaving?: boolean) => void) => useContext(Farewell)
