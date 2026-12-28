// Types échangés entre le processus principal et l'interface.
import type { Period, PeriodKind } from './periods'
import type { SheetModel } from './print'
import type { ErrorCode, Result } from './result'
import type { CodeKind } from './ticket-codes'

export interface AppInfo {
  version: string
  micaSupported: boolean
}

/** Mise à jour publiée sur GitHub. `disabled` : version de développement. */
export interface UpdateState {
  status: 'disabled' | 'idle' | 'checking' | 'current' | 'downloading' | 'ready' | 'error'
  /** Nouvelle version. */
  version: string | null
  percent: number
  /** Ce que la nouvelle version apporte, une phrase par ligne ; vide si ce n'est pas dit. */
  notes: readonly string[]
}

/** Police présente sur ce PC, une graisse par fichier. */
export interface LocalFont {
  weight: number
  data: Uint8Array
}

/** Contenu d'un fichier de données choisi par le gérant, montré avant de remplacer les siennes. */
export interface ImportSummary {
  businessName: string
  managerName: string
  savedAt: string
  routers: number
  batches: number
  sales: number
}

/** Thème choisi dans Réglages › Apparence ; `system` suit le réglage de Windows. */
export type ThemeMode = 'system' | 'light' | 'dark'
export const THEME_MODES: readonly ThemeMode[] = ['system', 'light', 'dark']

export interface UiSettings {
  mica: boolean
  /** Vide : à demander au gérant, comme la devise. */
  businessName: string
  /** Devise du commerce : celle de la caisse, proposée pour chaque nouveau routeur. */
  currency: string
  /** Ligne de contact des tickets imprimés ; vide = pas encore remplie. */
  ticketContact: string
  theme: ThemeMode
  /** Dernière version dont les nouveautés ont été montrées ; vide : la bienvenue n'est pas terminée. */
  seenVersion: string
}

// Compte gérant (tâche 5)

export interface AuthState {
  hasAccount: boolean
  unlocked: boolean
  managerName: string | null
  retryAfterMs: number
}

export interface SetupInput {
  managerName: string
  password: string
}

export interface LoginInput {
  password: string
}

export interface ChangePasswordInput {
  current: string
  next: string
}

// Routeurs (tâches 8 et 9)

export type ConnState = 'connecting' | 'online' | 'offline'

/** Charge du routeur, lue à chaque contrôle de santé. */
export interface RouterHealth {
  /** Processeur et mémoire utilisés, en pourcentage. */
  cpu: number
  memory: number
  /** Secondes depuis l'allumage. */
  uptime: number
  /** Processeur au-dessus de 90 % à deux contrôles de suite, jusqu'à son retour sous 80 %. */
  highCpu: boolean
}

export interface RouterStatus {
  id: number
  state: ConnState
  lastSeenAt: string | null
  lastError: ErrorCode | null
  nextRetryAt: string | null
  identity: string | null
  version: string | null
  /** `null` : hors ligne ou pas encore lu. */
  health: RouterHealth | null
}

export interface RouterProbe {
  identity: string
  version: string
  board: string
  /** Commande qui débloque le hotspot et les tâches planifiées sur un RouterOS 7 ; `null` : rien n'est bloqué. */
  unlock: string | null
}

export interface RouterInput {
  name: string
  host: string
  port: number
  useTls: boolean
  username: string
  password: string
  hotspotName: string
  currency: string
}

/** `password` : `null` = inchangé ; `''` = mot de passe vide (valeur d'usine de MikroTik). */
export interface RouterUpdateInput extends Omit<RouterInput, 'password'> {
  id: number
  password: string | null
}

/** `password` : `null` = mot de passe enregistré du routeur `id`. */
export interface RouterTestInput {
  id: number | null
  host: string
  port: number
  useTls: boolean
  username: string
  password: string | null
}

/** Ce que le ticket imprimé dit au client pour se connecter. */
export interface RouterTicketInfo {
  id: number
  wifiName: string
  /** Sans `http://` : `dede.wifi`. */
  loginAddress: string
}

export interface RouterView extends Omit<RouterInput, 'password'>, RouterTicketInfo {
  createdAt: string
  updatedAt: string
}

// Profils hotspot (lot 2)

