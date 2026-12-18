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

const id = z.number().int().min(1)
const host = z
  .string()
  .trim()
  .min(1)
  .max(253)
  .regex(/^[A-Za-z0-9.-]+$/)
const port = z.number().int().min(1).max(65535)
const username = z.string().trim().min(1).max(64)
// Mot de passe de routeur : jamais nettoyé (les espaces comptent), vide permis (valeur d'usine).
const routerPassword = z.string().max(128)

const routerFields = {
  name: z.string().trim().min(1).max(40),
  host,
  port,
  useTls: z.boolean(),
  username,
  password: routerPassword,
  hotspotName: z.string().trim().max(40),
  currency: z.string().trim().min(1).max(8)
}

export const RouterInputSchema = z.strictObject(routerFields)

/** `password: null` = mot de passe inchangé. */
export const RouterUpdateSchema = z.strictObject({ ...routerFields, id, password: routerPassword.nullable() })

/** `password: null` = mot de passe enregistré du routeur `id`. */
export const RouterTestSchema = z.strictObject({
  id: id.nullable(),
  host,
  port,
  useTls: z.boolean(),
  username,
  password: routerPassword.nullable()
})

export const IdSchema = z.strictObject({ id })

export const SettingsPatchSchema = z.strictObject({
  mica: z.boolean().optional(),
  businessName: z.string().trim().min(1).max(60).optional(),
  theme: z.enum(['system', 'light', 'dark']).optional()
})

export const WindowActionSchema = z.enum(['minimize', 'exitFullScreen', 'close'])
