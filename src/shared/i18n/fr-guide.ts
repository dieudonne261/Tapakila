// Guide vocal : titre et texte de chaque composant, page par page, dans l'ordre de la visite. Le texte est celui que
// dit la voix (src/renderer/src/guide/voix/<page>.<composant>.ogg), avec les chiffres et les sigles écrits normalement.
// Changer un texte oblige donc à refaire sa voix : voir docs/guide/vocal/LISEZMOI.md.
export const guideSteps = {
  window: {
    welcome: {
      title: 'Bienvenue',
      text: "Bienvenue dans Tapakila. Je vous présente chaque partie de l'écran, une par une. Vous pouvez m'arrêter ou revenir en arrière. Le texte reste toujours affiché."
    },
    menu: {
      title: 'Menu',
      text: 'À gauche, le menu. Chaque ligne ouvre une page. Ctrl+B le replie, pour gagner de la place.'
    },
    router: {
      title: 'Routeur choisi',
      text: 'En haut, le routeur choisi. Les tickets, les profils et les clients affichés sont les siens. Cliquez ici pour en changer.'
    },
    status: {
      title: 'État du routeur',
      text: "Juste à côté, son état. En vert, il répond. S'il se coupe, Tapakila réessaie tout seul."
    },
    theme: { title: 'Thème', text: 'Ce bouton passe du thème clair au thème sombre.' },
    lock: {
      title: 'Verrouiller',
      text: 'Le cadenas verrouille Tapakila sans le fermer. Il se verrouille aussi tout seul, après 10 minutes sans activité.'
    },
    settings: {
      title: 'Réglages',
      text: 'En bas du menu, les réglages, puis votre nom et celui de votre commerce.'
    },
    guide: {
      title: 'Bouton du guide',
      text: "Pour m'écouter sur une autre page, cliquez sur le casque, en haut à droite."
    }
  },
  dashboard: {
    page: {
      title: 'Tableau de bord',
      text: "Voici le tableau de bord. Il s'ouvre en premier et se met à jour toutes les 10 secondes."
    },
    clients: { title: 'Clients connectés', text: 'Ici, le nombre de clients en ligne, tous routeurs réunis.' },
    online: { title: 'Routeurs en ligne', text: 'Ici, les routeurs qui répondent, sur le total enregistré.' },
    alerts: {
      title: 'Alertes',
      text: 'Les alertes. Tapakila vous prévient quand un routeur ne répond plus, ou quand son processeur dépasse 90 %. Laissez-le ouvert pour être averti.'
    },
    late: { title: 'Abonnés en retard', text: 'Ici, les abonnés dont la date de paiement est passée.' },
    router: {
      title: "Carte d'un routeur",
      text: 'Chaque routeur a sa carte. Vous y lisez ses clients, sa version, et depuis quand il est allumé.'
    },
    load: {
      title: 'Processeur et mémoire',
      text: 'Ces deux barres montrent sa charge. Si elles restent hautes, attendez-vous à des lenteurs.'
    },
    open: { title: 'Connectés et Trafic', text: 'Ces deux boutons ouvrent directement ses clients, ou son trafic.' }
  },
  active: {
    page: {
      title: 'Clients en ligne',
      text: 'Voici les clients en ligne sur le routeur choisi. La liste se met à jour toute seule.'
    },
    search: { title: 'Rechercher', text: 'Cherchez ici un code, une adresse IP ou une adresse MAC.' },
    filter: { title: 'Filtrer par tarif', text: "Ce filtre ne garde qu'un seul tarif." },
    timeLeft: {
      title: 'Temps restant',
      text: 'Cette colonne montre le temps qui reste avant la fin du ticket.'
    },
    disconnect: {
      title: 'Déconnecter',
      text: 'Déconnecter coupe le client. Il peut revenir en retapant son code.'
    },
    disable: {
      title: 'Désactiver le ticket',
      text: 'Désactiver coupe le client et bloque son code. Le temps du ticket continue de passer.'
    },
    reset: {
      title: 'Réinitialiser le ticket',
      text: 'Réinitialiser remet le ticket à neuf, avec toute sa durée. Attention : une deuxième vente sera comptée à la prochaine connexion.'
    },
    disabled: {
      title: 'Tickets désactivés',
      text: 'Dans cet onglet, vous retrouvez les tickets désactivés, et vous pouvez les réactiver.'
    },
    hosts: {
      title: 'Tous les appareils',
      text: "Ici, tous les appareils vus par le routeur. « Sans ticket » veut dire : relié au Wi-Fi, mais aucun code n'a été tapé."
    }
  },
  traffic: {
    page: { title: 'Trafic', text: 'Voici le trafic du routeur, mesuré toutes les 2 secondes.' },
    chart: {
      title: 'Courbe',
      text: "La courbe montre les 5 dernières minutes. Descendant, c'est ce que vos clients téléchargent. Montant, c'est ce qu'ils envoient."
    },
    interfaces: {
      title: 'Prises et réseaux',
      text: 'Chaque ligne est une prise ou un réseau du routeur. Cliquez dessus pour voir sa courbe.'
    },
    side: {
      title: 'Côté',
      text: "« Clients », c'est votre Wi-Fi. « Internet ou réseau », c'est votre arrivée Internet. « Débranchée » : rien n'est relié à cette prise."
    }
  },
  tickets: {
    page: { title: 'Lots de tickets', text: 'Voici vos lots de tickets, du plus récent au plus ancien.' },
    generate: {
      title: 'Générer des tickets',
      text: "Ce bouton crée un nouveau lot. Ctrl+G l'ouvre depuis n'importe quelle page."
    },
    profile: {
      title: 'Profil',
      text: "Choisissez d'abord le tarif. Son prix et sa durée sont copiés dans le lot."
    },
    quantity: {
      title: 'Quantité',
      text: 'Puis la quantité, de 1 à 500. Un multiple de 18 remplit vos feuilles.'
    },
    kind: {
      title: 'Type et longueur du code',
      text: 'Lettres et chiffres mélangés donnent les codes les plus sûrs. Tapakila évite les caractères qui se confondent.'
    },
    mode: {
      title: 'Connexion du client',
      text: "Un seul code suffit au client. C'est le choix le plus simple."
    },
    note: { title: 'Commentaire', text: 'Écrivez ici un repère : la semaine, ou le nom du vendeur.' },
    total: {
      title: 'Total du lot',
      text: "Vérifiez le montant total du lot, puis cliquez sur Générer. Vous pouvez changer de page pendant l'envoi."
    },
    state: {
      title: 'État du lot',
      text: "Prêt : tous les tickets sont sur le routeur. Incomplet : l'envoi a été coupé."
    },
    resume: {
      title: "Reprendre l'envoi",
      text: "Cliquez sur Reprendre pour finir l'envoi. Aucun ticket n'est créé deux fois."
    },
    view: { title: 'Voir les codes', text: "L'œil montre tous les codes du lot." },
    print: { title: 'Imprimer', text: "L'imprimante ouvre l'aperçu avant impression." },
    model: {
      title: 'Modèle de ticket',
      text: "Le modèle normal donne 18 tickets par page, avec le mode d'emploi. Le petit en donne 40."
    },
    pages: {
      title: 'Tickets et pages',
      text: 'Les tickets déjà utilisés sont retirés tout seuls. Une réimpression donne les mêmes codes : ne vendez pas les deux copies.'
    },
    output: {
      title: 'PDF ou imprimante',
      text: "Gardez une copie en PDF, ou lancez l'impression sur du papier A4."
    },
    cancel: {
      title: 'Annuler le lot',
      text: "La corbeille supprime du routeur les tickets jamais utilisés. Ceux qui ont servi continuent jusqu'à leur fin."
    }
  },
  profiles: {
    page: { title: 'Profils et tarifs', text: "Un profil, c'est un tarif : une durée, un débit et un prix." },
    add: { title: 'Nouveau profil', text: 'Ce bouton crée un tarif de plus.' },
    name: { title: 'Nom', text: 'Donnez un nom court et sans accent, par exemple : 1-jour.' },
    rate: {
      title: 'Débits',
      text: "Réglez la vitesse d'envoi, puis celle de réception. Laissez vide pour ne pas limiter."
    },
    price: { title: 'Prix', text: 'Ce prix est imprimé sur le ticket et compté dans la caisse.' },
    shared: {
      title: 'Appareils par ticket',
      text: 'Avec le chiffre 1, un seul appareil peut utiliser le code à la fois.'
    },
    expire: {
      title: "À l'expiration",
      text: 'Gardez le choix proposé : le ticket est supprimé à la fin, et la vente est comptée.'
    },
    validity: {
      title: 'Validité',
      text: "La durée commence à la première connexion, pas au moment de l'achat."
    },
    lock: {
      title: 'Réserver à un appareil',
      text: 'Cochez cette case pour que le code ne marche que sur le premier appareil connecté.'
    },
    inactive: {
      title: 'Expiration inactive',
      text: "Ce message veut dire que les tickets ne s'arrêteront pas. Ouvrez le profil, puis enregistrez-le pour réparer."
    },
    edit: {
      title: 'Modifier',
      text: 'Le crayon modifie le tarif. Les prochains lots prendront le nouveau prix.'
    },
    copy: {
      title: 'Copier',
      text: "Ce bouton copie le tarif vers vos autres routeurs. Un profil du même nom n'est jamais écrasé."
    },
    remove: {
      title: 'Supprimer',
      text: "La corbeille supprime le tarif, sauf si des tickets l'utilisent encore."
    }
  },
  sales: {
    page: {
      title: 'Ventes',
      text: 'Une vente est comptée quand le client tape son code pour la première fois.'
    },
    period: { title: 'Période', text: 'Choisissez la période : le jour, la semaine ou le mois.' },
    arrows: {
      title: 'Avant et après',
      text: "Ces flèches remontent dans le temps, ou reviennent vers aujourd'hui."
    },
    routers: { title: 'Choix du routeur', text: 'Regardez tous vos routeurs ensemble, ou un seul.' },
    change: {
      title: 'Évolution',
      text: "L'évolution compare avec la période précédente, au même moment."
    },
    chart: { title: 'Graphique', text: 'Passez la souris sur une colonne pour lire son montant.' },
    totals: {
      title: 'Par profil et par routeur',
      text: 'Plus bas, vous voyez les tarifs et les lieux qui rapportent le plus.'
    },
    export: {
      title: 'Exporter',
      text: 'Exportez vers Excel pour tout le détail, ou en PDF pour imprimer.'
    },
    cancel: {
      title: 'Annuler une vente',
      text: 'Pour un ticket offert ou compté deux fois, annulez la vente en donnant le motif. Elle reste visible, barrée, et ne compte plus.'
    }
  },
  cash: {
    page: { title: 'Caisse', text: "La caisse calcule l'argent que votre tiroir devrait contenir." },
    float: {
      title: 'Fond de caisse',
      text: 'Le matin, comptez le tiroir et tapez le total ici. Puis ouvrez la caisse.'
    },
    routers: {
      title: 'Routeurs de la caisse',
      text: "Cochez les routeurs dont l'argent arrive dans ce tiroir."
    },
    sales: { title: 'Ventes de tickets', text: "Les ventes de tickets s'ajoutent toutes seules." },
    in: { title: 'Entrée', text: "Notez ici l'argent qui entre : photocopies, boissons." },
    out: { title: 'Sortie', text: "Et ici l'argent qui sort : un achat, ou un retrait." },
    expected: { title: 'Attendu en caisse', text: 'Voici ce que le tiroir doit contenir en ce moment.' },
    movements: {
      title: 'Entrées et sorties',
      text: 'Une erreur ? Supprimez la ligne avec la corbeille, tant que la caisse est ouverte.'
    },
    close: {
      title: 'Clôturer',
      text: "Le soir, comptez tout l'argent, puis cliquez sur Clôturer. Tapakila relit d'abord les dernières ventes."
    },
    counted: { title: 'Argent compté', text: 'Tapez le montant compté, avec le fond de caisse.' },
    unused: {
      title: 'Tickets pas encore utilisés',
      text: 'Ajoutez les tickets déjà payés, mais pas encore utilisés. Leur argent est là, mais leur vente viendra plus tard.'
    },
    gap: {
      title: 'Écart',
      text: "L'écart s'affiche pendant que vous tapez : un manque, ou un surplus."
    },
    comment: { title: 'Commentaire', text: "S'il y a un écart, expliquez-le en quelques mots." },
    final: {
      title: 'Clôture définitive',
      text: 'Validez quand tout est juste. Une caisse clôturée ne se modifie plus.'
    },
    closings: {
      title: 'Clôtures du mois',
      text: 'Retrouvez ici toutes les clôtures du mois, à imprimer ou à garder en PDF.'
    }
  },
  network: {
    access: {
      title: 'Accès',
      text: 'Ici, les appareils qui passent sans ticket, et ceux qui sont bloqués.'
    },
    add: {
      title: 'Ajouter un accès',
      text: "Choisissez l'appareil dans la liste, puis donnez-lui un nom clair."
    },
    bypass: {
      title: 'Sans ticket',
      text: "Sans ticket : l'appareil navigue gratuitement, sans limite. Gardez ce choix pour votre matériel."
    },
    block: { title: 'Bloqué', text: "Bloqué : l'appareil est coupé tout de suite." },
    toggle: {
      title: 'Désactiver ou supprimer',
      text: "Désactiver met l'accès en pause. La corbeille le supprime."
    },
    leases: { title: 'Adresses', text: 'Ici, les adresses données par le routeur à chaque appareil.' },
    keep: {
      title: 'Garder la même adresse',
      text: "La punaise garde toujours la même adresse. C'est utile pour une imprimante ou une caméra."
    },
    cookies: {
      title: 'Cookies',
      text: "Le routeur se souvient des appareils. Supprimez un cookie pour qu'il redemande le code la prochaine fois."
    }
  },
  pppoe: {
    page: {
      title: 'Abonnés PPPoE',
      text: 'Cette page suit vos clients au mois. Chacun a son compte et sa date de paiement.'
    },
    profiles: {
      title: 'Profils PPPoE',
      text: 'Commencez par cet onglet : créez une formule pour chaque débit vendu.'
    },
    add: { title: 'Nouvel abonné', text: "Ce bouton crée le compte d'un client." },
    name: { title: 'Nom de connexion', text: 'Choisissez bien ce nom. Il ne se change plus ensuite.' },
    password: {
      title: 'Mot de passe',
      text: "Cliquez sur Générer, puis notez le mot de passe. Il n'est montré qu'une seule fois."
    },
    tracking: {
      title: 'Suivre les paiements',
      text: 'Avec le suivi, vous réglez le montant du mois et la prochaine échéance.'
    },
    state: {
      title: "État de l'abonné",
      text: "Les retards sont toujours en haut. Un abonné en retard n'est pas coupé : c'est vous qui décidez."
    },
    connections: { title: 'Connexions', text: 'Ici, les abonnés en ligne en ce moment.' },
    pay: { title: 'Encaisser', text: 'Cliquez ici quand un abonné vous paie.' },
    months: {
      title: 'Nombre de mois',
      text: 'Choisissez de 1 à 12 mois. Le montant est calculé pour vous.'
    },
    due: { title: 'Nouvelle échéance', text: 'Vérifiez la nouvelle date avant de valider.' },
    cash: { title: 'Entrée dans la caisse', text: "Si la caisse est ouverte, l'argent y entre tout seul." },
    suspend: {
      title: 'Suspendre ou réactiver',
      text: "Suspendre coupe l'abonné, et l'empêche de revenir. Réactiver lui rend l'accès."
    },
    payments: { title: 'Paiements', text: 'Retrouvez ici ses paiements. Seul le dernier peut être annulé.' }
  },
  settings: {
    business: {
      title: 'Commerce',
      text: 'Ici, le nom, le logo et la devise de votre commerce. Ils apparaissent sur vos tickets et dans la caisse.'
    },
    routers: {
      title: 'Routeurs',
      text: 'Ajoutez ici vos routeurs, avec leur adresse, leur utilisateur et leur mot de passe.'
    },
    test: {
      title: 'Tester la connexion',
      text: "Testez toujours la connexion avant d'enregistrer. Si le routeur est bloqué, Tapakila vous donne la commande à taper."
    },
    tickets: {
      title: 'Tickets imprimés',
      text: "Écrivez ici votre contact, le nom du Wi-Fi, et l'adresse où le client tape son code."
    },
    appearance: { title: 'Apparence', text: 'Choisissez le thème clair, sombre, ou celui de Windows.' },
    account: {
      title: 'Compte',
      text: 'Changez ici votre mot de passe. Gardez-le en lieu sûr : personne ne peut le retrouver à votre place.'
    },
    updates: {
      title: 'Mises à jour',
      text: "Tapakila cherche les nouvelles versions tout seul. Vous choisissez quand l'installer."
    },
    end: { title: 'Fin de la visite', text: 'Vous connaissez maintenant Tapakila. Bonnes ventes !' }
  }
} as const
