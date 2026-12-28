// Schémas zod partagés : le processus principal valide chaque appel, l'interface s'en sert pour ses formulaires.
import { z } from 'zod'
import { ACCESS_ACTIONS, CASH_MOVES, CASH_OUTPUTS, EXPIRE_MODES, EXPORT_FORMATS, TICKET_ACTIONS } from './api'
import { durationSeconds } from './duration'
import { isIp, normalMac } from './network'
import { isDay, PERIOD_KINDS } from './periods'
import { SHEET_MODELS } from './print'
import { CODE_KINDS, MAX_CODE_LENGTH, MIN_CODE_LENGTH, minLength } from './ticket-codes'

/** Écrite telle quelle après les montants : « 1 500 Ar », « 12,50 € ». */
const currency = z.string().trim().min(1).max(8)
const managerPassword = z.string().min(8).max(128)

export const SetupSchema = z.strictObject({
  managerName: z.string().trim().min(1).max(60),
  password: managerPassword
})

export const LoginSchema = z.strictObject({
  password: z.string().min(1).max(128)
})

export const ImportSchema = z.strictObject({
  password: z.string().min(1).max(128).nullable()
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
  currency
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
  currency: currency.optional(),
  theme: z.enum(['system', 'light', 'dark']).optional(),
  ticketContact: z.string().trim().max(45).optional(),
  seenVersion: z.string().max(20).regex(/^\d+\.\d+\.\d+$/).optional()
})

