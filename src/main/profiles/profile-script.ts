// Scripts RouterOS des profils, écrits pour Tapakila. Seul le format des données (en-tête, date d'expiration dans le
// commentaire du ticket, vente enregistrée) est commun avec Mikhmon, qui doit pouvoir relire nos profils.
import type { ExpireMode, ProfileInput, ScriptOrigin } from '../../shared/api'
import { durationSeconds } from '../../shared/duration'

const MARK = '# Tapakila'
const MODE_CODES: Record<Exclude<ExpireMode, 'none'>, string> = {
  remove: 'rem',
  'remove-record': 'remc',
  block: 'ntf',
  'block-record': 'ntfc'
}
const MONTHS = 'janfebmaraprmayjunjulaugsepoctnovdec'

export interface ParsedScript {
  origin: ScriptOrigin
  expire: ExpireMode
  price: number | null
  validity: string
  /** Second prix de Mikhmon, conservé tel quel. */
  secondPrice: string
  lockMac: boolean
}

const isNumber = (text: string): boolean => /^\d+(\.\d+)?$/.test(text)

/** Lit le script de connexion d'un profil, qu'il vienne de Tapakila, de Mikhmon ou d'ailleurs. */
export function parseOnLogin(script: string): ParsedScript {
  const header = /^\s*:put \(",([^"]*)"\)/.exec(script)
  if (!header) {
    const origin = script.trim() === '' ? 'none' : 'other'
    return { origin, expire: 'none', price: null, validity: '', secondPrice: '0', lockMac: false }
  }
  const [mode = '', price = '', validity = '', second = '', , lock = ''] = (header[1] ?? '').split(',').map((f) => f.trim())
  const known = Object.entries(MODE_CODES).find(([, code]) => code === mode)
  return {
    origin: script.includes(MARK) ? 'tapakila' : 'mikhmon',
    expire: known ? (known[0] as ExpireMode) : 'none',
    price: isNumber(price) ? Number(price) : null,
    validity: known ? validity : '',
    secondPrice: isNumber(second) ? second : '0',
    lockMac: lock === 'Enable'
  }
}

/** Nombre écrit sur deux chiffres : « 1 » devant évite toute lecture de « 08 » en octal. */
const twoDigits = (source: string, from: number): string =>
  `([:tonum ("1" . [:pick ${source} ${from} ${from + 2}])] - 100)`
const pad = (expr: string): string => `[:pick [:tostr (100 + ${expr})] 1 3]`

/** Lit `mmm/jj/aaaa` (RouterOS 6) dans les variables Y, M, D du préfixe. */
const readOldDate = (source: string, p: string): string[] => [
  `:set ${p}Y [:tonum [:pick ${source} 7 11]];`,
  `:set ${p}M (([:find $tkMonths [:pick ${source} 0 3]] / 3) + 1);`,
  `:set ${p}D ${twoDigits(source, 4)};`
]

const seconds = (source: string, at: number): string =>
  `(((${twoDigits(source, at)} * 3600) + (${twoDigits(source, at + 3)} * 60)) + ${twoDigits(source, at + 6)})`

/** Date et heure du routeur : tkY, tkM, tkD, tkS (secondes depuis minuit). */
const CLOCK: string[] = [
  `:local tkMonths "${MONTHS}";`,
  ':local tkDate [:tostr [/system clock get date]];',
  ':local tkTime [:tostr [/system clock get time]];',
  ':local tkY 0;',
  ':local tkM 0;',
  ':local tkD 0;',
  ':if ([:pick $tkDate 4 5] = "-") do={',
  ':set tkY [:tonum [:pick $tkDate 0 4]];',
  `:set tkM ${twoDigits('$tkDate', 5)};`,
  `:set tkD ${twoDigits('$tkDate', 8)};`,
  '} else={',
  ...readOldDate('$tkDate', 'tk'),
  '}',
  `:local tkS ${seconds('$tkTime', 0)};`
]

const dateText = `([:pick $tkMonths (($tkM - 1) * 3) ($tkM * 3)] . "/" . ${pad('$tkD')} . "/" . $tkY)`

/** Ajoute la validité à la date lue, mois et années bissextiles compris. */
function addValidity(total: number): string[] {
  return [
    `:set tkD ($tkD + ${Math.floor(total / 86400)});`,
    `:set tkS ($tkS + ${total % 86400});`,
    ':if ($tkS >= 86400) do={',
    ':set tkS ($tkS - 86400);',
    ':set tkD ($tkD + 1);',
    '}',
    ':local tkGo true;',
    ':while ($tkGo) do={',
    ':local tkLen [:tonum [:pick "312831303130313130313031" (($tkM - 1) * 2) ($tkM * 2)]];',
    ':if (($tkM = 2) and ((($tkY / 4) * 4) = $tkY)) do={',
    ':set tkLen 29;',
    '}',
    ':if ($tkD > $tkLen) do={',
    ':set tkD ($tkD - $tkLen);',
    ':set tkM ($tkM + 1);',
    ':if ($tkM > 12) do={',
    ':set tkM 1;',
    ':set tkY ($tkY + 1);',
    '}',
    '} else={',
    ':set tkGo false;',
    '}',
    '}'
  ]
}

