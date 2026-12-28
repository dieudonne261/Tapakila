// Texte du guide d'utilisation. Les libellés en gras sont ceux de l'interface (src/shared/i18n/fr.ts).
import { chapitre, code, etapes, figure, liste, logo, note, ref, section, tableau } from './mise-en-page.mjs'

const TITRES = [
  ['demarrer', 'Démarrer', 'Installer, créer le compte, découvrir la fenêtre'],
  ['routeurs', 'Routeurs', 'Préparer un MikroTik et le relier à Tapakila'],
  ['profils', 'Profils et tarifs', 'Durée, débit et prix de vos tickets'],
  ['tickets', 'Tickets', 'Générer, imprimer et suivre vos lots'],
  ['surveiller', 'Surveiller', 'Clients en ligne, état des routeurs, trafic'],
  ['ventes', 'Ventes', 'Rapports, exports et annulations'],
  ['caisse', 'Caisse', 'Ouvrir, noter, clôturer, comprendre un écart'],
  ['reseau', 'Réseau', 'Accès sans ticket, blocages, adresses fixes'],
  ['pppoe', 'Abonnés PPPoE', 'Comptes, échéances et paiements'],
  ['reglages', 'Réglages et entretien', 'Mises à jour, sauvegardes, changement de PC'],
  ['depannage', 'Dépannage', 'Que faire devant un message'],
  ['annexes', 'Annexes', 'Essais avant la vente, raccourcis, lexique']
]
const chapitres = Object.fromEntries(TITRES.map(([id, titre], i) => [id, { n: i + 1, titre }]))
const page = (id, ...html) => ({ chapitre: chapitres[id], html: html.join('\n') })
const tete = (id, intro) => chapitre(id, chapitres[id].titre, intro)

