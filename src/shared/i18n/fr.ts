import type { ErrorCode } from '../result'

export const fr = {
  app: {
    name: 'Tapakila',
    tagline: 'Tickets Wi-Fi pour MikroTik'
  },
  common: {
    cancel: 'Annuler',
    breadcrumb: "Fil d'Ariane",
    on: 'Activé',
    off: 'Désactivé'
  },
  shell: {
    more: "Plus d'options",
    openMenu: 'Déplier le menu latéral',
    closeMenu: 'Replier le menu latéral',
    lock: 'Verrouiller',
    navigation: 'Navigation principale',
    statusBar: "Barre d'état",
    showStatusBar: "Afficher la barre d'état",
    hideStatusBar: "Masquer la barre d'état",
    toDark: 'Passer au thème sombre',
    toLight: 'Passer au thème clair',
    routersCard: {
      title: 'Routeurs',
      online: '{online} sur {total} en ligne',
      allOnline: 'Tous répondent',
      offline: '{n} hors ligne',
      none: 'Aucun routeur'
    },
    menus: {
      file: 'Fichier',
      view: 'Affichage',
      go: 'Aller',
      help: 'Aide',
      quit: 'Quitter',
      navExpanded: 'Menu latéral déplié',
      theme: 'Thème',
      about: 'À propos de Tapakila'
    },
    about: {
      title: 'À propos de Tapakila',
      version: 'Version {version}',
      owner: 'Logiciel de gestion des hotspots MikroTik de Dede Services.',
      close: 'Fermer'
    },
    status: {
      noRouter: 'Aucun routeur',
      routers: '{online} en ligne sur {total}',
      manager: 'Gérant : {name}',
      theme: 'Thème : {theme}',
      version: 'Tapakila {version}'
    }
  },
  theme: {
    system: 'Système',
    light: 'Clair',
    dark: 'Sombre'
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
    changeDescription: "Protège l'accès à Tapakila sur ce PC.",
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
      theme: 'Thème',
      themeDescription: 'Couleurs de Tapakila ; « Système » suit le réglage de Windows.',
      mica: 'Effet Mica (Windows 11)',
      micaDescription: 'Laisse transparaître la couleur du bureau dans la fenêtre.',
      micaUnavailable: 'Disponible sous Windows 11 uniquement.',
      businessName: "Nom de l'entreprise",
      businessNameHint: "Affiché dans le menu et sur l'écran de connexion.",
      businessNameInvalid: 'Entre 1 et 60 caractères.'
    },
    saved: 'Réglage enregistré',
    home: {
      routers: 'Ajouter, modifier et surveiller vos MikroTik',
      appearance: "Effet Mica et nom de l'entreprise",
      account: 'Mot de passe du gérant'
    }
  },
  routers: {
    listTitle: 'Vos routeurs',
    listDescription: 'Tapakila garde une connexion ouverte avec chacun et se reconnecte seul.',
    summary: '{online} en ligne sur {total}',
    add: 'Ajouter un routeur',
    empty: 'Aucun routeur. Ajoutez votre premier MikroTik.',
    columns: {
      name: 'Nom',
      address: 'Adresse',
      username: 'Utilisateur',
      currency: 'Devise',
      state: 'État',
      actions: 'Actions'
    },
    ssl: 'SSL',
    edit: 'Modifier',
    remove: 'Supprimer',
    removeTitle: 'Supprimer le routeur',
    removeMessage: "Supprimer « {name} » de Tapakila ? Le routeur lui-même n'est pas modifié.",
    saved: 'Routeur enregistré',
    removed: 'Routeur supprimé',
    dialog: {
      addTitle: 'Ajouter un routeur',
      editTitle: 'Modifier le routeur',
      name: 'Nom',
      host: 'Adresse IP',
      port: 'Port API',
      tls: 'Connexion chiffrée (SSL)',
      username: 'Utilisateur',
      password: 'Mot de passe',
      passwordHint: "Laissez vide si l'utilisateur n'a pas de mot de passe.",
      changePassword: 'Changer le mot de passe',
      hotspotName: 'Nom du hotspot',
      currency: 'Devise',
      test: 'Tester la connexion',
      testing: 'Test en cours…',
      testOk: 'Connecté à {identity} — RouterOS {version}, {board}',
      save: 'Enregistrer',
      shortcut: 'Enregistrer (Ctrl+Entrée)'
    },
    rules: {
      name: 'Entre 1 et 40 caractères.',
      host: "Adresse IP ou nom d'hôte, sans espace.",
      port: 'Nombre entre 1 et 65535.',
      username: 'Entre 1 et 64 caractères.',
      password: '128 caractères au plus.',
      hotspotName: '40 caractères au plus.',
      currency: 'Entre 1 et 8 caractères.'
    },
    status: {
      online: 'En ligne',
      connecting: 'Connexion…',
      offline: 'Hors ligne'
    },
    picker: 'Routeur',
    lastSeen: 'Dernière réponse : {when}',
    lastSeenLabel: 'Dernière réponse',
    never: 'jamais',
    secondsAgo: 'il y a {n} s',
    minutesAgo: 'il y a {n} min',
    hoursAgo: 'il y a {n} h',
    identity: 'Identité',
    version: 'RouterOS',
    reconnect: 'Reconnecter'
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
    settings: 'Réglages',
    groups: {
      activity: 'Activité',
      management: 'Gestion',
      setup: 'Configuration'
    }
  },
  dashboard: {
    greeting: 'Bonjour {name}',
    greetingAnonymous: 'Bonjour',
    noRouter: 'aucun routeur enregistré',
    allOnline: 'tous les routeurs répondent',
    offlineOne: 'un routeur hors ligne',
    offlineMany: '{n} routeurs hors ligne',
    onlineLabel: 'Routeurs en ligne',
    onlineDetail: 'sur {total} enregistrés',
    onlineDetailOne: 'sur 1 enregistré',
    offlineLabel: 'Hors ligne',
    offlineNone: 'Aucun incident',
    offlineSome: 'Détail sur les cartes ci-dessous',
    availabilityLabel: 'Disponibilité',
    availabilityDetail: '{online} / {total} routeurs répondent'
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
    ROUTER_UNREACHABLE: "Routeur injoignable : vérifiez l'adresse IP, le port et que le service API est activé.",
    ROUTER_TIMEOUT: 'Le routeur ne répond pas (délai de 5 s dépassé).',
    ROUTER_AUTH_FAILED: 'Utilisateur ou mot de passe du routeur refusé.',
    ROUTER_TLS_FAILED: "Connexion SSL impossible : vérifiez qu'un certificat est installé pour api-ssl sur le routeur.",
    ROUTER_TRAP: 'Le routeur a refusé la commande : {detail}',
    ROUTER_OFFLINE: 'Routeur hors ligne.',
    ROUTER_FORBIDDEN: "L'utilisateur RouterOS n'a pas les droits nécessaires. Voir « Préparer le MikroTik » dans le README.",
    PROFILE_EXISTS: 'Un profil porte déjà ce nom sur ce routeur.',
    PROFILE_IN_USE: 'Suppression impossible : tickets qui utilisent encore ce profil : {detail}.',
    INTERNAL: 'Erreur interne. Consultez le journal.'
  } satisfies Record<ErrorCode, string>
} as const
