// Schémas zod partagés : le processus principal valide chaque appel, l'interface s'en sert pour ses formulaires.
import { z } from 'zod'

export const SettingsPatchSchema = z.strictObject({
  mica: z.boolean().optional(),
  businessName: z.string().trim().min(1).max(60).optional()
})
