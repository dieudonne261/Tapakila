import type { ErrorCode } from '../result'

export const fr = {
  app: {
    name: 'MikroDede'
  },
  shell: {
    menu: 'Menu',
    lock: 'Verrouiller'
  },
  placeholder: {
    comingInLot: 'Ce module arrive au lot {lot}.',
    comingSoon: 'À venir.'
  },
  auth: {
    setupTitle: 'Créer le compte gérant',
    setupIntro: "Ce compte protège l'accès au logiciel. Gardez son mot de passe en lieu sûr.",
    managerName: 'Nom du gérant',
    password: 'Mot de passe',
    confirm: 'Confirmation du mot de passe',
    create: 'Créer le compte',
    nameRule: 'Entre 1 et 60 caractères.',
    passwordRule: 'Entre 8 et 128 caractères.',
    passwordRequired: 'Saisissez le mot de passe.',
    mismatch: 'Les deux mots de passe ne correspondent pas',
    manager: 'Gérant : {name}',
    login: 'Se connecter',
    changeTitle: 'Changer le mot de passe',
    currentPassword: 'Mot de passe actuel',
    newPassword: 'Nouveau mot de passe',
    confirmNew: 'Confirmation du nouveau mot de passe',
    save: 'Enregistrer',
    changed: 'Mot de passe modifié'
  },
  settings: {
    tabs: {
      routers: 'Routeurs',
      appearance: 'Apparence',
      account: 'Compte'
    },
    appearance: {
      mica: 'Effet Mica (Windows 11)',
      micaUnavailable: 'Disponible sous Windows 11 uniquement',
      businessName: "Nom de l'entreprise",
      businessNameHint: "Affiché sur l'écran de connexion.",
      businessNameInvalid: 'Entre 1 et 60 caractères.'
    },
    saved: 'Réglage enregistré'
  },
  nav: {
    dashboard: 'Tableau de bord',
    tickets: 'Tickets',
    profiles: 'Profils',
    active: 'Connectés',
    sales: 'Ventes',
    cash: 'Caisse',
    traffic: 'Trafic',
    network: 'Réseau',
    pppoe: 'PPPoE',
    settings: 'Réglages'
  },
  errors: {
    INVALID_INPUT: 'Certaines valeurs sont invalides.',
    LOCKED: 'Session verrouillée. Reconnectez-vous.',
    NO_ACCOUNT: "Aucun compte gérant n'existe encore.",
    ACCOUNT_EXISTS: 'Le compte gérant existe déjà.',
    BAD_PASSWORD: 'Mot de passe incorrect.',
    TOO_MANY_ATTEMPTS: "Trop d'essais. Réessayez dans {seconds} s.",
    NOT_FOUND: 'Élément introuvable.',
    DUPLICATE_NAME: 'Un routeur porte déjà ce nom.',
    ROUTER_UNREACHABLE:
      "Routeur injoignable : vérifiez l'adresse IP, le port et que le service API est activé.",
    ROUTER_TIMEOUT: 'Le routeur ne répond pas (délai de 5 s dépassé).',
    ROUTER_AUTH_FAILED: 'Utilisateur ou mot de passe du routeur refusé.',
    ROUTER_TLS_FAILED:
      "Connexion SSL impossible : vérifiez qu'un certificat est installé pour api-ssl sur le routeur.",
    ROUTER_TRAP: 'Le routeur a refusé la commande : {detail}',
    ROUTER_OFFLINE: 'Routeur hors ligne.',
    INTERNAL: 'Erreur interne. Consultez le journal.'
  } satisfies Record<ErrorCode, string>
} as const