/** Script exécuté par le routeur à chaque connexion d'un ticket du profil. */
export function buildOnLogin(input: ProfileInput, secondPrice: string): string {
  const lock = input.lockMac ? 'Enable' : 'Disable'
  const user = [
    MARK,
    ':local tkUser $user;',
    ':local tkMac $"mac-address";',
    ':local tkId [/ip hotspot user find where name=$tkUser];'
  ]
  const lockLine = input.lockMac ? ['/ip hotspot user set $tkId mac-address=$tkMac;'] : []
  if (input.expire === 'none') {
    const header = `:put (",,${input.price},,${secondPrice},noexp,${lock},");`
    return [header, ...(input.lockMac ? [...user, ...lockLine] : [MARK])].join('\n')
  }

  const total = durationSeconds(input.validity) ?? 0
  const record = input.expire.endsWith('-record')
  return [
    `:put (",${MODE_CODES[input.expire]},${input.price},${input.validity},${secondPrice},,${lock},");`,
    ...user,
    ':local tkNote [:tostr [/ip hotspot user get $tkId comment]];',
    ':local tkMark [:pick $tkNote 0 2];',
    // Première connexion seulement : ensuite, le commentaire contient la date d'expiration.
    ':if (($tkNote = "") or ($tkMark = "vc") or ($tkMark = "up")) do={',
    ...CLOCK,
    // Horloge perdue après une coupure : attendre la bonne date plutôt que faire expirer le ticket à tort.
    ':if ($tkY > 2023) do={',
    `:local tkDay ${dateText};`,
    ':local tkOwner ([:pick $tkMonths (($tkM - 1) * 3) ($tkM * 3)] . $tkY);',
    ...addValidity(total),
    ':local tkH ($tkS / 3600);',
    ':local tkN (($tkS / 60) - ($tkH * 60));',
    ':local tkR (($tkS - ($tkH * 3600)) - ($tkN * 60));',
    `:local tkEnd (${dateText} . " " . ${pad('$tkH')} . ":" . ${pad('$tkN')} . ":" . ${pad('$tkR')});`,
    '/ip hotspot user set $tkId comment=$tkEnd;',
    ...lockLine,
    // En dernier : si l'enregistrement échoue, le ticket expire quand même.
    ...(record
      ? [
          `:local tkSale ($tkDay . "-|-" . $tkTime . "-|-" . $tkUser . "-|-${input.price}-|-" . $address . "-|-" . $tkMac . "-|-${input.validity}-|-${input.name}-|-" . $tkNote);`,
          '/system script add name=$tkSale owner=$tkOwner source=$tkDay comment="mikhmon";'
        ]
      : []),
    '}',
    '}'
  ].join('\n')
}

/** Script de la tâche planifiée : supprime ou bloque les tickets expirés du profil. */
export function buildMonitor(input: Pick<ProfileInput, 'name' | 'expire'>): string {
  const action = input.expire.startsWith('remove')
    ? ['/ip hotspot user remove $tkI;']
    : [
        // Écrit une seule fois, pour ménager la mémoire du routeur.
        ':if ([:tostr [/ip hotspot user get $tkI limit-uptime]] != "00:00:01") do={',
        '/ip hotspot user set $tkI limit-uptime=1s;',
        '}'
      ]
  const stamp = (p: string, s: string): string => `(((((($${p}Y * 100) + $${p}M) * 100) + $${p}D) * 100000) + ${s})`
  return [
    MARK,
    ...CLOCK,
    ':if ($tkY > 2023) do={',
    `:local tkNow ${stamp('tk', '$tkS')};`,
    `:foreach tkI in=[/ip hotspot user find where profile="${input.name}"] do={`,
    // Un commentaire inattendu n'arrête pas le contrôle des autres tickets.
    ':do {',
    ':local tkNote [:tostr [/ip hotspot user get $tkI comment]];',
    ':if (([:len $tkNote] >= 20) and ([:pick $tkNote 3 4] = "/") and ([:pick $tkNote 6 7] = "/")) do={',
    ':local teY 0;',
    ':local teM 0;',
    ':local teD 0;',
    ...readOldDate('$tkNote', 'te'),
    `:local tkEnd ${stamp('te', seconds('$tkNote', 12))};`,
    ':if ($tkEnd <= $tkNow) do={',
    ':local tkName [/ip hotspot user get $tkI name];',
    ...action,
    '/ip hotspot active remove [/ip hotspot active find where user=$tkName];',
    '}',
    '}',
    '} on-error={}',
    '}',
    '}'
  ].join('\n')
}
