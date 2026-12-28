// Boutique d'exemple de la visite guidée : deux routeurs, leurs clients, deux mois de ventes, une caisse, des abonnés.
// Elle répond à la place du processus principal, dans l'interface seulement : ni la base ni un routeur ne sont touchés.
import type {
  ActiveClient,
  BatchView,
  CashClosing,
  CashSession,
  HotspotHost,
  MikroApi,
  ProfileView,
  RouterStatus,
  RouterView,
  SaleTotal,
  SaleView,
  Subscriber,
  TrafficSample
} from '../../../shared/api'
import { durationSeconds } from '../../../shared/duration'
import { t } from '../../../shared/i18n'
import { bucketKeys, localIso, periodOf } from '../../../shared/periods'
import type { Result } from '../../../shared/result'
import { SAMPLE_BATCH, SAMPLE_WIFI, sampleCode, sampleRandom, sampleTariffs, type SampleTariff } from '../../../shared/sample'
import { wholeOnly } from '../../../shared/currency'

type Groups = 'routers' | 'profiles' | 'tickets' | 'active' | 'monitor' | 'network' | 'pppoe' | 'sales' | 'cash' | 'print'
/** Le reste (compte, réglages, mises à jour) vient toujours du vrai logiciel. */
export type ShopApi = Pick<MikroApi, Groups> & { on: Pick<MikroApi['on'], 'routerStatus' | 'salesChanged' | 'ticketProgress'> }

export interface Shop {
  api: ShopApi
  routers: readonly RouterView[]
  /** Suit la visite : la caisse s'ouvre quand on arrive à ses ventes. */
  scene(step: string): void
  /** Mesures d'avant la visite : la courbe est déjà tracée. */
  pastTraffic(): TrafficSample[]
}

const DAY_MS = 86_400_000
const DAYS = 62
const TRAFFIC_STEP_MS = 2000
const STATUS_EVERY_MS = 5000
const PLACES = [
  // Numéros loin de ceux d'un vrai routeur : le choix enregistré du gérant n'est pas confondu avec eux.
  { id: 9001, name: 'Cyber centre', host: '192.168.88.1', network: '10.5.50', clients: 14, perDay: 22, cpu: 24, uptime: 1_051_000 },
  { id: 9002, name: 'Zone plage', host: '192.168.88.2', network: '10.6.50', clients: 6, perDay: 9, cpu: 11, uptime: 464_000 }
] as const
type Place = (typeof PLACES)[number]
const PHONES = ['Galaxy-A15', 'Redmi-12', 'iPhone', 'TECNO-SPARK', 'itel-A70', 'Infinix-HOT', 'PC-Accueil', 'HUAWEI-Y9']

const ok = <T>(value: T): Promise<Result<T>> => Promise.resolve({ ok: true, value })
const mac = (place: Place, n: number): string =>
  `A4:5E:60:${place.id === 9001 ? '1F' : '2C'}:1B:${n.toString(16).padStart(2, '0').toUpperCase()}`
const sum = (list: readonly { price: number }[]): { count: number; amount: number } => ({
  count: list.length,
  // Au centime près : 0,1 + 0,2 ne doit pas s'afficher 0,30000000000000004.
  amount: Math.round(list.reduce((total, s) => total + s.price, 0) * 100) / 100
})

