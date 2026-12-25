import type { StepId } from './steps'

const FILES = import.meta.glob<string>('./voix/*.ogg', { eager: true, query: '?url', import: 'default' })

/** Adresse de la voix d'une étape. Les voix sont dans le logiciel : aucune connexion à Internet. */
export const voiceUrl = (id: StepId): string => FILES[`./voix/${id}.ogg`] ?? ''
