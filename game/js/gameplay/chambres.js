// chambres.js — Les chambres du complexe, déclarées une seule fois.
//
// Ce fichier est lu par DEUX programmes qui n'ont rien à voir l'un avec l'autre :
//
//     batisseur.js      → construit la pièce en 3D
//     resolubilite.js   → prouve qu'elle est franchissable
//
// C'est délibéré et c'est le cœur de T-022. Ailleurs, un niveau vit dans un
// fichier et sa validation dans un autre ; on déplace un objet dans l'un, on
// oublie l'autre, et la salle validée n'est plus celle qu'on joue. Ici il n'y a
// rien à synchroniser, donc rien à oublier.
//
// ─── Format ──────────────────────────────────────────────────────────────────
//   id           identifiant court, apparaît dans les messages d'échec
//   titre        nom affiché au joueur
//   etat         'soigne' | 'envahi' — décide des matières et de l'ambiance
//   taille       { largeur, profondeur } en modules de 1,2 m
//   objets       objets PRÉSENTS dans la pièce, noms de la base curatée
//   poses        objet → { x, z } en modules — où il repose au départ
//   receptacles  instance → { type, x, z } — maintenu par une PRÉSENCE
//   terminaux    instance → { type, x, z } — déclenché par une ACTION, reste acquis
//   passerelles  [{ id, x, z, largeur, longueur, condition }] — franchissables une fois sorties
//   elevateurs   [{ id, x, z, largeur, longueur, bas, haut, vitesse, condition }]
//                une passerelle qui voyage VERTICALEMENT ; même fait, même
//                grammaire, mais elle PORTE ce qui est posé dessus
//   mezzanines   [{ x, z, largeur, profondeur, hauteur, ouvertureX }] — planchers perchés
//   gouffre      { xMin, xMax, zMin, zMax } en modules — le sol y est absent
//   zones        zone → condition d'accès ; « depart » est toujours atteignable
//   dans         objet | mécanisme → zone où il se trouve (défaut : « depart »)
//   sortie       condition sur les instances (grammaire de utils/conditions)
//   (plus d'`epreuves` : voir la note de la salle de réveil — elles n'étaient
//    lues que par le vérificateur et n'existaient nulle part dans le jeu)
//   porte        { mur, ouverture }
//   verriere     mur remplacé par une verrière en arc ('nord'|'est'|'sud'|'ouest')
//   decor        éléments non bloquants : jardinières, lierre
//
// ─── Règle absolue ───────────────────────────────────────────────────────────
// `objets` liste ce que LA CHAMBRE contient. Ce que le joueur montre à la caméra
// n'y figure jamais : une chambre doit être franchissable sans caméra, sinon un
// joueur sans rien sous la main reste bloqué. La caméra ajoute des solutions,
// elle n'en remplace aucune.

/** Chambre 1 — le réveil. Tutoriel du portage et de la plaque de pression. */
const REVEIL = {
  id: 'c01_reveil',
  titre: 'Salle de réveil',
  etat: 'soigne',
  taille: { largeur: 8, profondeur: 8 },
  // Le côté vitré : une verrière en arc ouvrant sur le désert. C'est par là que
  // le joueur comprend où il est avant qu'aucun texte ne le lui dise.
  verriere: 'est',
  // Deux objets lourds pour une seule plaque : la chambre reste franchissable
  // même si le joueur en perd un, et il découvre que plusieurs choses marchent.
  objets: ['brique', 'caillou', 'couteau', 'éponge'],
  poses: {
    brique: { x: -1.8, z: 1.2 },
    caillou: { x: 1.9, z: 0.4 },
    couteau: { x: 0.6, z: 2.4 },
    'éponge': { x: -2.4, z: 2.6 },
  },
  receptacles: {
    plaque: { type: 'plaque_pression', x: 0, z: -1.5 },
  },
  // ─── La consigne, et pourquoi elle est aussi peu subtile ──────────────────
  //
  // NOVA-7 demande au joueur quelque chose qu'aucun jeu ne lui a jamais
  // demandé : montrer un objet RÉEL à sa webcam. Aucune convention ne l'y
  // prépare, aucune icône ne le suggère. On l'écrit donc en toutes lettres, dès
  // la première salle, sur un panneau qui reste accroché au mur — un message
  // qui s'efface ne sert qu'à ceux qui l'ont lu au bon moment.
  //
  // Le ton reste celui du lieu : une consigne de sécurité affichée par
  // l'administration du complexe, pas une bulle d'aide. Elle explique la RÈGLE,
  // jamais la solution — « un objet lourd », et le joueur cherche lequel.
  consigne: {
    titre: 'Sas de réveil — procédure',
    corps: 'Posez un objet LOURD sur la plaque au sol. '
      + 'La porte reste ouverte tant que la plaque est enfoncée.',
    rappel: 'C : montrez un objet à votre caméra pour l\'ajouter à la sacoche. '
      + 'E : prendre ou poser.',
  },
  // Le réveil. La seule cinématique que TOUT joueur verra, y compris à sa
  // cinquième partie : elle dure huit secondes et quatre dixièmes, et pas une de
  // plus.
  cinematique: 'reveil',
  // ─── L'ouverture du Sujet 23, et pourquoi elle est ICI ────────────────────
  //
  // Le joueur se réveille les poignets liés. Tant qu'ils tiennent, il ne ramasse
  // rien — et c'est la première chose que le jeu lui apprend : il y a des
  // problèmes que les mains ne résolvent pas.
  //
  // Deux issues, et c'est tout le propos du projet :
  //
  //   MONTRER à la caméra un objet qui coupe — ciseaux, couteau, clé, carte
  //   rigide. Le lien tombe en une seconde. C'est la voie normale, et c'est la
  //   première fois que le mécanisme central du jeu SERT à quelque chose.
  //
  //   FROTTER contre l'arête de tôle au coin de la couchette. Sept secondes et
  //   demie, pénible, et il faut tenir la touche. Personne n'est bloqué, mais
  //   personne n'a envie de recommencer.
  //
  // Les deux marchent. L'une est sept fois meilleure. C'est la règle du plan B
  // dégradé, et elle est posée dès la première minute pour que tout le reste du
  // jeu se lise à travers elle.
  epreuves: [{
    id: 'liens',
    affordance: 'couper',
    libelle: 'Liens plastiques',
    blocage: 'mains',
    type: 'arete',
    recours: 'frotter les liens sur l\'arête',
    mur: 'sud', long: -2.4,
  }],
  // La sortie exige d'avoir les mains libres AVANT la plaque : sans les liens,
  // l'ordre serait facultatif et la leçon se perdrait.
  sortie: { toutes: ['liens', 'plaque'] },
  // ─── Plus d'épreuves fantômes ─────────────────────────────────────────────
  //
  // Cette salle déclarait `epreuves: [{ id: 'liens', affordance: 'couper' }]`,
  // et deux autres faisaient de même. Le vérificateur de résolubilité était le
  // SEUL programme à les lire : rien ne les bâtissait, rien ne les affichait,
  // rien n'obligeait jamais le joueur à couper quoi que ce soit. Il fallait
  // donc qu'un objet tranchant traîne dans la salle pour une épreuve qui
  // n'existait pas — le couteau de la salle de réveil n'a jamais eu d'autre
  // raison d'être.
  //
  // C'est le pire genre de déclaration : elle contraint la conception sans rien
  // produire, et elle ment sur ce que la salle demande. Ou bien on bâtit ces
  // obstacles pour de vrai — des sangles à trancher, une trappe à forcer — ou
  // bien on les retire. Les écrire sans les bâtir était le seul choix à exclure.

  // Salle d'observation : deux paillasses d'examen et un fût. On ne meuble pas
  // davantage — c'est la première salle, le joueur apprend à regarder, et tout
  // ce qu'on ajoute ici est un endroit de plus où chercher pour rien.
  ilots: [
    { piece: 'paillasse', x: -2.2, z: -1.3, rotation: 0, hauteur: 0.95, taille: [1.9, 0.72] },
    { piece: 'fut', x: -3.0, z: 0.6, hauteur: 1.0, taille: [0.7, 0.7] },
  ],
  porte: { mur: 'nord', ouverture: 2 },
  // Plus de jardinière : ce bac procédural était le dernier reste de l'époque
  // où le décor était fabriqué par formule, et il jurait franchement à côté du
  // mobilier et de la végétation modelés. Le meublage automatique et le semis
  // par les joints remplissent désormais ce rôle, et le racontent mieux.
  decor: [],
};

