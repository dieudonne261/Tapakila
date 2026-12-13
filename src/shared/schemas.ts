// Schémas zod partagés : le processus principal valide chaque appel, l'interface s'en sert pour ses formulaires.
import { z } from 'zod'

const managerPassword = z.string().min(8).max(128)

export const SetupSchema = z.strictObject({
  managerName: z.string().trim().min(1).max(60),
  password: managerPassword
})

export const LoginSchema = z.strictObject({
  password: z.string().min(1).max(128)
})

export const ChangePasswordSchema = z.strictObject({
  current: z.string().min(1).max(128),
  next: managerPassword
})

export const SettingsPatchSchema = z.strictObject({
  mica: z.boolean().optional(),
  businessName: z.string().trim().min(1).max(60).optional()
})