/** À l'expiration : supprimer ou bloquer le ticket, avec ou sans enregistrement de la vente sur le routeur. */
export type ExpireMode = 'none' | 'remove' | 'remove-record' | 'block' | 'block-record'
export const EXPIRE_MODES: readonly ExpireMode[] = ['remove-record', 'remove', 'block-record', 'block', 'none']

/** Auteur du script de connexion du profil. */
export type ScriptOrigin = 'tapakila' | 'mikhmon' | 'other' | 'none'

export interface ProfileInput {
  name: string
  /** Écriture RouterOS, montant puis descendant (`1M/2M`) ; vide = sans limite. */
  rateLimit: string
  /** `null` = illimité. */
  sharedUsers: number | null
  expire: ExpireMode
  /** Durée RouterOS (`1d`) ; sans effet quand `expire` vaut `none`. */
  validity: string
  price: number
  lockMac: boolean
}

export interface ProfileView extends Omit<ProfileInput, 'price'> {
  /** Identifiant RouterOS (`*1`). */
  id: string
  /** `null` : le profil ne porte aucun prix. */
  price: number | null
  isDefault: boolean
  script: ScriptOrigin
  /** La tâche qui fait expirer les tickets est active sur le routeur. */
  monitored: boolean
}

export interface ProfileCopyResult {
  routerId: number
  ok: boolean
  code?: ErrorCode
  detail?: string
}

// Tickets (lot 2)

/** `code` : le code sert aussi de mot de passe ; `pair` : utilisateur et mot de passe différents. */
export type TicketMode = 'code' | 'pair'
export type TicketState = 'pending' | 'created' | 'failed' | 'cancelled'
export type BatchActivity = 'sending' | 'cancelling'

export interface TicketBatchInput {
  routerId: number
  /** Nom du profil sur le routeur. */
  profile: string
  quantity: number
  mode: TicketMode
  kind: CodeKind
  /** Longueur tirée au hasard, préfixe non compté. */
  length: number
  prefix: string
  note: string
  /** Temps de connexion total, écriture RouterOS ; vide = sans limite. */
  timeLimit: string
  /** Octets ; `null` = sans limite. */
  dataLimit: number | null
}

export interface BatchError {
  code: ErrorCode
  detail?: string
}

export interface BatchView extends Omit<TicketBatchInput, 'routerId'> {
  id: number
  /** `null` : routeur supprimé depuis. */
  routerId: number | null
  routerName: string
  price: number
  currency: string
  validity: string
  comment: string
  createdAt: string
  cancelledAt: string | null
  /** Dernière impression. */
  printedAt: string | null
  /** Tickets confirmés par le routeur, refusés, annulés ; le reste est à envoyer. */
  created: number
  failed: number
  cancelled: number
  activity: BatchActivity | null
  lastError: BatchError | null
}

export interface TicketView {
  id: number
  code: string
  password: string
  state: TicketState
  /** Message du routeur pour un ticket refusé. */
  error: string | null
}

export interface PrintPreview {
  /** À redonner pour imprimer ou enregistrer ce document. */
  id: number
  pdf: Uint8Array
  pages: number
  tickets: number
  /** Tickets retirés : déjà utilisés ou disparus du routeur. */
  used: number
  /** `false` : routeur injoignable, les tickets utilisés n'ont pas pu être retirés. */
  checked: boolean
}

// Clients en ligne (lot 3)

export interface ActiveClient {
  /** Identifiant RouterOS de la session. */
  id: string
  /** Code du ticket. */
  user: string
  /** `null` : en ligne sans ticket (essai gratuit, MAC autorisée). */
  profile: string | null
  address: string
  mac: string
  /** Secondes. */
  uptime: number
  /** Octets reçus et envoyés par le client. */
  received: number
  sent: number
  /** Secondes avant la fin du ticket ; `null` : sans fin connue. */
  timeLeft: number | null
}

export interface DisabledTicket {
  user: string
  profile: string
  timeLeft: number | null
}

export interface HotspotHost {
  id: string
  mac: string
  address: string
  /** `waiting` : devant la page de connexion ; `bypassed` : passe sans ticket. */
  state: 'connected' | 'waiting' | 'bypassed'
}

export type TicketAction = 'disable' | 'enable' | 'reset'
export const TICKET_ACTIONS: readonly TicketAction[] = ['disable', 'enable', 'reset']