/** Chambre 2 — la serre abandonnée. Deux mécanismes simultanés. */
const SERRE = {
  id: 'c02_serre',
  titre: 'Serre abandonnée',
  etat: 'envahi',
  taille: { largeur: 10, profondeur: 8 },
  verriere: 'ouest',
  // Deux plaques à maintenir en même temps : il faut donc deux objets lourds
  // DISTINCTS. C'est précisément le cas que le vérificateur de résolubilité sait
  // détecter, et la raison pour laquelle il ne se contente pas d'une suite de
  // vérifications indépendantes.
  // Une MASSE, quelque chose de LÉGER, et de quoi ponter. Les deux plaques du
  // fond ne demandent plus la même chose : c'est là qu'on apprend que le poids
  // a deux sens, et que « le plus lourd qu'on trouve » cesse d'être une
  // stratégie. L'arrosoir et le pot restent comme fausses pistes lourdes.
  objets: ['brique', 'pot de fleurs', 'éponge', 'tournevis', 'arrosoir'],
  // `tournevis` est conducteur et allongé : il ponte le boîtier. Aucun objet de
  // la salle n'est programmable — la console est donc la voie de qui montre un
  // téléphone à la caméra, le boîtier celle de qui n'en a pas.
  // Tous du côté du départ, et à l'écart des terminaux : un objet posé au pied
  // d'une console se ramasse par accident quand on veut l'activer.
  poses: {
    brique: { x: -1.4, z: 2.6 },
    'pot de fleurs': { x: 1.6, z: 2.8 },
    'éponge': { x: -3.2, z: 3.2 },
    tournevis: { x: 0.2, z: 1.6 },
    arrosoir: { x: 4.2, z: 3.0 },
  },
  // ─── Géométrie de la salle, et la faute qu'elle a portée longtemps ────────
  //
  // Coordonnées en MODULES ; la salle va de -4 à +4 en profondeur.
  //
  //     z = -4,0 … -1,6   plate-forme du fond : les plaques, puis la porte
  //     z = -1,6 …  0,4   LE GOUFFRE, deux modules, franchi par le seul pont
  //     z =  0,4 …  4,0   départ : les objets, les deux terminaux
  //
  // L'intention était écrite dans ces commentaires depuis le début ; la salle,
  // elle, était bâtie autrement. Les plaques étaient déclarées « dans la
  // plate-forme » — donc exigeant le pont — et posées à z = -0,8, en deçà du
  // gouffre : on y marchait droit. Les DEUX terminaux, eux, étaient à z = -2,6,
  // c'est-à-dire au-dessus du vide, donc suspendus dans le trou.
  //
  // Le vérificateur de résolubilité ne pouvait rien voir : il raisonne sur les
  // zones DÉCLARÉES et jamais sur les coordonnées. La salle était prouvée juste
  // et bâtie fausse. C'est mot pour mot le défaut supprimé pour la végétation le
  // jour du « herbe dans le vide », et que personne n'avait appliqué aux
  // mécanismes. Deux invariants le rendent maintenant impossible.
  //
  // La plate-forme du fond faisait par ailleurs 48 cm de profondeur, pour un
  // joueur de 35 cm de rayon. Elle en fait 2,88 m.
  gouffre: { xMin: -5, xMax: 5, zMin: -1.6, zMax: 0.4 },
  zones: {
    plateforme: 'pont',
  },
  dans: {
    plaque_charge: 'plateforme',
    capteur: 'plateforme',
  },
  // Au-delà du gouffre : c'est ce qui rend le pont indispensable, et non
  // seulement utile pour atteindre la porte.
  // ─── Le poids a DEUX sens, et c'est ce que cette salle enseigne ───────────
  //
  // Deux plaques à tenir en même temps, mais qui ne demandent PAS la même
  // chose : l'une une masse, l'autre quelque chose de léger qu'une masse
  // bloquerait. Après une salle entière passée à chercher le plus lourd, le
  // capteur punit exactement l'habitude qu'on vient de prendre — et c'est une
  // meilleure leçon qu'une difficulté supplémentaire.
  //
  // Elles se distinguent avant d'être essayées : la charge est épaisse et
  // cerclée d'ambre, le capteur mince, vitré et cerclé de bleu.
  receptacles: {
    plaque_charge: { type: 'plaque_pression', x: -3, z: -2.7 },
    capteur: { type: 'capteur_fragile', x: 3, z: -2.7 },
  },
  terminaux: {
    // DEUX voies pour la même passerelle : la console demande de l'informatique,
    // le boîtier seulement de quoi ponter deux contacts. Un joueur sans appareil
    // programmable n'est donc jamais bloqué — c'est la règle des solutions
    // multiples appliquée au piratage.
    //
    // Du côté du DÉPART, obligatoirement : ce sont eux qui sortent le pont. Les
    // placer au-delà exigerait d'avoir déjà traversé pour pouvoir traverser.
    console: { type: 'console_reseau', x: -3.4, z: 1.4 },
    boitier: { type: 'boitier_commande', x: 3.4, z: 1.4 },
  },
  passerelles: [
    {
      id: 'pont',
      // Centré sur le gouffre, et de sa longueur exacte : un pont plus court
      // laisse une marche dans le vide, un pont plus long empiète sur les dalles
      // et se met à scintiller contre elles.
      x: 0, z: -0.6, largeur: 2, longueur: 2,
      condition: { auMoins: ['console', 'boitier'] },
    },
  ],
  // Deuxième salle, donc deuxième consigne — et c'est la dernière explicite.
  // Elle enseigne la seule règle vraiment nouvelle ici : DEUX plaques en même
  // temps, donc deux objets, donc on ne peut pas se contenter d'en porter un.
  // Elle ne dit pas comment sortir le pont : les notes de service s'en chargent,
  // et c'est là que le jeu commence à faire confiance au joueur.
  consigne: {
    titre: 'Serre — consignes de sécurité',
    corps: 'Les DEUX plaques ensemble. Plaque de CHARGE (ambre) : une masse. '
      + 'Capteur FRAGILE (bleu) : charge légère uniquement, une masse le bloque.',
    rappel: 'Pontage du boîtier : une pièce métallique et allongée suffit.',
  },
  // Notes de service : la voie diégétique, qui prend le relais des consignes.
  // Elles se lisent sur les terminaux, donc seulement si on les cherche — c'est
  // ce qui les distingue du panneau, qu'on ne peut pas manquer. Le tutoriel
  // enseigne, le journal récompense.
  notes: {
    console: 'JOURNAL — 12/09. Passerelle bloquée en position rentrée. '
      + 'Déverrouillage logiciel depuis n\'importe quel terminal du réseau : '
      + 'il faut un appareil programmable.',
    boitier: 'ÉTIQUETTE — Commande manuelle. Deux contacts nus : les RELIER '
      + 'avec une pièce métallique allongée (tige, tournevis, clé). '
      + 'Le courant doit passer de l\'un à l\'autre.',
  },
  // La sortie exige les deux plaques ET la passerelle : sans elle, les plaques
  // sont hors d'atteinte de l'autre côté du gouffre.
  // ─── Deuxième verbe : FAIRE LEVIER ────────────────────────────────────────
  //
  // Une barre de condamnation en travers de la porte. Les deux plaques
  // commandent le verrou, la barre tient encore — et il faut la forcer.
  //
  // Le choix du verbe n'est pas une question de goût, il se mesure. Dans cette
  // salle, le SEUL objet capable de faire levier est le tournevis, à qualité
  // 0,67, soit SEPT SECONDES. Montré à la caméra, un pied-de-biche ou une barre
  // plate descend à un peu plus d'une seconde. L'écart est de six fois, et c'est
  // lui le propos : la salle se finit sans webcam, mais on sent qu'on l'a
  // finie à la main.
  //
  // « Crocheter » aurait été un mauvais choix ici pour la raison inverse : le
  // tournevis y est parfait (qualité 1, une seconde), et la caméra n'aurait eu
  // strictement rien à apporter. Un obstacle que la salle résout déjà
  // idéalement n'est pas une épreuve, c'est une formalité.
  epreuves: [{
    id: 'barre',
    affordance: 'faire_levier',
    libelle: 'Barre de condamnation',
    mur: 'nord', long: 2.6,
    largeur: 1.1, hauteur: 1.3,
  }],
  sortie: { toutes: ['plaque_charge', 'capteur', 'pont', 'barre'] },

  // Serre : deux tables de culture au centre, alignées sur la trame, et un
  // bac. L'alignement compte autant que la présence — une serre est un lieu
  // RANGÉ par métier, et c'est ce qui rend la végétation qui la déborde
  // lisible comme un abandon plutôt que comme du désordre.
  ilots: [
    // ─── Une seule pièce, et c'est la salle qui l'impose ────────────────────
    //
    // J'avais prévu deux tables de culture au centre. Le balayage des
    // emplacements libres a répondu ZÉRO : entre le gouffre qui traverse la
    // serre de part en part, la passerelle, les deux plaques et le capteur, il
    // ne reste pas un mètre carré libre assez grand. Une salle déjà pleine de
    // jeu n'a pas besoin qu'on la meuble, et insister aurait voulu dire
    // déplacer une énigme pour faire tenir un décor.
    { piece: 'caisse_1', x: 3.1, z: 2.9, taille: [0.8, 0.8], hauteur: 0.7 },

  ],
  porte: { mur: 'nord', ouverture: 2 },
  // Plus de lierre procédural : ses tiges filiformes juraient à côté des vrais
  // modèles, et l'une d'elles se retrouvait derrière la verrière en arc. La
  // colonisation par les bords fait ce travail avec de la vraie végétation.
  decor: [],
};