export const RouterTicketInfoSchema = z.strictObject({
  id,
  wifiName: z.string().trim().max(32),
  loginAddress: z
    .string()
    .trim()
    .transform((text) => text.replace(/^http:\/\//i, '').replace(/\/$/, ''))
    .pipe(
      z
        .string()
        .max(40)
        .regex(/^(?:[A-Za-z0-9.-]+(?::\d{1,5})?(?:\/[A-Za-z0-9._/-]*)?)?$/)
    )
})

export const PrintPrepareSchema = z.strictObject({ id, model: z.enum(SHEET_MODELS) })
export const PrintSampleSchema = z.strictObject({ model: z.enum(SHEET_MODELS) })

const MAX_VALIDITY_SECONDS = 3650 * 86400

const rateLimitText = z
  .string()
  .trim()
  .max(120)
  .regex(/^(?:\d{1,10}[kKMG]?\/\d{1,10}[kKMG]?(?: [0-9kKMGsm:/ ]+)?)?$/)

/** Le nom et la validité entrent dans des scripts du routeur : aucun caractère spécial. */
export const ProfileInputSchema = z
  .strictObject({
    name: z
      .string()
      .trim()
      .min(1)
      .max(40)
      .regex(/^[A-Za-z0-9 ._-]+$/),
    rateLimit: rateLimitText,
    sharedUsers: z.number().int().min(1).max(10000).nullable(),
    expire: z.enum(EXPIRE_MODES),
    validity: z.string().trim().max(20),
    price: z.number().min(0).max(1_000_000_000),
    lockMac: z.boolean()
  })
  .superRefine((profile, ctx) => {
    if (profile.expire === 'none') return
    const seconds = durationSeconds(profile.validity)
    if (seconds === null || seconds > MAX_VALIDITY_SECONDS) {
      ctx.addIssue({ code: 'custom', path: ['validity'], message: 'validity' })
    }
  })

const rosId = z.string().regex(/^\*[0-9A-Fa-f]{1,8}$/)

export const ProfilesListSchema = z.strictObject({ routerId: id })
export const ProfileCreateSchema = z.strictObject({ routerId: id, profile: ProfileInputSchema })
export const ProfileUpdateSchema = z.strictObject({ routerId: id, id: rosId, profile: ProfileInputSchema })
export const ProfileRemoveSchema = z.strictObject({ routerId: id, id: rosId })
export const ProfileCopySchema = z.strictObject({ routerId: id, id: rosId, targets: z.array(id).min(1).max(100) })

export const TicketBatchSchema = z
  .strictObject({
    routerId: id,
    profile: z.string().min(1).max(100),
    quantity: z.number().int().min(1).max(500),
    mode: z.enum(['code', 'pair']),
    kind: z.enum(CODE_KINDS),
    length: z.number().int().min(MIN_CODE_LENGTH).max(MAX_CODE_LENGTH),
    prefix: z
      .string()
      .trim()
      .max(6)
      .regex(/^[A-Za-z0-9]*$/),
    note: z
      .string()
      .trim()
      .max(30)
      .regex(/^[A-Za-z0-9 ._-]*$/),
    timeLimit: z
      .string()
      .trim()
      .max(20)
      .refine((text) => text === '' || (durationSeconds(text) ?? Infinity) <= MAX_VALIDITY_SECONDS),
    dataLimit: z.number().int().min(1).max(1024 ** 5).nullable()
  })
  .superRefine((batch, ctx) => {
    if (batch.length < minLength(batch.kind, batch.quantity)) {
      ctx.addIssue({ code: 'custom', path: ['length'], message: 'length' })
    }
  })

const hotspotUser = z.string().min(1).max(200)

export const ClientDisconnectSchema = z.strictObject({ routerId: id, id: rosId, user: hotspotUser })
export const TicketActionSchema = z.strictObject({ routerId: id, user: hotspotUser, action: z.enum(TICKET_ACTIONS) })
export const HostRemoveSchema = z.strictObject({
  routerId: id,
  id: rosId,
  mac: z.string().regex(/^(?:[0-9A-Fa-f]{2}:){5}[0-9A-Fa-f]{2}$/)
})

export const AccessAddSchema = z.strictObject({
  routerId: id,
  mac: z.string().transform((text, ctx) => {
    const mac = normalMac(text)
    if (mac === null) ctx.addIssue({ code: 'custom', message: 'mac' })
    return mac ?? z.NEVER
  }),
  type: z.enum(['bypassed', 'blocked']),
  name: z
    .string()
    .trim()
    .min(1)
    .max(40)
    .regex(/^[^\p{Cc}]*$/u)
})
/** MAC et adresse telles qu'affichées : elles prouvent que la ligne est toujours la même. */
const shownText = z.string().max(100)
export const AccessChangeSchema = z.strictObject({
  routerId: id,
  id: rosId,
  mac: shownText,
  address: shownText,
  action: z.enum(ACCESS_ACTIONS)
})
export const LeaseChangeSchema = z.strictObject({ routerId: id, id: rosId, mac: shownText, fixed: z.boolean() })
export const CookieRemoveSchema = z.strictObject({ routerId: id, id: rosId, user: z.string().max(200) })

export const SalesQuerySchema = z.strictObject({
  kind: z.enum(PERIOD_KINDS),
  day: z.string().refine(isDay),
  routerId: id.nullable(),
  currency: z.string().max(8).nullable()
})
export const SaleCancelSchema = z.strictObject({ id, reason: z.string().trim().min(3).max(100) })
export const SalesExportSchema = z.strictObject({ query: SalesQuerySchema, format: z.enum(EXPORT_FORMATS) })

/** Deux décimales au plus ; les devises sans centimes sont vérifiées à la saisie (`parseAmount`). */
const cash = z
  .number()
  .min(0)
  .max(1_000_000_000)
  .refine((amount) => Math.round(amount * 100) / 100 === amount)

export const CashOpenSchema = z.strictObject({ float: cash })
export const CashMoveSchema = z.strictObject({
  kind: z.enum(CASH_MOVES),
  amount: cash.refine((amount) => amount > 0),
  reason: z.string().trim().min(3).max(100)
})
export const CashCloseSchema = z.strictObject({
  counted: cash,
  unused: cash,
  comment: z.string().trim().max(300),
  expected: z.number()
})
const day = z.string().refine(isDay)
export const CashHistorySchema = z.strictObject({ day })
export const CashRoutersSchema = z.strictObject({ ids: z.array(id).max(1000) })
export const CashPrintSchema = z.strictObject({
  target: z.union([z.strictObject({ id }), z.strictObject({ day })]),
  output: z.enum(CASH_OUTPUTS)
})

const ipOrEmpty = z.string().trim().refine((text) => text === '' || isIp(text))
const tracking = z.strictObject({
  phone: z.string().trim().max(30).regex(/^[0-9+ ()./-]*$/),
  monthly: cash,
  dueOn: day
})
/** Ni espace ni accent : retapé dans la box de l'abonné. */
const pppPassword = z.string().min(6).max(64).regex(/^[\x21-\x7e]+$/)
const pppFields = {
  routerId: id,
  profile: z.string().min(1).max(100),
  address: ipOrEmpty,
  /** `null` : compte sans suivi des paiements. */
  tracking: tracking.nullable()
}
export const SubscriberCreateSchema = z.strictObject({
  ...pppFields,
  name: z.string().trim().min(1).max(40).regex(/^[A-Za-z0-9._@-]+$/),
  password: pppPassword
})
/** `password: null` = inchangé. */
export const SubscriberUpdateSchema = z.strictObject({ ...pppFields, id: rosId, name: shownText, password: pppPassword.nullable() })
export const SubscriberEnableSchema = z.strictObject({ routerId: id, id: rosId, name: shownText, enabled: z.boolean() })
/** `id: null` = compte déjà absent du routeur. */
export const SubscriberRemoveSchema = z.strictObject({ routerId: id, id: rosId.nullable(), name: shownText })
export const PppDisconnectSchema = z.strictObject({ routerId: id, id: rosId, name: shownText })

export const PppProfileSchema = z.strictObject({
  name: z.string().trim().min(1).max(40).regex(/^[A-Za-z0-9 ._-]+$/),
  rateLimit: rateLimitText,
  localAddress: z.string().trim().max(100),
  remoteAddress: z.string().trim().max(100)
})
/** `id: null` = nouveau profil. */
export const PppProfileSaveSchema = z.strictObject({ routerId: id, id: rosId.nullable(), profile: PppProfileSchema })
export const PppProfileRemoveSchema = z.strictObject({ routerId: id, id: rosId, name: shownText })

export const PaySchema = z.strictObject({ subscriberId: id, months: z.number().int().min(1).max(12), amount: cash, dueOn: day })
export const PaymentsSchema = z.strictObject({ subscriberId: id })