// Réseau (lot 5)

/** `regular` : fait dans Winbox, l'appareil se connecte normalement. */
export type AccessType = 'bypassed' | 'blocked' | 'regular'

export interface AccessEntry {
  id: string
  /** Commentaire sur le routeur. */
  name: string
  /** Vides si l'accès ne les précise pas. */
  mac: string
  /** Adresse, ou plage. */
  address: string
  type: AccessType
  enabled: boolean
}

export type AccessAction = 'enable' | 'disable' | 'remove'
export const ACCESS_ACTIONS: readonly AccessAction[] = ['enable', 'disable', 'remove']

export interface AccessAddInput {
  routerId: number
  mac: string
  type: 'bypassed' | 'blocked'
  name: string
}

export interface LeaseView {
  id: string
  /** Commentaire, sinon nom annoncé par l'appareil. */
  name: string
  address: string
  mac: string
  fixed: boolean
  /** Secondes depuis la dernière demande ; `null` : jamais vu. */
  lastSeen: number | null
}

export interface HotspotCookie {
  id: string
  user: string
  mac: string
  /** Secondes ; `null` : inconnu. */
  expiresIn: number | null
}

/** Appareil vu par le hotspot ou le serveur DHCP. */
export interface NetworkDevice {
  mac: string
  address: string
  name: string
}

// Abonnés PPPoE (lot 5)

/** `untracked` : compte sans montant ni échéance ; `absent` : suivi, mais plus sur le routeur. */
export type SubscriberState = 'late' | 'soon' | 'ok' | 'suspended' | 'untracked' | 'absent'

export interface SubscriberTracking {
  phone: string
  monthly: number
  /** « 2026-12-24 ». */
  dueOn: string
}

export interface Subscriber {
  /** Compte sur le routeur ; `null` : absent, ou routeur hors ligne. */
  id: string | null
  name: string
  /** `null` : routeur hors ligne. */
  profile: string | null
  /** Adresse fixe, ou vide. */
  address: string
  connected: boolean | null
  state: SubscriberState
  tracking: (SubscriberTracking & { id: number; dueDay: number }) | null
}

export interface SubscriberList {
  /** `false` : routeur hors ligne, suivi seulement. */
  live: boolean
  /** Un serveur PPPoE est actif sur le routeur ; `null` : hors ligne. */
  server: boolean | null
  subscribers: Subscriber[]
  /** Reçu ce mois-ci. */
  received: { count: number; amount: number }
  /** Un paiement encaissé maintenant entre dans la caisse. */
  cashOpen: boolean
  /** Date du PC. */
  today: string
}

export interface PppConnection {
  id: string
  name: string
  address: string
  mac: string
  /** Secondes. */
  uptime: number
}

export interface PppProfileInput {
  name: string
  /** Montant puis descendant (`1M/2M`) ; vide = sans limite. */
  rateLimit: string
  /** Adresse du routeur, ou pool ; vide = non précisée. */
  localAddress: string
  /** Adresse ou pool des clients. */
  remoteAddress: string
}

export interface PppProfile extends PppProfileInput {
  id: string
  builtin: boolean
}

export interface SubscriberFields {
  routerId: number
  profile: string
  address: string
  tracking: SubscriberTracking | null
}
export interface SubscriberCreateInput extends SubscriberFields {
  name: string
  password: string
}
export interface SubscriberUpdateInput extends SubscriberFields {
  id: string
  name: string
  /** `null` = inchangé. */
  password: string | null
}

export interface PayInput {
  subscriberId: number
  months: number
  amount: number
  /** Nouvelle échéance montrée au gérant : refusé si elle a changé. */
  dueOn: string
}
export interface PayResult {
  dueOn: string
  inCash: boolean
}

export interface SubscriberPayment {
  id: number
  paidAt: string
  months: number
  amount: number
  currency: string
  dueBefore: string
  dueAfter: string
  /** Caisse où l'argent est entré : ouverte, clôturée, ou aucune. */
  cash: 'none' | 'open' | 'closed'
  cancelReason: string | null
  /** Seul le dernier paiement s'annule. */
  cancellable: boolean
}
export interface PaymentCancelResult {
  dueRestored: boolean
  cashRemoved: boolean
}

// Trafic (lot 3)