/**
 * Chambre 3 — la halle de maintenance. Première salle de l'acte I.
 *
 * ─── Ce qu'elle enseigne, et pourquoi c'est la bonne suite ──────────────────
 *
 * Les deux salles du tutoriel ont appris deux verbes : LESTER une plaque,
 * PIRATER un terminal. Celle-ci ne les répète pas et n'en ajoute pas un
 * troisième — elle les COMBINE, et la combinaison produit une idée qu'aucun des
 * deux ne contenait :
 *
 *     une machine qu'on a lancée continue sans nous.
 *
 * D'où la boucle. La passerelle est garée en HAUT, à fleur de mezzanine, donc
 * la sortie est visible et inaccessible dès la première seconde : la salle pose
 * sa question avant que le joueur ait fait un pas. Pirater la console la fait
 * descendre. Une fois en bas elle ne relie plus rien : il faut la renvoyer en
 * haut avec soi dessus, et c'est la plaque, lestée d'un objet, qui l'y renvoie.
 *
 * ─── La règle qui rend la salle sûre ────────────────────────────────────────
 *
 * Tout est RÉVERSIBLE. Reprendre l'objet fait redescendre la passerelle ; rater
 * l'embarquement ne coûte que de recommencer. Dans une salle verticale, un
 * blocage n'est pas une difficulté, c'est une partie perdue — et le joueur ne
 * sait jamais si c'est lui ou le jeu qui a échoué.
 *
 * ─── Le piège que le vérificateur a été écrit pour attraper ─────────────────
 *
 * L'outil qui sort la passerelle placé de l'autre côté de la passerelle. La
 * console et la plaque sont donc AU SOL, toutes les deux, et un test l'exige.
 */
