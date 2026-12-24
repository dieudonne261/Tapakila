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
      tickets: 'Tickets imprimés',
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
    tickets: {
      common: 'Tous les tickets',
      businessName: 'Nom affiché',
      businessNameHint: "Le nom de l'entreprise, aussi montré dans le menu.",
      contact: 'Contact',
      contactHint: 'En bas du modèle normal. Exemple : Dede Services, Fénérive-Est, et votre numéro.',
      contactInvalid: '45 caractères au plus.',
      router: 'Routeur {name}',
      wifiName: 'Réseau Wi-Fi',
      wifiNameHint: 'Le nom que le client voit sur son téléphone.',
      wifiNameInvalid: '32 caractères au plus.',
      loginAddress: 'Adresse de connexion',
      loginAddressHint: 'La page où le client tape son code. Exemple : dede.wifi',
      loginAddressInvalid: 'Une adresse sans espace ni https, 40 caractères au plus.',
      noRouter: "Ajoutez d'abord un routeur : son réseau et son adresse se règlent ici."
    },
    saved: 'Réglage enregistré',
    home: {
      routers: 'Ajouter, modifier et surveiller vos MikroTik',
      tickets: 'Contact, réseau Wi-Fi et adresse écrits sur les tickets',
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
  profiles: {
    title: 'Profils et tarifs',
    subtitle: 'Sur le routeur {router}',
    add: 'Nouveau profil',
    refresh: 'Actualiser',
    refreshShortcut: 'Actualiser (F5)',
    loading: 'Lecture des profils…',
    connecting: 'Connexion à {router}…',
    offline: '{router} est hors ligne : ses profils ne peuvent pas être lus.',
    edit: 'Modifier',
    remove: 'Supprimer',
    defaultLocked: 'Le profil par défaut de RouterOS ne se supprime pas',
    removeTitle: 'Supprimer le profil',
    removeMessage: 'Supprimer « {name} » du routeur {router} ?',
    saved: 'Profil enregistré',
    removed: 'Profil supprimé',
    none: '—',
    unlimited: 'Illimité',
    inactive: 'Expiration inactive',
    inactiveHint: 'Le routeur ne fait pas expirer ces tickets. Ouvrez le profil et enregistrez-le pour réparer.',
    columns: {
      name: 'Nom',
      rate: 'Débit',
      shared: 'Appareils',
      validity: 'Validité',
      price: 'Prix',
      expire: "À l'expiration",
      actions: 'Actions'
    },
    short: { s: '{n} s', m: '{n} min', h: '{n} h', d: '{n} j' },
    units: { s: 'Secondes', m: 'Minutes', h: 'Heures', d: 'Jours' },
    expire: {
      'remove-record': 'Supprimer le ticket, vente enregistrée sur le routeur',
      remove: 'Supprimer le ticket',
      'block-record': 'Bloquer le ticket, vente enregistrée sur le routeur',
      block: 'Bloquer le ticket',
      none: "Pas d'expiration"
    },
    expireShort: {
      'remove-record': 'Supprimer, vente enregistrée',
      remove: 'Supprimer',
      'block-record': 'Bloquer, vente enregistrée',
      block: 'Bloquer',
      none: 'Aucune'
    },
    dialog: {
      addTitle: 'Nouveau profil sur {router}',
      editTitle: 'Modifier le profil sur {router}',
      name: 'Nom',
      rate: 'Débit',
      rateAdvanced: 'Débit avancé réglé sur le routeur : il est conservé tel quel.',
      up: 'Débit montant',
      down: 'Débit descendant',
      rateHint: '512k, 2M… Vide : illimité.',
      price: 'Prix ({currency})',
      sharedUsers: 'Appareils en même temps',
      sharedUsersHint: 'Vide : illimité.',
      expire: "À l'expiration",
      validity: 'Validité',
      validityHint: 'Compte à partir de la première connexion du ticket.',
      unit: 'Unité',
      lockMac: 'Réserver le ticket au premier appareil connecté',
      replaces: {
        mikhmon: 'Profil fait avec Mikhmon : en enregistrant, son script est remplacé par celui de Tapakila. Mikhmon pourra toujours le lire.',
        other: 'Ce profil contient un script personnel : en enregistrant, il est remplacé par celui de Tapakila.'
      },
      save: 'Enregistrer',
      saving: 'Enregistrement…'
    },
    copy: {
      menu: "Copier vers d'autres routeurs",
      title: 'Copier « {name} »',
      intro: "Un profil du même nom n'est jamais écrasé.",
      noOther: 'Aucun autre routeur enregistré.',
      offline: '{name} (hors ligne)',
      action: 'Copier',
      copying: 'Copie en cours…',
      close: 'Fermer',
      done: 'profil copié',
      result: '{router} : {result}',
      unusable: "Ce profil ne peut pas être copié tel quel : ouvrez-le, corrigez son nom ou sa validité, puis enregistrez-le."
    },
    rules: {
      name: '1 à 40 caractères : lettres sans accent, chiffres, espace, point, tiret.',
      rateLimit: 'Remplissez les deux débits, par exemple 1M et 2M.',
      sharedUsers: 'Nombre entre 1 et 10000, ou vide.',
      validity: 'Nombre entier, 10 ans au plus.',
      price: 'Montant positif ou nul.'
    }
  },
  tickets: {
    title: 'Tickets',
    generate: 'Générer des tickets',
    generateShortcut: 'Générer des tickets (Ctrl+G)',
    empty: 'Aucun lot sur ce routeur. Générez vos premiers tickets.',
    offline: '{router} est hors ligne : les lots restent visibles, mais rien ne peut être envoyé.',
    view: 'Voir les codes',
    resume: 'Reprendre',
    cancel: 'Annuler le lot',
    cancelTitle: 'Annuler le lot',
    cancelConfirm: 'Supprimer les tickets',
    cancelMessage: 'Supprimer du routeur les tickets jamais utilisés de ce lot ({n} × {profile}) ? Les tickets déjà utilisés continuent de fonctionner.',
    cancelled: 'Lot annulé, tickets supprimés : {n}',
    done: 'Lot prêt : {n} × {profile}',
    interrupted: 'Envoi incomplet : {created} sur {total}. {reason}',
    columns: {
      date: 'Date',
      profile: 'Profil',
      note: 'Commentaire',
      quantity: 'Quantité',
      price: 'Prix',
      state: 'État',
      actions: 'Actions'
    },
    state: {
      sending: 'Envoi : {created} sur {total}',
      cancelling: 'Annulation…',
      cancelled: 'Annulé',
      cancelledUsed: 'Annulé, déjà utilisés : {n}',
      ready: 'Prêt',
      incomplete: 'Incomplet : {created} sur {total}'
    },
    ticketState: {
      pending: 'À envoyer',
      created: 'Créé',
      failed: 'Refusé',
      cancelled: 'Annulé'
    },
    kinds: {
      mixed: 'Lettres et chiffres',
      digits: 'Chiffres',
      letters: 'Lettres'
    },
    modes: {
      code: 'Un seul code, qui sert aussi de mot de passe',
      pair: 'Utilisateur et mot de passe différents'
    },
    units: { kb: 'Ko', mb: 'Mo', gb: 'Go' },
    dialog: {
      title: 'Générer des tickets sur {router}',
      profile: 'Profil',
      choose: 'Choisir un profil',
      loading: 'Lecture des profils…',
      profileOption: '{name}, {price}, {validity}',
      quantity: 'Quantité',
      kind: 'Type de code',
      length: 'Longueur du code',
      mode: 'Connexion du client',
      prefix: 'Préfixe',
      note: 'Commentaire',
      time: 'Limite de temps',
      data: 'Limite de données',
      optional: 'Vide : sans limite.',
      total: '{n} tickets à {price} : {total}',
      openProfiles: 'Ouvrir les profils',
      generate: 'Générer'
    },
    batch: {
      title: '{n} tickets {profile}',
      summary: 'Prix : {price}. Validité : {validity}. {state}.',
      codes: 'Codes du lot',
      code: 'Code',
      user: 'Utilisateur',
      password: 'Mot de passe',
      refused: 'Refusé : {detail}',
      close: 'Fermer'
    },
    rules: {
      profile: 'Choisissez un profil.',
      quantity: 'Entre 1 et 500.',
      length: 'Entre {min} et 12 pour cette quantité, sinon les codes se devinent.',
      prefix: '6 lettres ou chiffres au plus, sans accent.',
      note: '30 caractères au plus : lettres sans accent, chiffres, espace, point, tiret.',
      timeLimit: 'Nombre entier, ou vide.',
      dataLimit: 'Nombre positif, ou vide.'
    }
  },
  active: {
    title: 'Connectés',
    refresh: 'Actualiser',
    refreshShortcut: 'Actualiser (F5)',
    updated: 'Actualisé {when}',
    offline: '{router} est hors ligne : voici la dernière liste reçue.',
    tabs: {
      clients: 'Connectés',
      disabled: 'Désactivés',
      hosts: 'Appareils'
    },
    tabCount: '{tab} ({n})',
    search: 'Rechercher',
    filter: 'Filtrer par profil',
    allProfiles: 'Tous les profils',
    noMatch: 'Aucun résultat pour cette recherche.',
    empty: {
      clients: 'Aucun client connecté sur ce routeur.',
      disabled: 'Aucun ticket désactivé.',
      hosts: 'Aucun appareil vu par le hotspot.'
    },
    columns: {
      user: 'Code',
      profile: 'Profil',
      device: 'Appareil',
      uptime: 'Durée',
      data: 'Données',
      timeLeft: 'Temps restant',
      mac: 'Adresse MAC',
      address: 'Adresse IP',
      state: 'État',
      actions: 'Actions'
    },
    hostState: {
      connected: 'Connecté',
      waiting: 'Sans ticket',
      bypassed: 'Autorisé sans ticket'
    },
    received: 'Reçu : {data}',
    sent: 'Envoyé : {data}',
    noTicket: 'Sans ticket',
    noEnd: 'Sans fin',
    ended: 'Terminé',
    disconnect: 'Déconnecter',
    disconnected: '{user} est déconnecté',
    disable: 'Désactiver',
    disableTitle: 'Désactiver le ticket',
    disableMessage: 'Couper {user} et bloquer son code ? Le temps du ticket continue de passer. Vous pourrez le réactiver dans « Désactivés ».',
    disabledDone: 'Ticket {user} désactivé',
    enable: 'Réactiver',
    enabled: 'Ticket {user} réactivé',
    reset: 'Réinitialiser',
    resetTitle: 'Réinitialiser le ticket',
    resetMessage: 'Remettre le ticket {user} à neuf ? Le client est coupé et retrouve toute sa durée. Attention : si le profil enregistre les ventes, une deuxième vente sera comptée à sa prochaine connexion.',
    resetDone: 'Ticket {user} remis à neuf',
    removeHost: 'Supprimer',
    removeHostMessage: "Supprimer l'appareil {mac} de la liste ? Il réapparaît s'il se reconnecte au Wi-Fi.",
    removeHostConnected: "L'appareil {mac} est connecté : le supprimer coupe le client. Continuer ?",
    hostRemoved: 'Appareil {mac} supprimé'
  },
  print: {
    action: 'Imprimer',
    title: 'Imprimer {n} × {profile}',
    model: 'Modèle',
    models: {
      normal: 'Normal, 18 tickets par page',
      small: 'Petit, 40 tickets par page'
    },
    preparing: "Préparation de l'aperçu…",
    preview: 'Aperçu des planches',
    summary: 'Tickets : {tickets}. Pages : {pages}.',
    usedRemoved: 'Tickets déjà utilisés, retirés : {n}.',
    lastPrinted: 'Déjà imprimé le {date}. Une réimpression donne les mêmes codes : ne vendez pas les deux copies.',
    unchecked: "Le routeur ne répond pas : les tickets déjà utilisés n'ont pas pu être retirés.",
    openSettings: 'Ouvrir les réglages',
    print: 'Imprimer…',
    printing: 'Impression…',
    save: 'Enregistrer en PDF',
    close: 'Fermer',
    printed: "Planches envoyées à l'imprimante",
    savedPdf: 'PDF enregistré',
    none: 'Aucun lot à imprimer sur ce routeur.',
    fields: {
      contact: 'contact',
      wifiName: 'réseau Wi-Fi',
      loginAddress: 'adresse de connexion'
    },
    one: { s: '{n} seconde', m: '{n} minute', h: '{n} heure', d: '{n} jour' },
    many: { s: '{n} secondes', m: '{n} minutes', h: '{n} heures', d: '{n} jours' },
    sheet: {
      code: 'Votre code',
      user: 'Utilisateur',
      password: 'Mot de passe',
      userShort: 'Nom',
      passwordShort: 'Passe',
      max: '{time} max',
      unlimited: 'Sans limite',
      connect: 'Connectez-vous au WiFi',
      open: 'ouvrez',
      then: 'puis',
      typeCode: 'puis tapez votre code.',
      typePair: 'puis tapez ces identifiants.',
      footer: 'Lot {comment}, {profile}, {date}',
      page: 'Page {n} sur {total}'
    }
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
    clientsLabel: 'Clients connectés',
    clientsDetail: 'sur tous les routeurs en ligne',
    alertsLabel: 'Alertes',
    alertsNone: 'Aucune alerte',
    alertsMore: '{text} Autres alertes : {n}.',
    clients: 'Connectés',
    uptime: 'Allumé depuis',
    cpu: 'Processeur',
    memory: 'Mémoire',
    openClients: 'Connectés',
    openTraffic: 'Trafic'
  },
  alerts: {
    offline: '{router} est hors ligne.',
    cpu: '{router} : processeur chargé à {cpu} %.'
  },
  traffic: {
    title: 'Trafic',
    offline: '{router} est hors ligne : voici les dernières mesures.',
    loading: 'Première mesure…',
    empty: 'Aucune interface sur ce routeur.',
    interfaces: 'Interfaces du routeur',
    down: 'Descendant',
    up: 'Montant',
    now: 'maintenant',
    minutes: '−{n} min',
    agoLong: 'il y a {m} min {s} s',
    chartLabel: 'Débit de {name} sur cinq minutes. Descendant : {down}. Montant : {up}.',
    columns: {
      name: 'Interface',
      side: 'Côté'
    },
    side: {
      clients: 'Clients',
      other: 'Internet ou réseau',
      down: 'Débranchée'
    }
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
    PROFILE_IN_USE: 'Suppression impossible : ce profil sert encore à {detail} ticket(s).',
    PROFILE_NO_PRICE: "Ce profil n'a pas de prix. Ouvrez-le dans Profils et enregistrez son prix.",
    PROFILE_INACTIVE: "L'expiration de ce profil est inactive sur le routeur. Ouvrez-le dans Profils et enregistrez-le.",
    BATCH_RUNNING: 'Un lot est déjà en cours sur ce routeur. Attendez la fin.',
    CLIENT_GONE: "Ce client ou ce ticket n'est plus sur le routeur. La liste vient d'être actualisée.",
    PRINT_NOTHING: 'Aucun ticket à imprimer dans ce lot : ils sont utilisés, annulés ou pas encore créés.',
    PRINT_INFO_MISSING: 'À remplir dans Réglages › Tickets imprimés : {detail}.',
    PRINT_FAILED: "L'impression a échoué. Vérifiez l'imprimante puis réessayez. ({detail})",
    PRINT_SAVE_FAILED: "Le PDF n'a pas pu être enregistré. S'il est ouvert dans un autre logiciel, fermez-le. ({detail})",
    INTERNAL: 'Erreur interne. Consultez le journal.'
  } satisfies Record<ErrorCode, string>
} as const