export const pages = (version) => [
  {
    classe: 'couverture',
    chapitre: null,
    html: `
      <i class="coupe h1"></i><i class="coupe h2"></i><i class="coupe v1"></i><i class="coupe v2"></i>
      <div class="billet">
        <div class="tete">${logo(17)}<span>Tickets Wi-Fi pour MikroTik</span></div>
        <div class="boite"><p>Guide d'utilisation</p><h1>tapakila</h1></div>
        <div class="prix"><span><span data-total></span> pages</span><span>Version ${version}</span></div>
        <div class="mode">Ouvrez <b>Tapakila</b>, choisissez votre routeur, puis suivez les étapes de chaque chapitre.</div>
        <div class="contact">Logiciel gratuit, édité par Dede Services, dede.is-a.dev</div>
      </div>`
  },

  // ---------------------------------------------------------------- sommaire
  {
    chapitre: null,
    html: `
      <header class="chapitre"><h1>Sommaire</h1><p>Tapakila vend et suit vos tickets Wi-Fi sur vos routeurs MikroTik. Il tient aussi la caisse et les abonnements.</p></header>
      <ol class="sommaire">
        <li><a href="#journee"><b></b><b>Ma journée</b><span>Une fiche à découper et à coller près de la caisse</span><span data-page="journee"></span></a></li>
        ${TITRES.map(([id, titre, texte], i) => `<li><a href="#${id}"><b>${i + 1}</b><b>${titre}</b><span>${texte}</span><span data-page="${id}"></span></a></li>`).join('')}
      </ol>
      ${section('Se repérer dans ce guide', `<p>Le numéro noir au bord de chaque page est celui du chapitre. Les mots <b>en gras</b> sont écrits exactement comme à l'écran. <b>Réglages › Routeurs</b> veut dire : ouvrez Réglages, puis Routeurs.</p>
        <p>Les noms, codes, numéros et montants des images sont inventés.</p>`)}`
  },

  // ---------------------------------------------------------------- fiche du jour
  {
    chapitre: null,
    html: `
      <div class="fiche" id="journee">
        <h1>Ma journée avec Tapakila</h1>
        <div class="moment"><h2>Le matin</h2>${etapes([
          'Ouvrez Tapakila et tapez votre mot de passe.',
          'Sur le <b>Tableau de bord</b>, vérifiez que chaque routeur est <b>En ligne</b>.',
          'Dans <b>Caisse</b>, comptez le tiroir, tapez le fond, puis <b>Ouvrir la caisse</b>.'
        ])}</div>
        <div class="moment"><h2>Dans la journée</h2>${etapes([
          'Vendez les tickets imprimés. La vente se compte seule quand le client tape son code.',
          'Notez chaque <b>Entrée</b> et chaque <b>Sortie</b> d\'argent dans <b>Caisse</b>, tout de suite.',
          'Il reste peu de tickets : <b>Ctrl+G</b> pour en générer, <b>Ctrl+P</b> pour les imprimer.',
          'Vous vous éloignez : <b>Ctrl+L</b> verrouille Tapakila.'
        ])}</div>
        <div class="moment"><h2>Le soir</h2>${etapes([
          'Vérifiez que les routeurs sont en ligne : leurs dernières ventes doivent être lues.',
          'Comptez l\'argent du tiroir.',
          'Dans <b>Caisse</b>, cliquez sur <b>Clôturer</b>, tapez le montant compté et expliquez l\'écart s\'il y en a un.',
          'Fermez Tapakila. Les routeurs continuent seuls toute la nuit.'
        ])}</div>
        <div class="bas"><span>À découper et à coller près de la caisse</span>${logo(7)}</div>
      </div>`
  },

  // ---------------------------------------------------------------- 1. démarrer
  page('demarrer',
    tete('demarrer', "Installez Tapakila sur le PC de caisse, créez votre compte, puis suivez l'ordre de mise en route."),
    section('Ce qu\'il vous faut', liste([
      'Un PC avec <b>Windows 10 ou 11</b> (64 bits).',
      'Un ou plusieurs routeurs <b>MikroTik</b> avec un hotspot déjà en service, joignables depuis ce PC.',
      'Une imprimante A4 pour les tickets.'
    ]) + '<p>Internet n\'est pas nécessaire pour travailler. Il sert seulement aux mises à jour.</p>'),
    section('Installer', etapes([
      `Copiez <b>Tapakila-Installation-${version}.exe</b> sur le PC, depuis une clé USB ou la page de téléchargement : <code>github.com/dieudonne261/Tapakila/releases</code>`,
      'Ouvrez ce fichier. Il ne demande pas de droits d\'administrateur.',
      'Si Windows affiche « Windows a protégé votre ordinateur », cliquez sur <b>Informations complémentaires</b>, puis sur <b>Exécuter quand même</b>. L\'installateur n\'est pas signé, ce message est donc attendu.',
      'Tapakila s\'ouvre seul et ajoute un raccourci sur le bureau.'
    ])),
    section('Créer votre compte', figure('creation', [
      'Le nom affiché dans Tapakila.',
      'Au moins 8 caractères, à taper deux fois.',
      'Tapakila vous demande ensuite le nom de votre commerce.',
      `Vous avez déjà Tapakila ailleurs ? Reprenez tout ici, ${ref('changer-pc')}.`
    ], { forme: 'cote', largeur: 57 })),
    note('Gardez ce mot de passe en lieu sûr', 'Il n\'existe pas de bouton « mot de passe oublié » : personne ne peut le retrouver à votre place. Écrivez-le sur un papier rangé hors du cyber.')
  ),
  page('demarrer',
    section('Présenter votre commerce', '<p>Juste après la création du compte, Tapakila demande qui vous êtes. Vous ne le verrez qu\'une fois.</p>' + figure('commerce', [
      'Le nom imprimé sur chaque ticket et chaque rapport.',
      'La monnaie de votre caisse. Choisissez-la dans la liste, ou écrivez la vôtre.',
      'Facultatif. Sans logo, le nom prend sa place.',
      'Tapakila s\'ouvre.'
    ], { forme: 'cote', largeur: 84 }), 'commerce'),
    section('Changer d\'avis', '<p>Tout se modifie dans <b>Réglages › Commerce</b>.</p>' + liste([
      '<b>Nom et logo</b> : les tickets imprimés ensuite les portent. Un logo noir sur fond blanc sort mieux qu\'un logo en couleurs.',
      '<b>Devise</b> : clôturez d\'abord la caisse. Vos routeurs suivent. Les ventes et les clôtures déjà faites gardent l\'ancienne.'
    ])),
    section('Les centimes', '<p>Écrivez <b>12,50</b> pour douze et demi. En ariary ou en FCFA, qui n\'ont pas de centimes, Tapakila n\'accepte que des nombres entiers.</p>'),
    section('Conditions d\'utilisation', liste([
      'Tapakila est <b>gratuit</b>, même pour gagner de l\'argent avec vos tickets.',
      'Vous pouvez donner l\'installateur à d\'autres. Vous ne pouvez pas le vendre, ni diffuser une version modifiée.',
      'Il est fourni <b>sans garantie</b> : faites les essais conseillés et gardez des sauvegardes.',
      'Vos données restent sur votre PC.'
    ]) + '<p>Réglages en donne le résumé. Le texte complet s\'appelle <code>conditions-utilisation.txt</code>, dans le dossier <code>resources</code> de Tapakila.</p>', 'conditions')
  ),
  page('demarrer',
    section('La fenêtre', '<p>Tout part du menu de gauche. Le routeur choisi en haut est celui sur lequel vous travaillez dans Tickets, Profils, Connectés, Trafic, Réseau et PPPoE.</p>', 'fenetre'),
    figure('fenetre', [
      '<b>Le menu.</b> Une page par activité. <b>Ctrl+B</b> le replie pour gagner de la place.',
      '<b>Le routeur choisi.</b> Cliquez pour en changer.',
      '<b>Son état</b> et le temps écoulé depuis sa dernière réponse.',
      '<b>La visite guidée</b> de la page ouverte, à voix haute.',
      '<b>Thème</b> clair ou sombre, puis <b>Verrouiller</b> sans fermer.',
      '<b>La page ouverte.</b> Ses boutons principaux sont en haut à droite.',
      '<b>Réglages</b> du logiciel, avec les mises à jour.'
    ]),
    `<div class="deux">${tableau(['Page', 'Pour'], [
      ['<b>Tableau de bord</b>', `Voir si tout va bien, ${ref('tableau-de-bord')}`],
      ['<b>Connectés</b>', `Suivre les clients, ${ref('connectes')}`],
      ['<b>Trafic</b>', `Voir le débit, ${ref('trafic')}`],
      ['<b>Tickets</b>', `Générer, imprimer, ${ref('tickets')}`],
      ['<b>Profils</b>', `Fixer les tarifs, ${ref('profils')}`]
    ], ['33mm'])}${tableau(['Page', 'Pour'], [
      ['<b>Ventes</b>', `Lire les rapports, ${ref('ventes')}`],
      ['<b>Caisse</b>', `Ouvrir, clôturer, ${ref('caisse')}`],
      ['<b>Réseau</b>', `Autoriser, bloquer, ${ref('reseau')}`],
      ['<b>PPPoE</b>', `Suivre les abonnés, ${ref('pppoe')}`],
      ['<b>Réglages</b>', `Préparer, entretenir, ${ref('reglages')}`]
    ], ['26mm'])}</div>`
  ),
  page('demarrer',
    section('Se connecter et verrouiller', `<p>Tapakila demande le mot de passe à chaque ouverture. Il se verrouille aussi :</p>${liste([
      'après <b>10 minutes</b> sans souris ni clavier ;',
      'quand Windows se verrouille ou se met en veille ;',
      'quand vous appuyez sur <b>Ctrl+L</b>.'
    ])}<p>Verrouillé, il continue de travailler : les ventes sont lues et les tickets en cours d'envoi arrivent sur le routeur.</p>
    ${figure('connexion', ['Tapez le mot de passe, puis Entrée. Après 5 erreurs, attendez 60 secondes.'], { forme: 'cote', largeur: 56, marge: 5 })}`),
    section('Mettre en route, dans cet ordre', '<p>La fenêtre de bienvenue vous mène du routeur à la première impression. Elle revient à chaque étape faite ; <b>Plus tard</b> la ferme pour de bon.</p>' + etapes([
      `Préparez et ajoutez votre premier routeur : ${ref('routeurs')}.`,
      `Créez vos tarifs : ${ref('profils')}. Les profils faits avec Mikhmon sont déjà là.`,
      `Écrivez les informations à imprimer sur les tickets : ${ref('infos-tickets')}.`,
      `Générez et imprimez un premier lot : ${ref('generer')}.`,
      `Ouvrez votre première caisse : ${ref('caisse')}.`,
      `Faites les essais conseillés avant de vendre : ${ref('annexes')}.`
    ]), 'ordre'),
    section('PC éteint, routeur allumé', `<p>Le routeur n'a pas besoin du PC. PC éteint, vos clients continuent de se connecter, les tickets finissent à l'heure et le routeur note chaque vente. Tapakila les reprend à la prochaine ouverture.</p>`),
    section('Vous veniez de Mikhmon', `<p>Tapakila lit les profils et les ventes que Mikhmon a laissés sur le routeur. Les tickets déjà vendus fonctionnent toujours. La page Tickets ne montre que les lots générés avec Tapakila.</p><p>Gardez Mikhmon en secours tant que vos essais ne sont pas terminés.</p>`)
  ),

  // ---------------------------------------------------------------- 2. routeurs
  page('routeurs',
    tete('routeurs', 'Chaque routeur se prépare une seule fois. Ensuite, Tapakila s\'y reconnecte seul.'),
    section('Préparer le MikroTik', `<p>Tapakila a besoin d'un utilisateur à lui sur le routeur. Dans <b>Winbox</b>, ouvrez <b>New Terminal</b> et collez ces lignes, avec votre propre mot de passe :</p>
      ${code([
        '/user group add name=tapakila policy=api,read,write',
        '/user add name=tapakila group=tapakila password=UnMotDePasseLong',
        '/ip service set api disabled=no address=192.168.88.0/24'
      ])}
      ${liste([
        'La première ligne crée un groupe limité au strict nécessaire : il n\'ouvre ni Winbox, ni les fichiers du routeur.',
        'La deuxième crée l\'utilisateur <b>tapakila</b>.',
        'La troisième ouvre l\'accès aux seuls PC de votre réseau local. Remplacez <code>192.168.88.0/24</code> par le vôtre.'
      ])}`, 'preparer'),
    section('Vérifier son heure', `<p>L'heure du routeur décide de la fin des tickets et de la date des ventes. Contrôlez-la dans Winbox, <b>System › Clock</b>. Si elle repart en 1970 après une coupure de courant, réglez une mise à l'heure automatique (client NTP).</p>`),
    note('N\'utilisez pas admin', 'Avec un utilisateur réservé à Tapakila, vous pouvez changer le mot de passe d\'admin sans rien casser, et l\'accès du PC de caisse reste limité.')
  ),
  page('routeurs',
    section('Ajouter le routeur', '<p>Ouvrez <b>Réglages › Routeurs</b>, puis <b>Ajouter un routeur</b>.</p>', 'ajouter-routeur'),
    figure('routeur-ajout', [
      'Le nom que vous verrez partout : le lieu, par exemple.',
      'Son adresse sur votre réseau. Le port 8728 convient presque toujours.',
      'L\'utilisateur et le mot de passe créés à l\'étape précédente.',
      'Celle de votre commerce. Dans une autre devise, ses ventes n\'entrent pas dans la caisse.',
      'À faire avant d\'enregistrer. « Connecté à… » doit s\'afficher.',
      'Le routeur apparaît aussitôt dans le haut de la fenêtre.'
    ], { forme: 'cote', largeur: 114 }),
    section('Connexion chiffrée', `<p>Facultatif sur un réseau local à vous. Créez d'abord un certificat, dans le terminal de Winbox :</p>
      ${code([
        '/certificate add name=tapakila common-name=tapakila days-valid=3650',
        '/certificate sign tapakila',
        '/ip service set api-ssl certificate=tapakila disabled=no port=8729'
      ])}
      <p>Cochez ensuite <b>Connexion chiffrée (SSL)</b> dans Tapakila. Le port passe à 8729.</p>`, 'ssl'),
    section('Le mot de passe du routeur', '<p>Windows le chiffre sur ce PC. Tapakila ne le montre jamais et ne peut pas le relire ailleurs.</p>')
  ),
  page('routeurs',
    section('Routeur neuf : le débloquer', `<p>MikroTik livre ses petits routeurs récents, sous RouterOS 7, avec le hotspot et les tâches planifiées coupés. Sans eux, les tickets n'expirent jamais. Le test de connexion vous prévient, et Tapakila refuse d'enregistrer un profil. À faire une seule fois :</p>
      ${etapes([
        'Dans Winbox, ouvrez <b>New Terminal</b> et collez la ligne ci-dessous.',
        'Dans les 5 minutes, débranchez le courant du routeur, puis rebranchez-le. Un simple redémarrage annule la demande.',
        'Dans Tapakila, testez de nouveau la connexion.'
      ])}
      ${code(['/system/device-mode/update hotspot=yes scheduler=yes'])}
      <p>Si le hotspot existait déjà, vérifiez dans <b>IP › Hotspot</b> qu'il est de nouveau actif.</p>`, 'debloquer'),
    note('RouterOS 6 ou 7 ?', 'La version s\'affiche au test de connexion. Tapakila travaille avec les deux. La version 7 a été essayée avec un routeur simulé : faites bien les essais des annexes avant de vendre.')
  ),
  page('routeurs',
    section('Suivre l\'état de vos routeurs', '<p>Tapakila garde une connexion ouverte avec chacun d\'eux. Un routeur en panne n\'empêche jamais de travailler avec les autres.</p>'),
    figure('routeurs', [
      'Ajoutez autant de routeurs que nécessaire.',
      'Adresse, utilisateur, devise et état. À droite : reconnecter, modifier, supprimer.'
    ]),
    tableau(['État', 'Ce que cela veut dire', 'Que faire'], [
      ['<b>En ligne</b>', 'Le routeur répond.', 'Rien.'],
      ['<b>Connexion…</b>', 'Tapakila essaie de le joindre.', 'Patientez quelques secondes.'],
      ['<b>Hors ligne</b>', 'Il ne répond plus. Tapakila réessaie après 5 secondes, 15 secondes, puis chaque minute.', `Vérifiez le courant et le câble. <b>Reconnecter</b> réessaie tout de suite. Voir ${ref('depannage')}.`]
    ], ['32mm', '74mm']),
    section('Plusieurs routeurs', '<p>Tickets, Profils, Connectés, Trafic, Réseau et PPPoE montrent le routeur choisi en haut de la fenêtre. Tableau de bord, Ventes et Caisse les réunissent tous.</p>'),
    section('Modifier un routeur', '<p>Le crayon change son nom, son adresse ou son utilisateur. Pour un nouveau mot de passe, cochez <b>Changer le mot de passe</b>.</p>'),
    section('Supprimer un routeur', '<p>Le routeur lui-même n\'est pas modifié. Ses ventes et ses caisses passées restent dans Tapakila. Si vous le rajoutez, ses ventes lui reviennent sans être comptées deux fois.</p>')
  ),

  // ---------------------------------------------------------------- 3. profils
  page('profils',
    tete('profils', 'Un profil est un tarif : une durée, un débit et un prix. Chaque ticket appartient à un profil.'),
    figure('profils', [
      'Créez un tarif de plus.',
      'Dans l\'ordre : modifier, copier vers un autre routeur, supprimer.',
      'Ce qui arrive au ticket quand sa durée est finie.'
    ]),
    section('Changer un prix', '<p>Modifiez le profil : les prochains lots prennent le nouveau prix. Un ticket déjà imprimé par Tapakila reste compté au prix écrit dessus. Les clients en ligne ne sont pas coupés.</p>'),
    section('Copier vers un autre routeur', '<p>Cliquez sur <b>Copier vers d\'autres routeurs</b> et cochez les destinations. Le résultat s\'affiche pour chacune. Si le nom existe déjà là-bas, la copie est refusée : rien n\'est écrasé.</p>'),
    section('Supprimer', '<p>Un profil encore utilisé par des tickets ne se supprime pas. Le profil <b>default</b> de MikroTik non plus.</p>')
  ),
  page('profils',
    section('Créer un tarif', '<p>Cliquez sur <b>Nouveau profil</b>.</p>', 'creer-profil'),
    figure('profil-nouveau', [
      'Court et sans accent : <b>1-Heure</b>, <b>1-Jour</b>.',
      'Vitesse d\'envoi et de réception. <b>1M</b> et <b>2M</b> suffisent pour naviguer. Vide : sans limite.',
      'Le prix imprimé et compté en caisse.',
      '<b>1</b> : un seul appareil à la fois avec ce code.',
      'Laissez le choix proposé : la vente est alors comptée.',
      'Le compte à rebours part à la <b>première connexion</b>, pas à l\'achat.',
      'Le code ne marche plus que sur le premier appareil.'
    ], { forme: 'cote', largeur: 104 }),
    tableau(['À l\'expiration', 'Le ticket', 'La vente'], [
      ['<b>Supprimer, vente enregistrée</b><br>Conseillé', 'Disparaît du routeur à la fin.', 'Comptée dans Ventes et Caisse.'],
      ['<b>Bloquer, vente enregistrée</b>', 'Ne marche plus, mais reste visible sur le routeur.', 'Comptée dans Ventes et Caisse.'],
      ['<b>Supprimer</b> ou <b>Bloquer</b>', 'Disparaît, ou ne marche plus.', '<b>Pas comptée.</b> À éviter pour un tarif payant.'],
      ['<b>Pas d\'expiration</b>', 'Marche sans fin.', '<b>Pas comptée.</b>']
    ], ['56mm', '62mm']),
    note('« Expiration inactive »', 'Le routeur a perdu la tâche qui arrête ces tickets. Ouvrez le profil et cliquez sur <b>Enregistrer</b> : elle est recréée. Tapakila refuse de générer des tickets avec un tel profil.')
  ),

  // ---------------------------------------------------------------- 4. tickets
  page('tickets',
    tete('tickets', 'Vous générez un lot, vous l\'imprimez sur du papier A4, vous le découpez, vous le vendez.'),
    section('Écrire vos informations', `<p>À faire une seule fois, dans <b>Réglages › Tickets imprimés</b>. Chaque case s'enregistre quand vous la quittez. Le nom et le logo se règlent à part : ${ref('commerce')}.</p>`, 'infos-tickets'),
    figure('reglages-tickets', [
      'En bas du ticket normal : votre adresse, votre téléphone. 45 caractères au plus.',
      'Le nom du Wi-Fi, tel que le client le voit sur son téléphone.',
      'La page où il tape son code, par exemple <b>soa.net</b>.'
    ]),
    note('Réseau Wi-Fi et adresse, routeur par routeur', 'Remplissez-les pour chacun. S\'il en manque une, l\'impression est bloquée et Tapakila vous dit laquelle.')
  ),
  page('tickets',
    section('Générer un lot', '<p>Dans <b>Tickets</b>, cliquez sur <b>Générer des tickets</b>, ou appuyez sur <b>Ctrl+G</b> depuis n\'importe quelle page.</p>', 'generer'),
    figure('tickets-generer', [
      'Le tarif. Son prix et sa durée sont copiés dans le lot.',
      'De 1 à 500 tickets. Des multiples de 18 remplissent les feuilles.',
      'Le mélange évite les caractères qui se confondent : i, l, o, 0 et 1.',
      'Un seul code à taper : le plus simple pour le client.',
      'Pour vous y retrouver : la semaine, le vendeur.',
      'Ce que rapportera le lot une fois vendu.',
      'L\'envoi commence.'
    ], { forme: 'cote', largeur: 114 }),
    section('Pendant l\'envoi', '<p>Vous pouvez changer de page ou verrouiller Tapakila. Laissez seulement le PC allumé. Si l\'envoi est coupé, rien n\'est perdu : le lot devient <b>Incomplet</b> et se reprend.</p>'),
    section('Les cases facultatives', liste([
      '<b>Préfixe</b> : quelques lettres au début de chaque code.',
      '<b>Limite de temps</b> : temps de connexion total, en plus de la validité du profil.',
      '<b>Limite de données</b> : le ticket s\'arrête quand elle est atteinte.'
    ])),
    section('Combien en générer', '<p>De quoi vendre une semaine ou deux. Des tickets neufs ne se périment pas : leur durée ne commence qu\'à la première connexion. Mais un gros stock imprimé se perd ou se vole plus facilement.</p>'),
    section('Dans Winbox', '<p>Ne modifiez pas le commentaire des tickets neufs : c\'est lui qui permet à Tapakila de reconnaître son lot pour l\'imprimer ou l\'annuler.</p>')
  ),
  page('tickets',
    section('Imprimer un lot', '<p>Cliquez sur l\'imprimante au bout de la ligne. <b>Ctrl+P</b> ouvre directement le lot le plus récent.</p>', 'imprimer'),
    figure('tickets-imprimer', [
      '<b>Normal</b>, 18 par page, avec le mode d\'emploi. <b>Petit</b>, 40 par page.',
      'Les tickets déjà utilisés sont retirés d\'office.',
      'Garde une copie sur le PC ou une clé USB.',
      'Ouvre la fenêtre d\'impression de Windows.'
    ], { largeur: 160 }),
    section('Avant d\'imprimer', '<p>Choisissez A4 et l\'échelle 100 % dans la fenêtre de Windows. Pour un premier lot, imprimez une seule page et vérifiez que les traits de coupe sont bien droits.</p>'),
    note('Une réimpression donne les mêmes codes', 'Tapakila vous le rappelle avec la date de la dernière impression. Détruisez les anciennes feuilles : deux clients ne peuvent pas utiliser le même ticket.')
  ),
  page('tickets',
    section('Suivre vos lots', '<p>La page <b>Tickets</b> montre les lots du routeur choisi, du plus récent au plus ancien.</p>', 'lots'),
    figure('tickets', [
      'Un nouveau lot.',
      'Dans l\'ordre : voir les codes, imprimer, annuler.'
    ]),
    tableau(['État du lot', 'Signification', 'Que faire'], [
      ['<b>Envoi : 40 sur 90</b>', 'Les tickets arrivent sur le routeur un par un.', 'Attendez la fin avant d\'imprimer.'],
      ['<b>Prêt</b>', 'Tous les tickets sont sur le routeur.', 'Imprimez.'],
      ['<b>Incomplet : 40 sur 90</b>', 'Coupure, routeur éteint ou Tapakila fermé pendant l\'envoi.', 'Cliquez sur <b>Reprendre</b>. Aucun ticket n\'est créé deux fois.'],
      ['<b>Annulé</b>', 'Les tickets neufs ont été supprimés du routeur.', 'Détruisez les feuilles imprimées.']
    ], ['44mm', '66mm']),
    section('Annuler un lot', '<p>Les tickets jamais utilisés sont supprimés du routeur. Ceux qui ont déjà servi continuent jusqu\'à leur fin.</p>'),
    section('Un ticket « Refusé »', '<p>Ouvrez <b>Voir les codes</b> : le message du routeur est écrit à côté du code. Ce ticket n\'existe pas, et il n\'est jamais imprimé.</p>'),
    section('Retrouver un lot', '<p>Donnez un commentaire à chaque lot. La page garde les 200 derniers lots du routeur, même annulés.</p>')
  ),

  // ---------------------------------------------------------------- 5. surveiller
  page('surveiller',
    tete('surveiller', 'Voyez d\'un coup d\'œil si tout va bien, qui est en ligne et ce que consomme votre connexion.'),
    section('Tableau de bord', '<p>La première page à l\'ouverture. Elle se met à jour toutes les 10 secondes.</p>', 'tableau-de-bord'),
    figure('tableau-de-bord', [
      'Tous les clients en ligne, tous routeurs réunis.',
      'Routeur hors ligne, ou processeur au-dessus de 90 %.',
      'Abonnés PPPoE dont l\'échéance est passée.',
      'Charge du routeur. Une valeur haute en continu annonce des lenteurs.',
      'Ouvre le trafic, ou les clients, de ce routeur.'
    ]),
    section('Les alertes', '<p>Un message apparaît en bas à droite, quelle que soit la page. L\'alerte reste sur le tableau de bord jusqu\'au retour à la normale. Tapakila doit être ouvert pour vous prévenir.</p>')
  ),
  page('surveiller',
    section('Clients en ligne', '<p>La page <b>Connectés</b> suit le routeur choisi. <b>F5</b> l\'actualise tout de suite.</p>', 'connectes'),
    figure('connectes', [
      'Clients en ligne, tickets désactivés, appareils vus par le routeur.',
      'Cherchez un code, une adresse IP ou une adresse MAC.',
      'Le temps qui reste avant la fin du ticket.',
      'Dans l\'ordre : déconnecter, désactiver, réinitialiser.'
    ]),
    tableau(['Action', 'Effet pour le client', 'Quand s\'en servir'], [
      ['<b>Déconnecter</b>', 'Coupé. Il peut revenir en retapant son code.', 'Client bloqué, appareil à changer.'],
      ['<b>Désactiver</b>', 'Coupé, et son code ne marche plus. Le temps du ticket continue de passer.', 'Ticket volé, abus. Se réactive dans l\'onglet <b>Désactivés</b>.'],
      ['<b>Réinitialiser</b>', 'Coupé. Son ticket redevient neuf, avec toute sa durée.', 'Geste commercial. <b>Une deuxième vente sera comptée</b> à sa prochaine connexion : annulez-la dans Ventes.']
    ], ['30mm', '68mm'])
  ),
  page('surveiller',
    section('Trafic en direct', '<p>Le débit de chaque prise et réseau du routeur, mesuré toutes les 2 secondes.</p>', 'trafic'),
    figure('trafic', [
      'Ce que vos clients téléchargent.',
      'Ce qu\'ils envoient.',
      'Cliquez sur une ligne pour voir sa courbe des 5&nbsp;dernières minutes.'
    ]),
    section('Quelle ligne regarder', liste([
      'Côté <b>Clients</b> : votre Wi-Fi.',
      'Côté <b>Internet ou réseau</b> : votre arrivée Internet, souvent <b>ether1</b>.',
      '<b>Débranchée</b> : rien n\'est relié à cette prise.'
    ]) + '<p>L\'historique n\'est pas gardé : la courbe repart quand vous quittez la page.</p>'),
    section('Les appareils', '<p>Dans <b>Connectés › Appareils</b>, « Sans ticket » désigne un appareil relié au Wi-Fi qui n\'a pas encore tapé de code. Supprimer un appareil de cette liste ne le bloque pas : il réapparaît. Pour le bloquer, voyez ' + ref('reseau') + '.</p>')
  ),

  // ---------------------------------------------------------------- 6. ventes
  page('ventes',
    tete('ventes', 'Une vente est comptée quand le client tape son code pour la première fois, pas quand vous lui donnez le ticket.'),
    figure('ventes', [
      'Par jour, par semaine (dès lundi) ou par mois.',
      'Remontez dans le temps.',
      'Tous les routeurs, ou un seul.',
      'Comparé à la période précédente, au même moment.',
      'Passez la souris sur une colonne pour lire son montant.'
    ]),
    section('D\'où viennent ces chiffres', `<p>Le routeur note chaque vente. Tapakila les copie sur le PC à la connexion, puis toutes les minutes. L'historique est donc gardé même si le routeur est remis à zéro, à condition que Tapakila l'ait lu avant.</p>
      <p>Un routeur hors ligne est signalé en haut de la page. Ses ventes arriveront à son retour, à leur vraie date.</p>`)
  ),
  page('ventes',
    section('Le détail', '<p>Plus bas dans la page : les totaux par tarif, par routeur, puis chaque vente.</p>'),
    figure('ventes-detail', [
      'Les tarifs qui rapportent le plus, d\'abord.',
      'La part de chaque lieu.',
      'Un classeur avec le résumé et toutes les ventes.',
      'Un rapport prêt à imprimer.',
      'Annuler une vente.'
    ]),
    section('Annuler une vente', '<p>Pour un ticket offert ou compté deux fois. Le motif est obligatoire. La vente reste visible, barrée, et ne compte plus. C\'est définitif.</p>', 'annuler-vente'),
    section('Les messages en haut de page', liste([
      '<b>Ventes non enregistrées pour…</b> Ce tarif ne note pas ses ventes. Ouvrez-le et choisissez « vente enregistrée sur le routeur ».',
      '<b>Date estimée : horloge du routeur perdue.</b> Le routeur n\'avait plus l\'heure. La vente prend la date de sa voisine.'
    ]))
  ),

  // ---------------------------------------------------------------- 7. caisse
  page('caisse',
    tete('caisse', 'Tapakila calcule ce que le tiroir devrait contenir. Le soir, vous comptez, et l\'écart s\'affiche.'),
    section('Le calcul', `<table class="somme"><tbody>
        <tr><td>Fond de caisse, compté le matin</td><td>20 000 Ar</td></tr>
        <tr><td>Ventes de tickets</td><td>+ 46 500 Ar</td></tr>
        <tr><td>Entrées : photocopies, abonnements…</td><td>+ 3 000 Ar</td></tr>
        <tr><td>Sorties : achats, retraits…</td><td>− 5 000 Ar</td></tr>
        <tr><td>Attendu dans le tiroir</td><td>64 500 Ar</td></tr></tbody></table>
      <p>Il n'y a qu'une caisse ouverte à la fois, dans la devise de votre commerce.</p>`),
    section('Le matin : ouvrir', '<p>Comptez les pièces et les billets, puis tapez le total.</p>', 'ouvrir-caisse'),
    figure('caisse-fermee', [
      'Le montant de la dernière clôture est proposé. Corrigez-le si vous avez retiré de l\'argent.',
      'Les ventes comptent à partir de maintenant.',
      `Les routeurs dont l'argent arrive dans ce tiroir : ${ref('routeurs-caisse')}.`
    ])
  ),
  page('caisse',
    section('Dans la journée', '<p>Les ventes de tickets s\'ajoutent seules. À vous de noter le reste, au moment où l\'argent bouge.</p>', 'journee-caisse'),
    figure('caisse-ouverte', [
      'Le fond du matin.',
      'Les tickets utilisés depuis l\'ouverture.',
      'Ce que le tiroir doit contenir à cet instant.',
      'De l\'argent entre : photocopies, boissons.',
      'De l\'argent sort : papier, retrait du gérant.',
      'Le soir.'
    ], { largeur: 156 }),
    figure('caisse-entree', [
      'Le montant : « 2 000 », « 2000 » ou « 12,50 ».',
      'Quelques mots pour vous en souvenir.'
    ], { forme: 'cote', largeur: 92 }),
    section('Vous vous êtes trompé ?', '<p>Supprimez la ligne avec la corbeille, tant que la caisse est ouverte. La suppression est notée dans le journal de Tapakila.</p>')
  ),
  page('caisse',
    section('Le soir : clôturer', etapes([
      'Vérifiez que les routeurs sont en ligne.',
      'Comptez tout l\'argent du tiroir.',
      'Cliquez sur <b>Clôturer</b>. Tapakila relit d\'abord les dernières ventes.',
      'Remplissez la fenêtre, lisez l\'écart, puis validez.'
    ]), 'cloturer'),
    figure('caisse-cloture', [
      'Ce que vous avez compté, fond compris.',
      'Facultatif. L\'argent des tickets vendus que les clients n\'ont pas encore utilisés.',
      'Calculé pendant que vous tapez.',
      'Obligatoire s\'il y a un écart.',
      'Définitif : une caisse clôturée ne change plus.'
    ], { forme: 'cote', largeur: 114 }),
    section('Les tickets pas encore utilisés', `<p>Un client achète à 18 h un ticket de 1 500 Ar et ne s'en sert que demain. L'argent est dans le tiroir, mais la vente sera comptée demain. Sans cette case, vous auriez un surplus ce soir et un manque demain.</p>
      <p>Tapez <b>1 500</b> : Tapakila l'ajoute ce soir et le retire de la caisse suivante. Comptez tous les tickets dans ce cas, même vendus les jours précédents.</p>`, 'pas-utilises'),
    section('Après la clôture', '<p>La caisse est fermée. Les ventes de la nuit entreront dans la prochaine. Laissez le fond dans le tiroir et rangez le reste : le lendemain matin, vous corrigerez le montant proposé.</p>')
  ),
  page('caisse',
    section('Comprendre un écart', tableau(['', 'Causes fréquentes'], [
      ['<b>Manque</b>', 'Erreur de monnaie, sortie non notée, ticket offert, vente annulée oubliée.'],
      ['<b>Surplus</b>', 'Entrée non notée, tickets vendus pas encore utilisés, routeur hors ligne dont les ventes ne sont pas lues.']
    ], ['24mm']) + `<p>Une vente lue après la clôture n'est pas perdue. Elle entre dans la caisse suivante, avec la mention « lue en retard ».</p>`, 'ecart'),
    section('L\'historique', '<p>Sous la caisse, les clôtures du mois.</p>', 'historique-caisse'),
    figure('caisse-historique', [
      'Les mois passés.',
      'Manques et surplus séparés : ils ne s\'effacent pas l\'un l\'autre.',
      'Tout le mois, sur papier ou en PDF.',
      'Une seule clôture, avec ses entrées et sorties.'
    ], { largeur: 150 }),
    section('Routeurs de la caisse', `<p>Au départ, tous sont cochés. Décochez un lieu qui garde son propre argent, sinon l'attendu sera trop élevé.</p>
      ${figure('caisse-routeurs', [], { forme: 'cote', largeur: 84 })}`, 'routeurs-caisse')
  ),

  // ---------------------------------------------------------------- 8. réseau
  page('reseau',
    tete('reseau', 'Laissez passer l\'imprimante sans ticket, bloquez un abus, donnez une adresse fixe à un appareil.'),
    section('Accès', '<p>Les appareils qui ne suivent pas la règle normale du ticket.</p>', 'acces'),
    figure('reseau-acces', [
      'Choisissez l\'appareil et son accès.',
      'Navigue sans ticket.',
      'Ne passe plus du tout.',
      'Suspend cet accès sans le supprimer. La corbeille le supprime.'
    ]),
    figure('reseau-ajout', [
      'Choisissez dans la liste des appareils vus par le routeur, ou tapez l\'adresse MAC.',
      'Sans ticket, ou bloqué.',
      'Lisez cette ligne avant de valider.',
      'Un nom clair : <b>Imprimante</b>, <b>PC accueil</b>.'
    ], { forme: 'cote', largeur: 104 })
  ),
  page('reseau',
    section('À savoir sur les accès', liste([
      '<b>Sans ticket</b> veut dire gratuit et sans fin. Réservez-le à votre matériel.',
      '<b>Bloqué</b> coupe l\'appareil tout de suite. Mais un téléphone peut changer d\'adresse MAC et revenir.',
      'Tapakila refuse de bloquer le PC sur lequel il tourne.'
    ])),
    section('Adresses', '<p>Les adresses IP distribuées par le routeur. Une adresse <b>Fixe</b> reste toujours au même appareil : utile pour une imprimante ou une caméra.</p>', 'adresses'),
    figure('reseau-adresses', [
      '<b>Fixe</b> ou <b>Automatique</b>.',
      'La punaise garde l\'adresse actuelle.',
      'La punaise barrée revient à une adresse automatique.'
    ], { largeur: 160 }),
    section('Cookies', '<p>Le routeur se souvient des appareils et les reconnecte sans redemander le code. Supprimez un cookie pour que l\'appareil retape son code la prochaine fois. Une connexion ouverte continue : pour la couper maintenant, utilisez <b>Déconnecter</b> dans Connectés.</p>', 'cookies')
  ),

  // ---------------------------------------------------------------- 9. pppoe
  page('pppoe',
    tete('pppoe', 'Pour vos clients au mois : un compte chacun, une date d\'échéance et l\'historique des paiements.'),
    section('Avant de commencer', '<p>Le serveur PPPoE et sa réserve d\'adresses (<b>pool</b>) se créent dans Winbox, une seule fois. S\'il manque un serveur actif, Tapakila l\'écrit en haut de la page.</p>'),
    section('Créer les profils', '<p>Dans l\'onglet <b>Profils</b>, créez une formule par débit vendu.</p>', 'profils-pppoe'),
    figure('pppoe-profils', [
      'Nom, débits, adresse du routeur, réserve d\'adresses des abonnés.',
      'Débit montant, puis descendant.'
    ]),
    section('Modifier un profil', '<p>Le changement vaut à la prochaine connexion de chaque abonné. Pour l\'appliquer tout de suite, déconnectez-le dans l\'onglet <b>Connexions</b> : il revient seul en quelques secondes.</p>')
  ),
  page('pppoe',
    section('Suivre vos abonnés', '<p>Les retards sont toujours en haut de la liste. Les échéances restent visibles même si le routeur est éteint.</p>', 'abonnes'),
    figure('pppoe-abonnes', [
      'Créez un compte.',
      'N\'affichez que les retards, par exemple.',
      'La situation de chacun.',
      'Encaissez un paiement.',
      'Paiements, suspendre ou réactiver, supprimer.'
    ]),
    tableau(['État', 'Signification'], [
      ['<b>Retard de 4 jours</b>', 'L\'échéance est passée. L\'abonné n\'est <b>pas</b> coupé : c\'est vous qui décidez.'],
      ['<b>Dans 2 jours</b>', 'L\'échéance arrive dans 3 jours ou moins.'],
      ['<b>À jour</b>', 'Rien à faire.'],
      ['<b>Suspendu</b>', 'Vous avez coupé son compte.'],
      ['<b>Sans suivi</b>', 'Compte créé dans Winbox. Ouvrez <b>Modifier</b> et activez <b>Suivre les paiements</b>.'],
      ['<b>Absent du routeur</b>', 'Le compte a été supprimé ailleurs que dans Tapakila.']
    ], ['46mm'])
  ),
  page('pppoe',
    section('Ajouter un abonné', '<p>Cliquez sur <b>Nouvel abonné</b>.</p>', 'nouvel-abonne'),
    figure('pppoe-nouveau', [
      'Il ne se change plus ensuite : il relie le compte à ses paiements.',
      'Un mot de passe sûr, sans caractère ambigu.',
      'La formule achetée.',
      'Coupez ce bouton pour un compte gratuit.',
      'Proposé à chaque encaissement.',
      'Un mois après aujourd\'hui, sauf si vous changez.'
    ], { forme: 'cote', largeur: 114 }),
    note('Le mot de passe est montré une seule fois', 'Notez-le quand la fenêtre s\'affiche : il se tape dans la box de l\'abonné. Tapakila ne le garde pas. S\'il est perdu, ouvrez <b>Modifier</b> et mettez-en un nouveau.'),
    section('Suspendre', '<p>L\'abonné est coupé et ne peut plus se reconnecter. <b>Réactiver</b> lui rend l\'accès. <b>Déconnecter</b>, lui, ne sert à rien contre un retard : sa box se reconnecte aussitôt.</p>', 'suspendre'),
    section('Modifier ou supprimer', `<p>Le crayon change la formule, l'adresse fixe, le téléphone, le montant et l'échéance. Laissez le mot de passe vide pour le garder.</p>
      <p>Supprimer retire le compte du routeur. Ses paiements restent enregistrés.</p>`)
  ),
  page('pppoe',
    section('Encaisser', '<p>Cliquez sur la main avec un billet, sur la ligne de l\'abonné. Cela marche aussi quand le routeur est hors ligne.</p>', 'encaisser'),
    figure('pppoe-encaisser', [
      'De 1 à 12 mois.',
      'Calculé pour vous, modifiable en cas de remise.',
      'La date après ce paiement. Vérifiez-la.',
      'L\'argent entre dans la caisse ouverte, sous le nom « Abonnement ».'
    ], { forme: 'cote', largeur: 104 }),
    section('Comment la date est calculée', liste([
      'Abonné actif : on ajoute un mois à l\'ancienne échéance, même en retard.',
      'Abonné suspendu et en retard : le mois part d\'aujourd\'hui, puisqu\'il n\'avait plus Internet.',
      'Échéance le 31 : dernier jour des mois plus courts, puis de nouveau le&nbsp;31.'
    ])),
    section('Annuler un paiement', '<p>Dans <b>Paiements</b>, seul le dernier s\'annule, avec un motif. L\'échéance revient en arrière et l\'entrée est retirée de la caisse, si elle est encore ouverte. Sinon, notez une <b>Sortie</b> quand vous rendez l\'argent.</p>', 'annuler-paiement'),
    figure('pppoe-paiements', ['La caisse où l\'argent est entré.', 'Annule le dernier paiement.'], { largeur: 140 })
  ),

  // ---------------------------------------------------------------- 10. réglages
  page('reglages',
    tete('reglages', 'Gardez Tapakila à jour et vos données à l\'abri.'),
    figure('reglages', [
      `Nom, logo et devise, ${ref('commerce')}.`,
      'Ajouter, modifier, supprimer.',
      'Ce qui est écrit sur les tickets.',
      'Thème clair ou sombre.',
      'Changer votre mot de passe.',
      `Exporter, importer ou tout effacer, ${ref('donnees')}.`,
      'Version installée et mises à jour.'
    ], { largeur: 150 }),
    section('Mettre à jour', etapes([
      'Avec Internet, Tapakila cherche une nouvelle version 30 secondes après son ouverture, puis toutes les 6 heures. Il la télécharge seul.',
      'Une fenêtre s\'ouvre quand elle est prête, avec ses nouveautés.',
      'Cliquez sur <b>Installer et redémarrer</b>, ou sur <b>Plus tard</b> : <b>Réglages</b> garde le bouton.',
      'Tapakila se ferme, se met à jour et se rouvre. Vos données ne bougent pas.'
    ]) + '<p>N\'éteignez pas le PC pendant l\'installation. Sans Internet, ouvrez le nouvel installateur depuis une clé USB, par-dessus l\'ancienne version.</p>', 'mises-a-jour')
  ),
  page('reglages',
    section('Changer l\'apparence', `<p>Clair, sombre, ou comme Windows. L'effet Mica laisse passer la couleur du bureau : coupez-le si le PC est lent.</p>`, 'apparence'),
    figure('sombre', [], { largeur: 82 }),
    section('Vos données', `<p>Tout est sur ce PC. <b>Réglages › Données</b> les emporte dans un seul fichier, à garder sur une clé USB.</p>${figure('donnees', ['Tout votre commerce, dans un fichier.', 'Reprend un fichier exporté, à la place des données de ce PC.', `Revient au premier lancement, ${ref('reinitialiser')}.`], { largeur: 120 })}
      <p>Pour voir les dossiers, tapez <code>%APPDATA%\\Tapakila</code> dans la barre d'adresse de l'Explorateur de fichiers.</p>
      ${tableau(['Dossier', 'Contenu'], [
        ['<code>data</code>', 'La base : ventes, caisses, lots, abonnés, réglages.'],
        ['<code>backups</code>', 'Une copie de la base par jour d\'utilisation. Les 7 dernières sont gardées.'],
        ['<code>logs</code>', 'Le journal technique, utile en cas de panne.']
      ], ['28mm'])}`, 'donnees'),
    note('Exportez vos données sur une clé USB, chaque semaine', 'Les sauvegardes de Tapakila sont sur le même disque : une panne du disque emporterait tout. Rangez la clé en lieu sûr, car elle contient les codes de vos tickets.')
  ),
  page('reglages',
    section('Restaurer une sauvegarde', `<p>À faire seulement si la base est abîmée. La copie du jour est prise à la première ouverture de Tapakila : les caisses, les paiements et les lots faits après elle seront perdus. Les ventes, elles, sont relues sur les routeurs.</p>
      ${etapes([
        'Fermez Tapakila.',
        'Dans le dossier <code>data</code>, renommez <code>tapakila.db</code> en <code>tapakila-ancien.db</code>.',
        'Supprimez <code>tapakila.db-wal</code> et <code>tapakila.db-shm</code>, s\'ils existent.',
        'Copiez dans <code>data</code> la sauvegarde choisie, par exemple <code>tapakila-2026-12-23.db</code>.',
        'Renommez cette copie en <code>tapakila.db</code>, puis ouvrez Tapakila.'
      ])}`, 'restaurer'),
    section('Changer de PC', `${etapes([
        'Sur l\'ancien PC : <b>Réglages › Données › Exporter</b>. Enregistrez le fichier sur une clé USB.',
        'Installez Tapakila sur le nouveau PC et ouvrez-le.',
        'Sur le premier écran, cliquez sur <b>Importer mes données d\'un autre PC</b> et choisissez le fichier.',
        'Tapakila se rouvre. Connectez-vous avec le mot de passe de l\'ancien PC : vos routeurs se reconnectent seuls.'
      ])}
      <p>N'utilisez plus Tapakila sur les deux PC à la fois : chacun tiendrait sa propre caisse.</p>`, 'changer-pc'),
    section('Changer votre mot de passe', '<p><b>Réglages › Compte</b>. L\'ancien mot de passe est demandé.</p>'),
    section('Tout effacer et recommencer', '<p><b>Réglages › Données › Réinitialiser</b> efface toutes les données de ce PC, sauvegardes comprises, et revient au premier lancement. Vos tickets restent sur les routeurs. Votre mot de passe est demandé ; exportez d\'abord vos données sur une clé USB.</p>', 'reinitialiser'),
    section('Désinstaller', '<p>Depuis les Paramètres de Windows. Vos données restent dans leur dossier et reviennent si vous réinstallez Tapakila.</p>')
  ),

  // ---------------------------------------------------------------- 11. dépannage
  page('depannage',
    tete('depannage', 'Cherchez le message affiché, puis suivez la colonne de droite.'),
    section('Le routeur ne répond pas', tableau(['Message', 'Que faire'], [
      ['<b>Routeur injoignable</b>', 'Vérifiez le courant, le câble et l\'adresse IP. Le service <b>api</b> doit être activé dans Winbox, <b>IP › Services</b>, et autoriser l\'adresse de ce PC.'],
      ['<b>Le routeur ne répond pas</b>', 'Il est peut-être surchargé. Attendez une minute, puis cliquez sur <b>Reconnecter</b>.'],
      ['<b>Utilisateur ou mot de passe du routeur refusé</b>', 'Retapez-les dans <b>Réglages › Routeurs › Modifier</b>. C\'est normal après un changement de PC.'],
      ['<b>L\'utilisateur RouterOS n\'a pas les droits nécessaires</b>', `Le groupe <b>tapakila</b> n'a pas été créé comme prévu : ${ref('preparer')}.`],
      ['<b>Ce routeur bloque le hotspot</b>', `Routeur neuf sous RouterOS 7, à débloquer une fois : ${ref('debloquer')}.`],
      ['<b>Connexion SSL impossible</b>', `Le routeur n'a pas de certificat pour <b>api-ssl</b>. Décochez la connexion chiffrée, ou créez le certificat : ${ref('ssl')}.`]
    ], ['44mm'])),
    section('Les tickets', tableau(['Message', 'Que faire'], [
      ['<b>Ce profil n\'a pas de prix</b>', 'Ouvrez-le dans <b>Profils</b> et enregistrez son prix. Un prix de 0 est accepté.'],
      ['<b>L\'expiration de ce profil est inactive</b>', 'Ouvrez le profil et cliquez sur <b>Enregistrer</b>.'],
      ['<b>Aucun ticket à imprimer dans ce lot</b>', 'Ils sont utilisés, annulés, ou l\'envoi n\'est pas fini.'],
      ['<b>À remplir dans Réglages › Tickets imprimés</b>', `Complétez l'information demandée : ${ref('infos-tickets')}.`],
      ['<b>L\'impression a échoué</b>', 'Vérifiez l\'imprimante dans Windows, ou enregistrez en PDF et imprimez le fichier.']
    ], ['44mm']))
  ),
  page('depannage',
    section('Un client a un problème', tableau(['Il vous dit', 'Que faire'], [
      ['<b>« Mon code ne marche pas »</b>', 'Cherchez-le dans <b>Connectés</b>. Déjà en ligne : il sert sur un autre appareil. Dans <b>Désactivés</b> : réactivez-le. Introuvable : le ticket est fini, ou le code est mal recopié.'],
      ['<b>« J\'ai changé de téléphone »</b>', 'Cliquez sur <b>Déconnecter</b>, puis laissez-le retaper son code. Si le tarif est réservé au premier appareil, son code ne marchera plus ailleurs : remplacez le ticket.'],
      ['<b>« La page du code ne s\'ouvre pas »</b>', 'Il doit être relié au bon Wi-Fi et couper ses données mobiles. Faites-lui taper l\'adresse écrite sur le ticket.'],
      ['<b>« C\'est lent »</b>', 'Regardez le processeur dans le <b>Tableau de bord</b> et la ligne Internet dans <b>Trafic</b>.']
    ], ['44mm'])),
    section('Les ventes et la caisse', tableau(['Situation', 'Que faire'], [
      ['<b>Il manque des ventes</b>', 'Le routeur est-il en ligne ? Le tarif enregistre-t-il les ventes ? Le client a-t-il déjà tapé son code ?'],
      ['<b>Le montant attendu vient de changer</b>', 'Une vente est arrivée pendant votre saisie. Relisez l\'écart, puis clôturez.'],
      ['<b>La devise ne change pas</b>', 'La caisse est ouverte : clôturez-la d\'abord.'],
      ['<b>Une vente compte double</b>', `Ticket réinitialisé, le plus souvent. Annulez l'une des deux : ${ref('annuler-vente')}.`],
      ['<b>Un abonnement n\'est pas dans la caisse</b>', 'La caisse était fermée, ou ce routeur n\'en fait pas partie. Ouvrez-la et notez une <b>Entrée</b>.']
    ], ['44mm'])),
    section('Tapakila lui-même', tableau(['Situation', 'Que faire'], [
      ['<b>Trop d\'essais</b>', 'Attendez 60 secondes, puis retapez le mot de passe.'],
      ['<b>La recherche de mise à jour n\'aboutit pas</b>', 'Vérifiez Internet. Tapakila continue de fonctionner normalement.'],
      ['<b>Erreur interne</b>', 'Fermez et rouvrez Tapakila. Si elle revient, gardez le fichier <code>logs\\tapakila.log</code> pour le dépannage.']
    ], ['44mm']))
  ),

  // ---------------------------------------------------------------- 12. annexes
  page('annexes',
    tete('annexes', 'Les essais avant la vente, les raccourcis, le lexique et une fiche à remplir.'),
    section('Essais avant la vente', `<p>Tapakila a été essayé avec un routeur simulé. Ces essais confirment que tout marche avec le vôtre. À faire une fois par routeur, avec un téléphone.</p>
      ${etapes([
        '<b>Le ticket.</b> Créez un profil <b>Essai</b> : validité 5 minutes, prix 0. Générez un ticket, imprimez-le et connectez le téléphone avec son code.',
        '<b>La vente.</b> En une minute environ, elle apparaît dans <b>Ventes</b>.',
        '<b>La fin.</b> Cinq minutes après la connexion, plus deux au maximum, le téléphone est coupé et le code ne marche plus.',
        '<b>Le blocage.</b> Dans <b>Réseau › Accès</b>, bloquez le téléphone : il perd Internet tout de suite. Supprimez ensuite l\'accès : la page du code revient.',
        '<b>L\'adresse fixe.</b> Dans <b>Réseau › Adresses</b>, gardez son adresse, puis coupez et rallumez son Wi-Fi : elle n\'a pas changé.',
        '<b>L\'abonné</b>, si vous vendez du PPPoE. Créez un compte d\'essai, connectez-le, puis suspendez-le : il est coupé et ne revient pas.',
        '<b>La caisse.</b> Ouvrez, notez une entrée, clôturez avec un écart volontaire, imprimez la clôture.'
      ])}`, 'essais'),
    note('Un essai échoue ?', 'Ne vendez pas encore avec ce routeur : gardez votre méthode actuelle. Notez le message affiché et regardez <b>Log</b> dans Winbox. Si la création d\'un abonné est refusée par manque de droits, il faudra peut-être ajouter le droit <b>sensitive</b> au groupe <b>tapakila</b>.')
  ),
  page('annexes',
    section('Raccourcis clavier', tableau(['Touches', 'Action'], [
      ['<b>Ctrl+G</b>', 'Générer des tickets'],
      ['<b>Ctrl+P</b>', 'Imprimer le lot le plus récent'],
      ['<b>Ctrl+L</b>', 'Verrouiller'],
      ['<b>Ctrl+B</b>', 'Replier ou déplier le menu'],
      ['<b>Ctrl+,</b>', 'Ouvrir les réglages'],
      ['<b>F5</b>', 'Actualiser Profils, Connectés, Réseau ou PPPoE']
    ], ['34mm']), 'raccourcis'),
    section('Lexique', tableau(['Mot', 'Sens'], [
      ['<b>Adresse IP</b>', 'Le numéro d\'un appareil sur le réseau, comme 192.168.88.1.'],
      ['<b>Adresse MAC</b>', 'L\'identité d\'une carte réseau, comme A4:5E:60:0C:1B:00. Certains téléphones en changent.'],
      ['<b>Cookie</b>', 'Ce qui permet au routeur de reconnaître un appareil sans redemander le code.'],
      ['<b>Fond de caisse</b>', 'L\'argent déjà dans le tiroir à l\'ouverture.'],
      ['<b>Hotspot</b>', 'Le service du routeur qui demande un code avant de donner Internet.'],
      ['<b>Lot</b>', 'Des tickets générés ensemble, au même tarif.'],
      ['<b>PPPoE</b>', 'Une connexion par nom et mot de passe, utilisée pour les abonnés au mois.'],
      ['<b>Profil</b>', 'Un tarif : durée, débit, prix.'],
      ['<b>RouterOS</b>', 'Le système des routeurs MikroTik. Winbox est le logiciel qui le règle.'],
      ['<b>Validité</b>', 'La durée d\'un ticket, comptée depuis sa première connexion.']
    ], ['34mm']), 'lexique')
  ),
  page('annexes',
    section('Votre installation', `<p>À remplir à la main et à garder avec ce guide. N'écrivez pas les mots de passe ici.</p>
      <table class="remplir"><thead><tr><th style="width:44mm">Information</th><th>La vôtre</th></tr></thead><tbody>
        ${['Routeur 1, lieu et adresse', 'Routeur 2, lieu et adresse', 'Nom du Wi-Fi', 'Adresse de connexion', 'Clé USB des sauvegardes', 'Personne à appeler'].map((l) => `<tr><td>${l}</td><td></td></tr>`).join('')}
      </tbody></table>`, 'installation'),
    section('Notes', ''),
    '<div class="lignes"></div>'
  )
]