/** Les deux voies du déverrouillage, nommées une fois pour ne pas diverger. */
const DEVERROUILLAGE_LEVAGE = Object.freeze({
  auMoins: ['console_levage', 'boitier_levage'],
});

const HALLE = {
  id: 'c03_halle',
  titre: 'Halle de maintenance',
  // Une cinématique d'entrée. C'est la seule du jeu pour l'instant, et elle
  // porte deux informations que rien d'autre ne transmet : la salle a un
  // ÉTAGE, et la sacoche vient d'être purgée. La purge y est montrée plutôt
  // qu'annoncée — sans quoi elle se lit comme une perte de progression.
  cinematique: 'entree_halle',
  etat: 'envahi',
  // Deux fois la surface des salles précédentes, et surtout six mètres sous
  // plafond au lieu de trois. La hauteur est le sujet : dans un plafond bas,
  // une mezzanine à 2,80 m ne se lit pas comme un étage mais comme une marche.
  taille: { largeur: 14, profondeur: 12 },
  hauteur: 5,
  verriere: 'ouest',

  // ─── AUCUNE masse au sol, et c'est tout le sujet de la salle ──────────────
  //
  // L'extincteur est la seule chose assez lourde pour la plaque de charge, et
  // il est ENFERMÉ. La salle ne se résout donc pas en ramassant : il faut
  // d'abord ouvrir le casier, et le casier ne s'ouvre qu'avec du léger. Une
  // chose en active une autre, littéralement.
  //
  // Laisser une seule masse traîner au sol court-circuiterait toute la chaîne,
  // et le joueur ne saurait même pas qu'il y en avait une.
  // La CHAÎNE est arrivée par nécessité, pas par décoration. Avec le capot de
  // secours, l'extincteur devait à la fois tenir la plaque de rappel EN BAS et
  // monter briser le capot EN HAUT — ce qu'un seul objet ne peut pas faire. Le
  // vérificateur l'a dit avant qu'un triangle ne soit dessiné.
  //
  // Et c'est une chaîne précisément parce qu'elle est INCAPABLE de briser quoi
  // que ce soit : une clé à molette aurait fait l'affaire comme masse, et aurait
  // du même coup ramené le capot à une seconde. L'écart de dix contre une, qui
  // est tout l'intérêt de cette salle, se serait évaporé par un ajout de confort.
  objets: ['tournevis', 'éponge', 'couteau', 'arrosoir', 'extincteur', 'chaîne'],
  // Tous du côté du départ, à l'écart de la plaque et de la console.
  poses: {
    tournevis: { x: -0.4, z: 2.4 },
    'éponge': { x: 1.2, z: 4.6 },
    couteau: { x: -2.6, z: 4.0 },
    arrosoir: { x: 4.6, z: 3.0 },
    // La chaîne, lovée près de la plaque de rappel : c'est elle qu'elle sert, et
    // un joueur qui la voit à côté comprend sans qu'on le lui dise.
    'chaîne': { x: 2.8, z: 1.6 },
    // DANS le casier, et pas « à peu près » : ces coordonnées SONT celles du
    // coffret. La salle 2 a déjà payé cette leçon — une déclaration `dans` que
    // la géométrie contredit donne une salle prouvée juste et bâtie fausse, et
    // le vérificateur ne peut rien y voir. Le casier est sur le mur sud, à
    // -4,8 modules, et son coffret dépasse de 42 cm dans la pièce.
    extincteur: { x: -4.8, z: 5.78 },
  },

  // La mezzanine occupe toute la largeur du fond et porte la sortie. Son
  // garde-corps est interrompu en face de l'élévateur : c'est la seule chose
  // qui dise, depuis le sol, par où l'on monte.
  mezzanines: [
    { x: 0, z: -4, largeur: 14, profondeur: 4, hauteur: 2.8, ouvertureX: [-1.4, 1.4] },
  ],

  elevateurs: [
    {
      id: 'monte_charge',
      x: 0, z: -1.4, largeur: 2, longueur: 2,
      bas: 0, haut: 2.8,
      // ─── TROIS états, pas deux ────────────────────────────────────────────
      //
      //   ni déverrouillé            → garée EN HAUT, hors d'atteinte
      //   déverrouillée, plaque vide → elle DESCEND : on peut monter dessus
      //   déverrouillée, plaque tenue → elle REMONTE, avec ce qui est dessus
      //
      // La première version n'avait qu'une condition, donc deux états, et la
      // consigne « faux → position basse » la faisait descendre d'elle-même dès
      // la première image : la salle s'ouvrait sans qu'on ait rien piraté.
      // C'est le genre de faute qu'un test de résolubilité ne voit pas — la
      // salle restait franchissable, elle l'était simplement pour rien.
      deverrouillage: DEVERROUILLAGE_LEVAGE,
      rappel: 'plaque_rappel',
      // 0,47 m/s : la course entière dure six secondes. Assez lent pour qu'on
      // ait le temps de traverser quatre mètres sans courir — il n'y a pas de
      // touche pour courir, et un puzzle qui en exigerait une exclurait le
      // joueur qui joue posément. Assez vif pour qu'on sente la machine.
      vitesse: 0.47,
      // ─── Deux secondes d'avertissement, et ce n'est pas du confort ────────
      //
      // La conception annonçait « course douce, aucun réflexe exigé ». Les
      // chiffres disaient autre chose : la plaque est à 3,94 m, le joueur
      // marche à 4,2 m/s, la passerelle monte à 0,47 m/s et un saut culmine à
      // 1,14 m. La fenêtre pour embarquer se refermait donc au bout de DEUX
      // secondes, avec une demi-seconde de marge. C'était un puzzle d'adresse
      // dans un jeu sans touche pour courir — exactement ce qu'on voulait
      // éviter, et je ne l'avais pas mesuré avant de l'écrire.
      //
      // Le délai double la fenêtre sans ralentir la salle d'une seconde. Et il
      // est plus juste : toute machine de levage réelle s'annonce avant de
      // partir. Le gyrophare n'illustre pas le délai, il EST l'information.
      delai: 2,
      // Déverrouillé par l'une OU l'autre des deux voies, ET rappelé par la
      // plaque. La grammaire des conditions est récursive, donc cela s'écrit en
      // une ligne — et le vérificateur explore les deux branches tout seul.
      // Le FAIT — « on peut atteindre la mezzanine » — exige les deux : sans
      // déverrouillage la passerelle ne bouge pas, sans plaque elle ne remonte
      // pas. C'est ce que lit le vérificateur, et il a raison de ne connaître
      // que cela : le reste est de la mise en scène.
      condition: { toutes: [DEVERROUILLAGE_LEVAGE, 'plaque_rappel'] },
    },
  ],

  // ─── La chaîne, en trois maillons ─────────────────────────────────────────
  //
  //   1. le boîtier      déverrouille le levage, la passerelle DESCEND
  //   2. le capteur      quelque chose de léger → le CASIER s'ouvre
  //   3. la masse dedans sur la plaque de charge → la passerelle REMONTE
  //
  // Chaque maillon a un effet qu'on VOIT : la passerelle bouge, le rideau du
  // casier remonte, la passerelle repart. C'est ce qui distingue une chaîne
  // d'une suite de cases à cocher — le joueur n'a jamais à déduire ce qu'il
  // vient de débloquer, il le regarde.
  receptacles: {
    // Le capteur est au DÉPART, accessible tout de suite : c'est le maillon
    // qu'on peut résoudre avant d'avoir rien compris d'autre, et sa récompense
    // explique la suite.
    capteur_casier: { type: 'capteur_fragile', x: -3.6, z: 3.0 },
    // La plaque de charge, à quatre mètres de l'élévateur. C'est la distance
    // qui fait la leçon : on pose, on marche, on embarque pendant que ça monte.
    plaque_rappel: { type: 'plaque_pression', x: -2.6, z: 0.6 },
  },

  // Le casier, et la masse qu'il enferme. C'est le seul objet assez lourd de
  // toute la salle : sans lui, la plaque de charge reste morte.
  casiers: [
    // AU SOL, et non accroché en hauteur : ce qu'il contient doit reposer sur
    // quelque chose, et la physique du jeu ne connaît que le plancher. Une
    // étagère perchée aurait demandé un collider par casier pour que son contenu
    // ne tombe pas — un mécanisme entier pour un détail de mise en scène.
    { id: 'casier', mur: 'sud', long: -4.8, hauteurPose: 0, hauteur: 1.5, condition: 'capteur_casier' },
  ],
  terminaux: {
    // Deux voies pour le même déverrouillage, comme toujours : la console
    // demande de l'informatique, le boîtier seulement de quoi ponter deux
    // contacts. Un joueur sans appareil programmable n'est jamais bloqué.
    //
    // La première version n'en déclarait qu'une, et la salle exigeait donc la
    // caméra — ce que la règle absolue du projet interdit. Le vérificateur l'a
    // refusée avant qu'un seul triangle soit dessiné : c'est exactement ce pour
    // quoi il existe, et c'est la deuxième fois qu'il rattrape ce commentaire
    // qui promettait deux voies là où le code n'en offrait qu'une.
    console_levage: { type: 'console_reseau', x: 4.4, z: 0.8 },
    boitier_levage: { type: 'boitier_commande', x: -5.2, z: 2.0 },
  },

  zones: { mezzanine: 'monte_charge', casier: 'capteur_casier' },
  dans: { extincteur: 'casier' },
  // ─── Troisième verbe : BRISER ─────────────────────────────────────────────
  //
  // Un capot de verre armé sur le déverrouillage de secours du sas, EN
  // MEZZANINE. Le monte-charge t'y amène ; le capot, lui, ne cède qu'à un coup.
  //
  // Mesuré, là encore. Le seul objet de cette salle capable de briser est
  // l'extincteur, à qualité 0,50 : près de DIX SECONDES de cognage. Une clé à
  // molette montrée à la caméra ramène ça à une seconde. C'est le plus grand
  // écart des trois salles, et il est à sa place ici : au bout du jeu, sur le
  // dernier obstacle, quand le joueur sait exactement ce que la caméra peut
  // pour lui.
  //
  // L'extincteur sort du casier, qui s'ouvre sur le capteur — donc avant le
  // monte-charge, et jamais après. Aucune boucle : on ne peut pas avoir besoin
  // de monter pour obtenir de quoi monter.
  epreuves: [{
    id: 'capot',
    affordance: 'briser',
    libelle: 'Capot de secours',
    mur: 'nord', long: 0,
    largeur: 1.2, hauteur: 1.1,
    // En étage. Sans cette hauteur, le capot se bâtissait au rez-de-chaussée et
    // l'on brisait depuis le sol ce qui barre la mezzanine.
    hauteurPose: 2.8,
  }],
  sortie: { toutes: ['monte_charge', 'capot'] },
  // La porte est SUR la mezzanine. `aFranchi` teste désormais la hauteur :
  // sans cela, passer dessous au rez-de-chaussée aurait terminé la salle.

  // Halle de maintenance : un poste de travail et son stock, groupés d'un même
  // côté pour laisser la course du monte-charge entièrement libre. Un îlot
  // sous une machine qui monte serait un piège invisible.
  ilots: [
    { piece: 'paillasse', x: -5.3, z: -2.4, rotation: 1.5708, hauteur: 0.95, taille: [1.9, 0.72] },
    { piece: 'caisse_1', x: -2.2, z: 2.4, rayon: 0.45, hauteur: 0.7 },
    { piece: 'fut', x: -3.2, z: 1.8, hauteur: 1.0, taille: [0.7, 0.7] },
    { piece: 'colonne_conduits', x: 5.7, z: -3.8, hauteur: 3.4, taille: [0.9, 0.9] },
  ],
  porte: { mur: 'nord', ouverture: 2, y: 2.8 },

  consigne: {
    titre: 'Halle — levage',
    corps: 'Sacoche purgée au sas. La passerelle ne descend que si le '
      + 'levage est déverrouillé, et ne remonte que si la plaque reste enfoncée.',
    rappel: 'Elle remonte SANS vous : lestez la plaque, puis montez dessus.',
  },
  notes: {
    console_levage: 'JOURNAL — 03/11. Levage condamné après l\'incident du quai. '
      + 'Déverrouillage logiciel toujours actif, rappel par plaque de charge.',
  },
  decor: [],
};