export interface InterfaceCounters {
  name: string
  running: boolean
  /** Interface du hotspot ou port de son pont : le routeur y émet ce que les clients téléchargent. */
  clientSide: boolean
  /** Octets reçus et émis par le routeur depuis son allumage. */
  rx: number
  tx: number
}

export interface TrafficSample {
  /** Instant de la lecture (ms) : seul l'écart entre deux lectures a un sens. */
  at: number
  interfaces: InterfaceCounters[]
}

// Ventes et rapports (lot 4)

export interface SalesQuery {
  kind: PeriodKind
  /** Un jour de la période, `AAAA-MM-JJ`. */
  day: string
  /** `null` : tous les routeurs. */
  routerId: number | null
  /** `null` : la devise la plus fréquente de la période. */
  currency: string | null
}

export interface SaleTotal {
  name: string
  count: number
  amount: number
}

export interface SaleView {
  id: number
  /** Heure du routeur, sans fuseau. */
  soldAt: string
  code: string
  profile: string
  router: string
  price: number
  currency: string
  /** Horloge du routeur perdue : date reprise de la vente voisine. */
  clockLost: boolean
  /** Motif d'annulation ; la vente n'est plus comptée. */
  cancelReason: string | null
}

export interface SalesReport {
  period: Period
  currency: string
  currencies: string[]
  total: { count: number; amount: number }
  previous: { count: number; amount: number }
  /** Heures d'un jour, ou jours d'une semaine ou d'un mois. */
  buckets: SaleTotal[]
  byProfile: SaleTotal[]
  byRouter: SaleTotal[]
  /** Les plus récentes d'abord, annulées comprises. */
  sales: SaleView[]
  salesTotal: number
  /** Lecture la plus ancienne parmi les routeurs concernés. */
  lastReadAt: string | null
}

/** Profil payant dont les ventes ne sont pas enregistrées par le routeur. */
export interface SilentProfile {
  routerId: number
  router: string
  profile: string
}

export type ExportFormat = 'xlsx' | 'pdf'
export const EXPORT_FORMATS: readonly ExportFormat[] = ['xlsx', 'pdf']

// Caisse

export type CashMoveKind = 'in' | 'out'
export const CASH_MOVES: readonly CashMoveKind[] = ['in', 'out']

export type CashOutput = 'printer' | 'pdf'
export const CASH_OUTPUTS: readonly CashOutput[] = ['printer', 'pdf']

export interface CashMovement {
  id: number
  at: string
  kind: CashMoveKind
  amount: number
  reason: string
}

/** Contenu d'une caisse, ouverte ou clôturée. */
export interface CashFigures {
  id: number
  /** Devise du commerce à l'ouverture ; les ventes dans une autre n'entrent pas dans cette caisse. */
  currency: string
  openedAt: string
  float: number
  /** `late` : part des ventes faites avant la clôture précédente, lues après elle. */
  sales: { count: number; amount: number }
  late: { count: number; amount: number }
  entries: number
  exits: number
  /** Tickets payés pas encore utilisés à la clôture précédente, à retirer. */
  carried: number
  /** Dans le tiroir ; pour une caisse ouverte, sans les tickets payés pas encore utilisés. */
  expected: number
}

export interface CashSession extends CashFigures {
  /** Les plus récents d'abord. */
  movements: CashMovement[]
}

export interface CashClosing extends CashFigures {
  closedAt: string
  unused: number
  counted: number
  /** Compté moins attendu : négatif = manque. */
  gap: number
  comment: string
}

export interface CashRouter {
  id: number
  name: string
  currency: string
  inCash: boolean
}

export interface CashState {
  /** Devise de la caisse ouverte ou, si elle est fermée, de la prochaine. */
  currency: string
  /** `null` : caisse fermée. */
  session: CashSession | null
  /** Dernière clôture. */
  previous: CashClosing | null
  routers: CashRouter[]
}

export interface CashHistory {
  period: Period
  /** Les plus récentes d'abord. */
  closings: CashClosing[]
  /** Par devise. Manques et surplus séparés : ils ne doivent pas s'effacer l'un l'autre. */
  totals: { currency: string; missing: number; extra: number }[]
}

export interface CashCloseInput {
  counted: number
  unused: number
  comment: string
  /** Attendu affiché au gérant, sans `unused` : la clôture est refusée s'il a changé. */
  expected: number
}