export function createShop(opts: { real: Pick<MikroApi, 'print'>; currency: string; now?: () => Date }): Shop {
  const now = opts.now ?? (() => new Date())
  const { currency } = opts
  const start = now()
  const tariffs = sampleTariffs(currency)
  const whole = wholeOnly(currency)
  /** Montants d'une caisse : en gros pour une devise sans centimes, à l'unité sinon. */
  const money = (big: number, small: number): number => (whole ? big : small)

  const pickTariff = (random: () => number): SampleTariff => {
    let rest = random()
    return tariffs.find((tariff) => (rest -= tariff.share) < 0) ?? tariffs[0]!
  }
  const day = (offset: number): string => localIso(new Date(start.getTime() + offset * DAY_MS)).slice(0, 10)
  const elapsed = (): number => Math.max(0, Math.floor((now().getTime() - start.getTime()) / 1000))

  // ---------------------------------------------------------------- routeurs
  const createdAt = new Date(start.getTime() - 200 * DAY_MS).toISOString()
  const routers: RouterView[] = PLACES.map((place) => ({
    id: place.id, name: place.name, host: place.host, port: 8728, useTls: false, username: 'tapakila', hotspotName: 'hotspot1',
    currency, ...SAMPLE_WIFI, createdAt, updatedAt: createdAt
  }))
  const placeOf = (routerId: number): Place => PLACES.find((p) => p.id === routerId) ?? PLACES[0]
  const status = (place: Place): RouterStatus => ({
    id: place.id, state: 'online', lastSeenAt: now().toISOString(), lastError: null, nextRetryAt: null, identity: place.name, version: '7.16.2 (stable)',
    health: { cpu: Math.round(place.cpu + 6 * Math.sin(now().getTime() / 20_000)), memory: 46, uptime: place.uptime + elapsed(), highCpu: false }
  })

  // ---------------------------------------------------------------- clients et réseau
  function clientsOf(place: Place): ActiveClient[] {
    const random = sampleRandom(place.id)
    return Array.from({ length: place.clients }, (_, i) => {
      const tariff = pickTariff(random)
      const span = durationSeconds(tariff.validity) ?? 3600
      const used = Math.floor(Math.min(span * 0.9, 300 + random() * Math.min(span, 9000)))
      return {
        id: `*${i + 1}`, user: sampleCode(random), profile: tariff.name, address: `${place.network}.${i + 11}`, mac: mac(place, i),
        uptime: used + elapsed(), received: Math.round((random() * 700 + 30) * 1e6), sent: Math.round((random() * 40 + 2) * 1e6),
        timeLeft: Math.max(0, span - used - elapsed())
      }
    })
  }
  const hostsOf = (place: Place): HotspotHost[] => [
    ...clientsOf(place).map((c): HotspotHost => ({ id: c.id, mac: c.mac, address: c.address, state: 'connected' })),
    { id: '*80', mac: mac(place, 80), address: `${place.network}.80`, state: 'waiting' },
    { id: '*90', mac: mac(place, 90), address: `${place.network}.90`, state: 'bypassed' }
  ]

  function traffic(at: number): TrafficSample {
    const s = at / 1000 - start.getTime() / 1000 + 4000
    // Somme de vagues lentes et rapides ; la pente reste positive, un compteur ne recule jamais.
    const bytes = (mbits: number, shift: number): number =>
      Math.round((mbits * 1e6 * (s - 6.5 * Math.cos(s / 23 + shift) - 2.4 * Math.cos(s / 7.3 + 2 * shift) - 0.3 * Math.cos(s / 2.9))) / 8)
    const [down, up] = [bytes(11.4, 0), bytes(1.6, 2)]
    return {
      at,
      interfaces: [
        { name: 'ether1', running: true, clientSide: false, rx: down, tx: up },
        { name: 'ether2', running: false, clientSide: false, rx: 0, tx: 0 },
        { name: 'wlan1', running: true, clientSide: true, rx: bytes(0.8, 2), tx: bytes(6.2, 0) },
        { name: 'bridge-wifi', running: true, clientSide: true, rx: bytes(1.5, 2), tx: bytes(11.1, 0) }
      ]
    }
  }

  // ---------------------------------------------------------------- tarifs et lots
  const profiles: ProfileView[] = [
    ...tariffs.map((tariff, i): ProfileView => ({
      id: `*${i + 1}`, name: tariff.name, rateLimit: tariff.rateLimit, sharedUsers: 1, expire: 'remove-record', validity: tariff.validity,
      price: tariff.price, lockMac: false, isDefault: false, script: 'tapakila', monitored: true
    })),
    {
      id: '*8', name: 'Ancien-tarif', rateLimit: '512k/1M', sharedUsers: 1, expire: 'remove-record', validity: '2h', price: tariffs[1]!.price,
      lockMac: false, isDefault: false, script: 'mikhmon', monitored: false
    }
  ]
  const batch = (id: number, tariff: SampleTariff, quantity: number, note: string, ago: number, patch: Partial<BatchView> = {}): BatchView => {
    const at = new Date(start.getTime() - ago * DAY_MS)
    return {
      id, routerId: PLACES[0].id, routerName: PLACES[0].name, profile: tariff.name, quantity, mode: 'code', kind: 'mixed', length: 6, prefix: '', note,
      timeLimit: '', dataLimit: null, price: tariff.price, currency, validity: tariff.validity, comment: `vc-${id}`, createdAt: at.toISOString(),
      cancelledAt: null, printedAt: ago > 0 ? at.toISOString() : null, created: quantity, failed: 0, cancelled: 0, activity: null, lastError: null, ...patch
    }
  }
  const batches = [
    batch(5, tariffs[0]!, SAMPLE_BATCH.quantity, t('demo.notes.week'), 0.05),
    batch(4, tariffs[1]!, 54, t('demo.notes.week'), 0.06, { created: 31, printedAt: null, lastError: { code: 'ROUTER_OFFLINE' } }),
    batch(3, tariffs[2]!, 36, t('demo.notes.counter'), 3),
    batch(2, tariffs[3]!, 20, t('demo.notes.stock'), 6)
  ]

  // ---------------------------------------------------------------- ventes : deux mois, plus calmes en semaine
  const sales: SaleView[] = []
  for (const place of PLACES) {
    const random = sampleRandom(place.id * 7)
    for (let back = DAYS; back >= 0; back--) {
      const date = day(-back)
      const weekend = [0, 6].includes(new Date(`${date}T12:00:00Z`).getUTCDay()) ? 1.35 : 1
      // Aujourd'hui s'arrête maintenant ; tôt le matin, la nuit compte aussi, pour qu'il y ait quelque chose à voir.
      const clock = localIso(start).slice(11).split(':').map(Number) as [number, number, number]
      const until = back > 0 ? 18.8 * 3600 : Math.max(60, clock[0] * 3600 + clock[1] * 60 + clock[2] - 90)
      const from = Math.min(7.8 * 3600, until * 0.4)
      const share = back > 0 ? 1 : Math.min(1, Math.max(0.2, (until - from) / (11 * 3600)))
      for (let n = Math.max(1, Math.round(place.perDay * (1 + random() * 0.6) * weekend * share)); n > 0; n--) {
        const tariff = pickTariff(random)
        const at = Math.floor(from + ((random() + random()) / 2) * (until - from))
        const two = (v: number): string => String(v).padStart(2, '0')
        sales.push({
          id: 0, soldAt: `${date}T${two(Math.floor(at / 3600))}:${two(Math.floor(at / 60) % 60)}:${two(at % 60)}`, code: sampleCode(random),
          profile: tariff.name, router: place.name, price: tariff.price, currency, clockLost: false, cancelReason: null
        })
      }
    }
  }
  sales.sort((a, b) => a.soldAt.localeCompare(b.soldAt)).forEach((sale, i) => (sale.id = i + 1))
  const between = (from: string, to: string, router?: string): SaleView[] =>
    sales.filter((s) => s.soldAt >= from && s.soldAt < to && (router === undefined || s.router === router))
  const groups = (list: readonly SaleView[], key: (s: SaleView) => string): SaleTotal[] =>
    [...new Set(list.map(key))].map((name) => ({ name, ...sum(list.filter((s) => key(s) === name)) })).sort((a, b) => b.amount - a.amount)

  // ---------------------------------------------------------------- caisse
  const float = money(20_000, 20)
  const copies = money(2500, 3.5)
  const paper = money(12_000, 6)
  const subscription = money(60_000, 30)
  const hour = (date: string, h: number, m: number): string => new Date(`${date}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`).toISOString()
  /** Écarts de quelques soirs, pour montrer un manque et un surplus. */
  const GAPS = new Map([[3, [-1, t('demo.gaps.change')]], [8, [1, t('demo.gaps.coins')]], [15, [-1, t('demo.gaps.free')]]] as const)
  const closings: CashClosing[] = Array.from({ length: DAYS - 1 }, (_, i) => i + 1).map((back) => {
    const date = day(-back)
    const sold = sum(between(`${date}T00:00:00`, `${date}T24:00:00`))
    const exits = back % 5 === 0 ? paper : 0
    const expected = float + sold.amount + copies - exits
    const [sign, comment] = GAPS.get(back as 3) ?? [0, '']
    const gap = sign * tariffs[0]!.price
    return {
      id: 1000 - back, currency, openedAt: hour(date, 7, 41), closedAt: hour(date, 19, 4 + (back % 20)), float, sales: sold, late: { count: 0, amount: 0 },
      entries: copies, exits, carried: 0, expected, unused: 0, counted: expected + gap, gap, comment
    }
  })
  let open = false
  function session(): CashSession {
    const today = day(0)
    const openedAt = new Date(Math.min(start.getTime() - 3_600_000, Date.parse(hour(today, 7, 41)))).toISOString()
    const minutes = (n: number): string => new Date(start.getTime() - n * 60_000).toISOString()
    const sold = sum(between(`${today}T00:00:00`, `${today}T24:00:00`))
    const entries = copies + subscription
    return {
      id: 1000, currency, openedAt, float, sales: sold, late: { count: 0, amount: 0 }, entries, exits: paper, carried: 0,
      expected: Math.round((float + sold.amount + entries - paper) * 100) / 100,
      movements: [
        { id: 3, at: minutes(18), kind: 'in', amount: copies, reason: t('demo.moves.copies') },
        { id: 2, at: minutes(31), kind: 'out', amount: paper, reason: t('demo.moves.paper') },
        { id: 1, at: minutes(47), kind: 'in', amount: subscription, reason: t('demo.moves.subscription') }
      ]
    }
  }

  // ---------------------------------------------------------------- abonnés
  const subscriber = (id: number, name: string, state: Subscriber['state'], due: number, connected: boolean, profile = 'Maison-5M', phone = ''): Subscriber => ({
    id: `*${id}`, name, profile, address: '', connected, state,
    tracking: { id, phone, monthly: profile === 'Maison-5M' ? subscription : subscription * 2, dueOn: day(due), dueDay: Number(day(due).slice(8)) }
  })
  const subscribers = [
    subscriber(1, 'famille.martin', 'late', -4, true),
    subscriber(2, 'amadou.d', 'soon', 2, true),
    subscriber(3, 'hotel.vanille', 'ok', 15, false, 'Bureau-10M'),
    subscriber(4, 'soa.zara', 'ok', 23, true),
    subscriber(5, 'cafe.central', 'suspended', -31, false)
  ]

  const salesListeners = new Set<() => void>()
  const refused = () => Promise.resolve({ ok: false, code: 'NOT_FOUND' } as const)
  /** Ce qui n'est pas prévu ici est refusé : aucun appel ne peut atteindre le vrai logiciel. */
  const closed = <G extends keyof ShopApi>(known: Partial<ShopApi[G]>): ShopApi[G] =>
    new Proxy(known as object, { get: (target, key) => Reflect.get(target, key) ?? refused }) as ShopApi[G]

  const api: ShopApi = {
    routers: closed<'routers'>({ list: () => ok(routers), statuses: () => ok(PLACES.map(status)) }),
    profiles: closed<'profiles'>({ list: () => ok(profiles) }),
    tickets: closed<'tickets'>({
      batches: ({ routerId }) => ok(routerId === PLACES[0].id ? batches : []),
      codes: ({ id }) => {
        const random = sampleRandom(id === 5 ? SAMPLE_BATCH.seed : id)
        return ok(
          Array.from({ length: batches.find((b) => b.id === id)?.quantity ?? 0 }, (_, i) => {
            const code = sampleCode(random)
            return { id: i + 1, code, password: code, state: 'created', error: null } as const
          })
        )
      }
    }),
    active: closed<'active'>({
      list: ({ routerId }) => ok(clientsOf(placeOf(routerId))),
      disabled: () => ok([{ user: 'h7kq2m', profile: tariffs[2]!.name, timeLeft: 40_000 }]),
      hosts: ({ routerId }) => ok(hostsOf(placeOf(routerId)))
    }),
    monitor: closed<'monitor'>({
      clients: ({ routerId }) => ok(placeOf(routerId).clients),
      traffic: () => ok(traffic(now().getTime()))
    }),
    network: closed<'network'>({
      access: ({ routerId }) => {
        const place = placeOf(routerId)
        return ok([
          { id: '*1', name: t('demo.devices.printer'), mac: mac(place, 90), address: '', type: 'bypassed', enabled: true },
          { id: '*2', name: t('demo.devices.desk'), mac: mac(place, 91), address: '', type: 'bypassed', enabled: true },
          { id: '*3', name: t('demo.devices.neighbour'), mac: mac(place, 92), address: '', type: 'blocked', enabled: true }
        ])
      },
      leases: ({ routerId }) => {
        const place = placeOf(routerId)
        return ok([
          { id: '*90', name: t('demo.devices.printer'), address: `${place.network}.90`, mac: mac(place, 90), fixed: true, lastSeen: 360 },
          ...clientsOf(place).slice(0, 9).map((c, i) => ({ id: c.id, name: PHONES[i % PHONES.length]!, address: c.address, mac: c.mac, fixed: false, lastSeen: 60 + i * 180 }))
        ])
      },
      cookies: ({ routerId }) => ok(clientsOf(placeOf(routerId)).map((c) => ({ id: c.id, user: c.user, mac: c.mac, expiresIn: 223_200 }))),
      devices: ({ routerId }) => ok(clientsOf(placeOf(routerId)).map((c, i) => ({ mac: c.mac, address: c.address, name: PHONES[i % PHONES.length]! })))
    }),
    pppoe: closed<'pppoe'>({
      subscribers: () =>
        ok({ live: true, server: true, subscribers, received: { count: 3, amount: subscription * 3 }, cashOpen: open, today: day(0) }),
      connections: () =>
        ok(subscribers.filter((s) => s.connected).map((s, i) => ({ id: s.id!, name: s.name, address: `10.20.0.${12 + i}`, mac: mac(PLACES[0], 120 + i), uptime: 22_000 * (i + 1) + elapsed() }))),
      profiles: () =>
        ok([
          { id: '*1', name: 'Maison-5M', rateLimit: '1M/5M', localAddress: '10.20.0.1', remoteAddress: 'abonnes', builtin: false },
          { id: '*2', name: 'Bureau-10M', rateLimit: '5M/10M', localAddress: '10.20.0.1', remoteAddress: 'abonnes', builtin: false }
        ]),
      pools: () => ok(['abonnes', 'hotspot']),
      late: () => ok({ late: subscribers.filter((s) => s.state === 'late').length, total: subscribers.filter((s) => s.state !== 'suspended').length }),
      payments: () => ok([])
    }),
    sales: closed<'sales'>({
      report: ({ kind, day: wanted, routerId }) => {
        const period = periodOf(kind, wanted, localIso(now()))
        const router = routerId === null ? undefined : placeOf(routerId).name
        const list = between(period.from, period.to, router)
        const byKey = new Map(groups(list, (s) => (kind === 'day' ? s.soldAt.slice(11, 13) : s.soldAt.slice(0, 10))).map((g) => [g.name, g]))
        return ok({
          period, currency, currencies: [currency], total: sum(list), previous: sum(between(period.previousFrom, period.previousTo, router)),
          buckets: bucketKeys(kind, period).map((name) => byKey.get(name) ?? { name, count: 0, amount: 0 }),
          byProfile: groups(list, (s) => s.profile), byRouter: groups(list, (s) => s.router),
          sales: [...list].reverse().slice(0, 200), salesTotal: list.length, lastReadAt: now().toISOString()
        })
      },
      silentProfiles: () => ok([])
    }),
    cash: closed<'cash'>({
      state: () =>
        ok({ currency, session: open ? session() : null, previous: closings[0] ?? null, routers: PLACES.map(({ id, name }) => ({ id, name, currency, inCash: true })) }),
      refresh: () => ok(undefined),
      history: ({ day: wanted }) => {
        const period = periodOf('month', wanted, localIso(now()))
        const list = closings.filter((c) => localIso(new Date(c.closedAt)) >= period.from && localIso(new Date(c.closedAt)) < period.to)
        const total = (sign: 1 | -1): number => list.filter((c) => Math.sign(c.gap) === sign).reduce((sum_, c) => sum_ + c.gap, 0)
        return ok({ period, closings: list, totals: list.length === 0 ? [] : [{ currency, missing: total(-1), extra: total(1) }] })
      }
    }),
    print: closed<'print'>({ prepare: ({ model }) => opts.real.print.sample({ model }) }),
    on: {
      routerStatus: (cb) => {
        const timer = setInterval(() => PLACES.forEach((place) => cb(status(place))), STATUS_EVERY_MS)
        return () => clearInterval(timer)
      },
      salesChanged: (cb) => {
        salesListeners.add(cb)
        return () => salesListeners.delete(cb)
      },
      ticketProgress: () => () => undefined
    }
  }

  return {
    api,
    routers,
    scene(step) {
      const [page, name] = step.split('.')
      const next = page === 'cash' ? !['page', 'float', 'routers'].includes(name ?? '') : page === 'pppoe' || page === 'settings'
      if (next === open) return
      open = next
      for (const cb of salesListeners) cb()
    },
    pastTraffic: () => {
      const at = now().getTime()
      return Array.from({ length: 150 }, (_, i) => traffic(at - (150 - i) * TRAFFIC_STEP_MS))
    }
  }
}