/** Chambres du jeu, dans l'ordre de progression. */
/**
 * ═══ ACTE II ═══════════════════════════════════════════════════════════════
 *
 * SALLE 4 — Bloc de confinement.
 *
 * ─── Ce qu'elle apprend, et pourquoi dans cet ordre ─────────────────────────
 *
 * Premier verbe de l'acte II : CROCHETER. Et surtout, première fois que la
 * salle enchaîne un verbe à un mécanisme — « une chose active une chose ».
 *
 *   le cadenas s'ouvre   →   la cage s'ouvre   →   la masse est dedans
 *                                               →   la plaque s'enfonce
 *                                               →   la porte cède
 *
 * Trois salles durant, le joueur a cherché quoi POSER. Ici il doit d'abord
 * obtenir de quoi poser, et c'est la chaîne entière qu'il faut voir avant de
 * faire le premier geste. C'est la seule difficulté neuve de la salle : le
 * crochetage lui-même reste simple, parce qu'on n'enseigne pas deux choses à
 * la fois.
 *
 * ─── Le choix des objets est la moitié du réglage ───────────────────────────
 *
 * Le trombone crochète à qualité 0,67 : SEPT SECONDES. Et il est seul à le
 * pouvoir, parce que tout ce qui crochète bien — couteau, tournevis, stylo,
 * fourchette — a été tenu HORS de cette salle délibérément. Montré à la
 * caméra, n'importe quel couteau descend à une seconde.
 *
 * L'écart ne vient donc pas du verbe mais de l'inventaire de la pièce, et
 * c'est là qu'il se règle : un verbe n'est ni facile ni difficile en soi, il
 * l'est par rapport à ce que la salle laisse traîner.
 */