export interface CashPrintInput {
  /** Une clôture, ou le mois de `day`. */
  target: { id: number } | { day: string }
  output: CashOutput
}

/** API exposée par le preload sous `window.mikro` : une seule entrée objet par appel. */
export interface MikroApi {
  app: {
    info(): Promise<Result<AppInfo>>
    quit(): Promise<Result<void>>
    /** Aptos, si Microsoft 365 l'a posée sur ce PC. */
    fonts(): Promise<Result<LocalFont[]>>
    /** Ouvre le site du développeur dans le navigateur de Windows. */
    openSite(): Promise<Result<void>>
  }
  /** Données du gérant. Importer et réinitialiser ferment Tapakila, qui se rouvre ensuite. */
  data: {
    /** `false` : le gérant a renoncé. */
    export(input: LoginInput): Promise<Result<boolean>>
    /** Choix d'un fichier et résumé de son contenu ; `null` : le gérant a renoncé. */
    pick(): Promise<Result<ImportSummary | null>>
    /** Fichier choisi mis à la place des données. `password` : celui du compte actuel ; `null` s'il n'y en a pas encore. */
    import(input: { password: string | null }): Promise<Result<void>>
    reset(input: LoginInput): Promise<Result<void>>
  }
  update: {
    state(): Promise<Result<UpdateState>>
    check(): Promise<Result<void>>
    /** Ferme Tapakila, installe et le rouvre. */
    install(): Promise<Result<void>>
  }
  auth: {
    state(): Promise<Result<AuthState>>
    setup(input: SetupInput): Promise<Result<AuthState>>
    login(input: LoginInput): Promise<Result<AuthState>>
    lock(): Promise<Result<AuthState>>
    changePassword(input: ChangePasswordInput): Promise<Result<void>>
    activity(): void
  }
  settings: {
    get(): Promise<Result<UiSettings>>
    set(patch: Partial<UiSettings>): Promise<Result<UiSettings>>
  }
  /** Logo du commerce, en `data:` ; `null` : aucun. Chaque appel renvoie celui en place. */
  business: {
    logo(): Promise<Result<string | null>>
    chooseLogo(): Promise<Result<string | null>>
    removeLogo(): Promise<Result<string | null>>
  }
  routers: {
    list(): Promise<Result<RouterView[]>>
    create(input: RouterInput): Promise<Result<RouterView>>
    update(input: RouterUpdateInput): Promise<Result<RouterView>>
    remove(input: { id: number }): Promise<Result<void>>
    test(input: RouterTestInput): Promise<Result<RouterProbe>>
    statuses(): Promise<Result<RouterStatus[]>>
    reconnect(input: { id: number }): Promise<Result<void>>
    setTicketInfo(input: RouterTicketInfo): Promise<Result<RouterView>>
  }
  profiles: {
    list(input: { routerId: number }): Promise<Result<ProfileView[]>>
    create(input: { routerId: number; profile: ProfileInput }): Promise<Result<ProfileView>>
    update(input: { routerId: number; id: string; profile: ProfileInput }): Promise<Result<ProfileView>>
    remove(input: { routerId: number; id: string }): Promise<Result<void>>
    copy(input: { routerId: number; id: string; targets: number[] }): Promise<Result<ProfileCopyResult[]>>
  }
  tickets: {
    batches(input: { routerId: number }): Promise<Result<BatchView[]>>
    codes(input: { id: number }): Promise<Result<TicketView[]>>
    create(input: TicketBatchInput): Promise<Result<BatchView>>
    resume(input: { id: number }): Promise<Result<BatchView>>
    cancel(input: { id: number }): Promise<Result<BatchView>>
  }
  active: {
    list(input: { routerId: number }): Promise<Result<ActiveClient[]>>
    disabled(input: { routerId: number }): Promise<Result<DisabledTicket[]>>
    hosts(input: { routerId: number }): Promise<Result<HotspotHost[]>>
    disconnect(input: { routerId: number; id: string; user: string }): Promise<Result<void>>
    ticket(input: { routerId: number; user: string; action: TicketAction }): Promise<Result<void>>
    removeHost(input: { routerId: number; id: string; mac: string }): Promise<Result<void>>
  }
  monitor: {
    clients(input: { routerId: number }): Promise<Result<number>>
    traffic(input: { routerId: number }): Promise<Result<TrafficSample>>
  }
  network: {
    access(input: { routerId: number }): Promise<Result<AccessEntry[]>>
    leases(input: { routerId: number }): Promise<Result<LeaseView[]>>
    cookies(input: { routerId: number }): Promise<Result<HotspotCookie[]>>
    devices(input: { routerId: number }): Promise<Result<NetworkDevice[]>>
    addAccess(input: AccessAddInput): Promise<Result<void>>
    changeAccess(input: {
      routerId: number
      id: string
      mac: string
      address: string
      action: AccessAction
    }): Promise<Result<void>>
    /** `fixed` : garder cette adresse, ou la rendre automatique. */
    changeLease(input: { routerId: number; id: string; mac: string; fixed: boolean }): Promise<Result<void>>
    removeCookie(input: { routerId: number; id: string; user: string }): Promise<Result<void>>
  }
  pppoe: {
    subscribers(input: { routerId: number }): Promise<Result<SubscriberList>>
    connections(input: { routerId: number }): Promise<Result<PppConnection[]>>
    profiles(input: { routerId: number }): Promise<Result<PppProfile[]>>
    pools(input: { routerId: number }): Promise<Result<string[]>>
    create(input: SubscriberCreateInput): Promise<Result<void>>
    update(input: SubscriberUpdateInput): Promise<Result<void>>
    setEnabled(input: { routerId: number; id: string; name: string; enabled: boolean }): Promise<Result<void>>
    remove(input: { routerId: number; id: string | null; name: string }): Promise<Result<void>>
    disconnect(input: { routerId: number; id: string; name: string }): Promise<Result<void>>
    saveProfile(input: { routerId: number; id: string | null; profile: PppProfileInput }): Promise<Result<void>>
    removeProfile(input: { routerId: number; id: string; name: string }): Promise<Result<void>>
    /** Abonnés actifs de tous les routeurs. */
    late(): Promise<Result<{ late: number; total: number }>>
    pay(input: PayInput): Promise<Result<PayResult>>
    payments(input: { subscriberId: number }): Promise<Result<SubscriberPayment[]>>
    cancelPayment(input: { id: number; reason: string }): Promise<Result<PaymentCancelResult>>
  }
  sales: {
    report(input: SalesQuery): Promise<Result<SalesReport>>
    cancel(input: { id: number; reason: string }): Promise<Result<void>>
    silentProfiles(): Promise<Result<SilentProfile[]>>
    /** `false` : enregistrement annulé. */
    export(input: { query: SalesQuery; format: ExportFormat }): Promise<Result<boolean>>
  }
  cash: {
    state(): Promise<Result<CashState>>
    /** Relit les ventes des routeurs en ligne ; rend la main au plus tard après quelques secondes. */
    refresh(): Promise<Result<void>>
    open(input: { float: number }): Promise<Result<void>>
    move(input: { kind: CashMoveKind; amount: number; reason: string }): Promise<Result<void>>
    removeMovement(input: { id: number }): Promise<Result<void>>
    close(input: CashCloseInput): Promise<Result<CashClosing>>
    history(input: { day: string }): Promise<Result<CashHistory>>
    /** Routeurs dont l'argent arrive dans cette caisse. */
    setRouters(input: { ids: number[] }): Promise<Result<void>>
    /** `false` : annulé dans la fenêtre de Windows. */
    print(input: CashPrintInput): Promise<Result<boolean>>
  }
  print: {
    prepare(input: { id: number; model: SheetModel }): Promise<Result<PrintPreview>>
    /** Planche d'exemple de la visite guidée, au nom du commerce. Ni imprimable, ni enregistrable. */
    sample(input: { model: SheetModel }): Promise<Result<PrintPreview>>
    /** `false` : annulée dans la fenêtre de Windows. */
    print(input: { id: number }): Promise<Result<boolean>>
    save(input: { id: number }): Promise<Result<boolean>>
  }
  on: {
    updateChanged(cb: (state: UpdateState) => void): () => void
    salesChanged(cb: () => void): () => void
    ticketProgress(cb: (batch: BatchView) => void): () => void
    routerStatus(cb: (status: RouterStatus) => void): () => void
    authLocked(cb: (state: AuthState) => void): () => void
  }
}