const BLOC = {
  id: 'c04_bloc',
  titre: 'Bloc de confinement',
  etat: 'envahi',
  taille: { largeur: 10, profondeur: 8 },
  verriere: 'est',

  // Le trombone est posé bien en vue sur le socle, et pas jeté au sol : il fait
  // quatre centimètres. Un objet de cette taille perdu au milieu d'une salle de
  // dix mètres n'est pas une énigme, c'est une fouille — et une fouille ne se
  // résout pas, elle s'endure.
  objets: ['trombone', 'brique', 'éponge'],
  poses: {
    trombone: { x: -3.6, z: 2.2 },
    'éponge': { x: 2.4, z: 2.8 },
    // DANS la cage : ces coordonnées SONT celles du coffret, calculées comme
    // celles de la salle 3. Une déclaration `dans` que la géométrie contredit
    // donne une salle prouvée juste et bâtie fausse.
    // -3,65 module = -4,38 m : entre la façade du coffret (-4,77 m) et son fond
    // utile (-4,35 m). Posée à -4,58 module, elle était 73 cm DERRIÈRE la
    // cloison — invisible, invisable, et pourtant déclarée « dans la cage ».
    brique: { x: 3.6, z: -3.65 },
  },

  epreuves: [{
    id: 'cadenas',
    affordance: 'crocheter',
    libelle: 'Cadenas de la cage',
    mur: 'nord', long: 3.6,
    largeur: 0.9, hauteur: 1.1,
  }],

  // La cage s'ouvre sur le FAIT produit par l'épreuve. Rien de neuf dans le
  // moteur : un casier a toujours su s'ouvrir sur un fait, et une épreuve en
  // produit un comme n'importe quel terminal. C'est exactement ce qu'on gagne à
  // n'avoir qu'un seul vocabulaire pour tous les mécanismes.
  casiers: [
    { id: 'cage', mur: 'nord', long: 3.6, hauteurPose: 0, hauteur: 1.5, condition: 'cadenas' },
  ],
  zones: { cage: 'cadenas' },
  dans: { brique: 'cage' },

  receptacles: {
    plaque: { type: 'plaque_pression', x: -2.4, z: -2.4 },
  },

  sortie: { toutes: ['cadenas', 'plaque'] },

  // Bloc de confinement : une rangée de stockage, parallèle à la cage. Deux
  // lignes de mobilier qui se répondent donnent une circulation — un couloir
  // entre la cage et le stock — là où un semis de caisses donne un entrepôt.
  ilots: [
    { piece: 'caisse_1', x: -0.9, z: -2.2, rayon: 0.45, hauteur: 0.7 },
    { piece: 'caisse_2', x: 0.1, z: -2.2, rayon: 0.45, hauteur: 0.6 },
    { piece: 'fut', x: 1.1, z: -2.2, hauteur: 1.0, taille: [0.7, 0.7] },
    { piece: 'paillasse', x: 0, z: 1.2, rotation: 0, hauteur: 0.95, taille: [1.9, 0.72] },
  ],
  porte: { mur: 'ouest', ouverture: 2 },

  consigne: {
    titre: 'Bloc de confinement — procédure',
    corps: 'La cage de stockage est cadenassée. Rien dans ce bloc n\'est assez '
      + 'lourd pour la plaque, SAUF ce qu\'elle contient.',
    rappel: 'Un cadenas se crochète avec quelque chose de fin et d\'allongé. '
      + 'Maintenez E devant lui.',
  },
  notes: {},
};

/**
 * SALLE 5 — Réfectoire.
 *
 * ─── Le premier obstacle VIVANT ────────────────────────────────────────────
 *
 * Quatre salles durant, tout ce qui barrait la route était inerte : des liens,
 * une barre, un capot, un cadenas. Un feu n'attend pas qu'on le force, il
 * occupe. C'est la seule raison pour laquelle le jeu a eu besoin d'une
 * animation par image — et la différence se lit immédiatement, avant même de
 * savoir quoi faire.
 *
 * ─── Le leurre, qui est le vrai sujet de la salle ───────────────────────────
 *
 * Il y a un bidon d'huile sur une desserte. Il contient un liquide, il a l'air
 * d'une solution, et il est INFLAMMABLE. Le catalogue des affordances exclut
 * l'huile et l'alcool depuis le premier jour, en expliquant pourquoi : les
 * accepter donnerait « une solution qui a l'air juste et qui échoue, le pire
 * des retours ».
 *
 * Mais les refuser en SILENCE est à peine mieux. Le joueur pose un bidon
 * devant un feu, rien ne se passe, et il en conclut que le jeu n'a pas
 * compris. L'épreuve dit donc pourquoi — « c'est inflammable, ça le
 * nourrirait » — et c'est la première fois que le joueur apprend quelque chose
 * de vrai en échange d'une erreur. Toutes les salles d'avant ne savaient que
 * répondre « non ».
 *
 * ─── Ce que la salle laisse pour s'en sortir ────────────────────────────────
 *
 * Une canette tiède, oubliée sur une table : 5,5 secondes à vider sur un
 * départ de feu. C'est ridicule, et c'est exactement l'effet voulu. Un
 * extincteur montré à la caméra règle la question en une seconde — et
 * l'extincteur est le seul objet du jeu dont l'évidence soit totale : tout le
 * monde sait à quoi il sert, personne n'a besoin qu'on le lui explique.
 */
const REFECTOIRE = {
  id: 'c05_refectoire',
  titre: 'Réfectoire',
  etat: 'envahi',
  taille: { largeur: 11, profondeur: 9 },
  verriere: 'nord',

  objets: ['canette', 'huile', 'éponge'],
  poses: {
    canette: { x: -2.9, z: 1.4 },
    // Bien en vue, et à l'opposé : le joueur doit le voir AVANT la canette,
    // sinon le refus instructif n'arrive jamais et la salle perd son sujet.
    huile: { x: 3.1, z: -1.2 },
    'éponge': { x: 1.2, z: 2.9 },
  },

  epreuves: [{
    id: 'feu',
    affordance: 'eteindre',
    libelle: 'Départ de feu',
    type: 'feu',
    // `aggrave` ne double pas `requiert` : l'affordance REFUSE déjà
    // l'inflammable, et la salle ne change donc rien à ce qui marche. Ce champ
    // ne sert qu'à ce que le refus soit MOTIVÉ plutôt que muet.
    aggrave: 'inflammable',
    mur: 'sud', long: 0,
    largeur: 2.0, hauteur: 1.7,
  }],

  sortie: { toutes: ['feu'] },

  // ─── Le réfectoire doit RESSEMBLER à un réfectoire ────────────────────────
  //
  // Deux tables et leurs quatre bancs, en rangées parallèles, plus un
  // comptoir. C'est la salle qui a motivé toute cette passe : elle s'appelait
  // « Réfectoire » et ne contenait pas une table. Le panneau promettait une
  // cantine, la géométrie montrait un entrepôt, et aucune quantité de verdure
  // n'aurait rattrapé ça.
  //
  // Les tables sont alignées et espacées régulièrement, comme dans toute
  // cantine du monde. C'est volontairement le mobilier le plus RANGÉ du jeu :
  // l'abandon se lit d'autant mieux que l'ordre d'origine est encore visible.
  ilots: [
    { piece: 'table', x: -4.4, z: -1.1, rotation: 0, hauteur: 0.78, taille: [1.8, 0.78] },
    { piece: 'banc', x: -4.4, z: -1.85, rotation: 0, hauteur: 0.5, taille: [1.6, 0.3] },
    { piece: 'banc', x: -4.4, z: -0.35, rotation: 0, hauteur: 0.5, taille: [1.6, 0.3] },
    { piece: 'table', x: -4.4, z: 1.5, rotation: 0, hauteur: 0.78, taille: [1.8, 0.78] },
    { piece: 'banc', x: -4.4, z: 0.75, rotation: 0, hauteur: 0.5, taille: [1.6, 0.3] },
    { piece: 'banc', x: -4.4, z: 2.25, rotation: 0, hauteur: 0.5, taille: [1.6, 0.3] },
    { piece: 'paillasse', x: -0.7, z: 0.3, rotation: 1.5708, hauteur: 0.95, taille: [1.9, 0.72] },
  ],
  porte: { mur: 'sud', ouverture: 2.2 },

  consigne: {
    titre: 'Réfectoire — consignes de sécurité',
    corps: 'En cas de départ de feu : NOYER. Ne jamais approcher de solvant, '
      + 'd\'huile ni d\'alcool d\'un foyer.',
    rappel: 'Approchez-vous avec de quoi noyer le feu et maintenez E. '
      + 'Tout ce qui contient du liquide ne convient pas.',
  },
  notes: {},
};

/**
 * SALLE 6 — Poste optique. Fin de l'acte II.
 *
 * ─── Pourquoi RENVOYER et pas un sixième verbe au hasard ────────────────────
 *
 * J'ai mesuré les verbes restants avant de choisir, et trois ne tenaient pas :
 * « attacher » classait un coton-tige au-dessus d'une corde, « conduire »
 * plaçait une ceinture en cuir devant un clou, et « aimanter » acceptait le
 * clou lui-même — on pouvait en pêcher un avec un autre.
 *
 * Ils sont corrigés depuis (vocabulaire 2.0.0). Aucun des trois n'était un
 * problème de dosage : dans les trois cas, les DONNÉES contredisaient le
 * critère écrit de la propriété, ou le critère posait deux questions d'un
 * coup. Un test refuse désormais tout critère qui en pose plus d'une.
 *
 * RENVOYER, lui, est juste, et je l'ai vérifié sur ses vingt-six objets :
 * miroir, téléphone, lunettes à 1,1 s ; aluminium, verre, écran à 5,5 ;
 * collier, bulle de savon à 9,9. L'ordre correspond à la réalité, ce qui est
 * la seule chose qui compte quand c'est le joueur qui apporte l'objet.
 *
 * ─── Le meilleur moment caméra du jeu ───────────────────────────────────────
 *
 * Tout le monde a un téléphone dans la main en jouant. Le montrer à sa propre
 * webcam pour dévier un faisceau est le geste le plus direct que ce jeu puisse
 * demander — et il n'a aucun équivalent sans caméra : la salle ne laisse qu'une
 * feuille d'aluminium froissée, cinq fois plus lente.
 */
const OPTIQUE = {
  id: 'c06_optique',
  titre: 'Poste optique',
  etat: 'soigne',
  taille: { largeur: 12, profondeur: 9 },
  verriere: 'ouest',

  objets: ['papier aluminium', 'brique', 'éponge'],
  poses: {
    'papier aluminium': { x: -3.4, z: 2.1 },
    brique: { x: 3.2, z: 2.6 },
    'éponge': { x: 0.8, z: -1.4 },
  },

  epreuves: [{
    id: 'renvoi',
    affordance: 'refleter',
    libelle: 'Renvoi optique',
    mur: 'est', long: -1.2,
    largeur: 1.0, hauteur: 1.4,
  }],

  receptacles: {
    plaque: { type: 'plaque_pression', x: -2.6, z: -2.2 },
  },

  // DEUX conditions, et c'est la fin d'acte : le joueur doit tenir la plaque
  // ET rétablir le faisceau. Chacune prise seule, il l'a déjà faite ailleurs ;
  // c'est de devoir les mener ensemble, avec une seule masse dans la salle,
  // que vient la difficulté.
  sortie: { toutes: ['renvoi', 'plaque'] },

  // Poste optique : deux bancs optiques alignés FACE AU RENVOI, sur le seul
  // couloir que la salle laisse libre à l'est. Ils ne servent à rien dans
  // l'énigme, et c'est exactement leur rôle — ils disent à quoi servait la
  // pièce quand elle servait encore, et ils pointent vers ce qu'il faut
  // réparer sans qu'une ligne de texte ait à le dire.
  ilots: [
    { piece: 'banque_optique', x: 4.0, z: -2.0, rotation: 0, hauteur: 1.45, taille: [2.2, 0.5] },
    { piece: 'banque_optique', x: 4.0, z: 0.5, rotation: 0, hauteur: 1.45, taille: [2.2, 0.5] },
    { piece: 'paillasse', x: 2.2, z: 1.2, rotation: 1.5708, hauteur: 0.95, taille: [1.9, 0.72] },
    { piece: 'fut', x: 3.7, z: -3.8, hauteur: 1.0, taille: [0.7, 0.7] },
  ],
  porte: { mur: 'sud', ouverture: 2 },

  consigne: {
    titre: 'Poste optique — procédure',
    corps: 'Le sas ne s\'ouvre que si la cellule reçoit le faisceau ET que la '
      + 'plaque de charge est tenue.',
    rappel: 'Le renvoi est cassé : présentez quelque chose de réfléchissant '
      + 'devant lui et maintenez E. Un miroir vaut mieux qu\'une feuille froissée.',
  },
  notes: {},
};

export const CHAMBRES = Object.freeze([REVEIL, SERRE, HALLE, BLOC, REFECTOIRE, OPTIQUE]);

/**
 * Tous les faits qu'une salle peut produire.
 *
 * ─── Pourquoi cette fonction existe ─────────────────────────────────────────
 *
 * Quatre endroits du projet ont eu besoin de cette liste, et les quatre l'ont
 * tenue à la main : le semis, le vérificateur de résolubilité, l'aide
 * contextuelle et son test. Les quatre fois, le mécanisme ajouté ensuite a été
 * oublié — et les quatre fois, l'oubli était muet. Le semis posait une caisse
 * sur l'arête ; le vérificateur déclarait une salle infinissable ; l'aide
 * s'arrêtait à l'avant-dernière étape sans que rien ne le dise.
 *
 * Une salle sait ce qu'elle produit. Qu'elle le dise une fois.
 */
export function faitsPossiblesDe(chambre) {
  return new Set([
    ...Object.keys(chambre.receptacles ?? {}),
    ...Object.keys(chambre.terminaux ?? {}),
    ...(chambre.passerelles ?? []).map((p) => p.id),
    ...(chambre.elevateurs ?? []).map((e) => e.id),
    ...(chambre.epreuves ?? []).map((e) => e.id),
  ]);
}
