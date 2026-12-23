// scenario.js — Le Sujet 23 (T-049).
//
// ─── Pourquoi ce fichier reprend une histoire déjà écrite ───────────────────
//
// Le dépôt contient deux jeux. Le premier, `index.html`, a un scénario complet
// — six chapitres, le Dr Lenoir, et surtout une prémisse qui JUSTIFIE la caméra
// de l'intérieur : « Tout objet réel que tu montreras à ta caméra, je peux le
// matérialiser dans le complexe. »
//
// Le second, celui des chambres, a le bon moteur et n'avait pas une ligne de
// récit. Réinventer une histoire aurait été du gaspillage doublé d'une perte :
// celle-ci explique la webcam sans un mot de mode d'emploi. Un joueur à qui
// l'on dit « montre un objet à la caméra » obéit ; un joueur à qui une voix dit
// « montre-le-moi, je te le matérialise » comprend.
//
// ─── La règle de ce module ──────────────────────────────────────────────────
//
// Une réplique se DÉCLENCHE sur un fait, jamais sur une horloge. Un récit
// minuté double le rythme du joueur : celui qui cherche entend la suite avant
// d'avoir trouvé, celui qui fonce se fait couper. En accrochant chaque réplique
// à l'état réel du jeu, la voix arrive toujours au bon moment, parce que le bon
// moment est défini par ce que le joueur vient de faire.
//
// Chaque réplique ne se dit QU'UNE FOIS. Une voix qui se répète cesse d'être
// quelqu'un et devient un distributeur.
//
// Ce module est pur : il décide quoi dire, pas comment le dire. Le son et la
// synthèse vocale vivent ailleurs, et la totalité du jeu reste jouable muette.

/**
 * Le fil, chambre par chambre.
 *
 * Pour chacune : une liste ordonnée de `{ quand, texte }`. `quand` lit les faits
 * acquis et l'état de la partie ; la première réplique dont la condition est
 * vraie et qui n'a pas encore été dite est prononcée. L'ordre compte : il est
 * celui du récit.
 */
export const REPLIQUES = Object.freeze({
  c01_reveil: [
    {
      id: 'reveil_1',
      quand: () => true,
      texte: 'Sujet 23… tu m\'entends ? Je suis le docteur Lenoir. '
        + 'Ils ont effacé ta mémoire, mais pas ton lien neural.',
    },
    {
      id: 'reveil_2',
      quand: (f) => f.secondes > 7,
      texte: 'Tes poignets sont liés. Je ne peux pas les couper d\'ici — '
        + 'mais je peux matérialiser ce que tu me montres. '
        + 'Prends n\'importe quoi de tranchant et présente-le à ta caméra.',
    },
    {
      id: 'reveil_3',
      quand: (f) => f.vaincues.has('liens'),
      texte: 'Voilà. Tu as compris le principe — et c\'est tout ce que tu as, '
        + 'alors retiens-le : ce que tu me montres, je te le donne.',
    },
    {
      id: 'reveil_4',
      quand: (f) => f.vaincues.has('liens') && f.secondes > 40 && !f.actifs.has('plaque'),
      texte: 'La plaque au sol commande la porte. Elle attend du poids — '
        + 'pas le tien, elle le reconnaît. Pose quelque chose de lourd dessus.',
    },
    {
      id: 'reveil_5',
      quand: (f) => f.ouverte,
      texte: 'La porte cède. Avance, et ne t\'arrête pas dans le sas.',
    },
  ],

  c02_serre: [
    {
      id: 'serre_1',
      quand: () => true,
      texte: 'Serre hydroponique. Ils l\'ont laissée tourner après l\'évacuation — '
        + 'c\'est la seule chose encore vivante ici. Attention au gouffre.',
    },
    {
      id: 'serre_2',
      quand: (f) => f.secondes > 25 && f.actifs.size === 0,
      texte: 'Deux capteurs, deux poids. L\'un veut du lourd, l\'autre refuse tout '
        + 'ce qui pèse. Ne te trompe pas de plateau.',
    },
    {
      id: 'serre_3',
      quand: (f) => f.actifs.has('capteur'),
      texte: 'Le capteur fragile tient. Ne pose plus rien dessus.',
    },
  ],

  c03_halle: [
    {
      id: 'halle_1',
      quand: () => true,
      texte: 'Halle de maintenance. Ils ont purgé ta sacoche au sas — '
        + 'tout ce que tu avais mémorisé est parti. Tu recommences à zéro.',
    },
    {
      id: 'halle_2',
      quand: (f) => f.secondes > 20,
      texte: 'Le monte-charge est condamné. Deux consoles le libèrent, '
        + 'et il ne montera qu\'avec du poids sur la plaque de rappel.',
    },
    {
      id: 'halle_3',
      quand: (f) => f.faits.has('monte_charge'),
      texte: 'Il est débloqué. Tu as deux secondes d\'avertissement avant qu\'il parte — '
        + 'monte dessus pendant que le gyrophare tourne.',
    },
  ],

  c04_bloc: [
    {
      id: 'bloc_1',
      quand: () => true,
      texte: 'Bloc de confinement. C\'est ici qu\'ils enfermaient ce qu\'ils ne '
        + 'voulaient pas voir sortir. Je ne sais pas encore si ça te concerne.',
    },
    {
      id: 'bloc_2',
      quand: (f) => f.secondes > 18,
      texte: 'La cage est cadenassée, et il n\'y a rien d\'assez lourd dehors. '
        + 'Ce qu\'il te faut est à l\'intérieur — commence par le cadenas.',
    },
    {
      id: 'bloc_3',
      quand: (f) => f.vaincues.has('cadenas'),
      texte: 'Le cadenas a lâché. Prends ce qu\'il y a dedans.',
    },
  ],

  c05_refectoire: [
    {
      id: 'ref_1',
      quand: () => true,
      texte: 'Le réfectoire. Quelqu\'un a laissé quelque chose brûler, et '
        + 'personne n\'est venu. Ça fait longtemps que personne ne vient.',
    },
    {
      id: 'ref_2',
      quand: (f) => f.secondes > 16,
      texte: 'Noie-le. Et surtout, ne va pas chercher le bidon : ce qui brûle '
        + 'ne s\'éteint pas avec ce qui brûle.',
    },
    {
      id: 'ref_3',
      quand: (f) => f.vaincues.has('feu'),
      texte: 'C\'est éteint. Passe pendant que les braises refroidissent.',
    },
  ],

  c06_optique: [
    {
      id: 'opt_1',
      quand: () => true,
      texte: 'Poste optique. Le sas du fond donne sur l\'aile nord — c\'est là '
        + 'qu\'ils gardaient les dossiers. Les tiens doivent y être.',
    },
    {
      id: 'opt_2',
      quand: (f) => f.secondes > 20,
      texte: 'Le renvoi est cassé. Il faut rendre le faisceau à la cellule : '
        + 'n\'importe quoi de réfléchissant fera l\'affaire, mais pas aussi bien.',
    },
    {
      id: 'opt_3',
      quand: (f) => f.vaincues.has('renvoi') && !f.faits.has('plaque'),
      texte: 'La cellule reçoit. Il reste la plaque — et il n\'y a qu\'une '
        + 'masse ici.',
    },
  ],
});

/**
 * La réplique à dire maintenant, ou `null`.
 *
 * `dites` est l'ensemble des identifiants déjà prononcés. Il est passé en
 * paramètre plutôt que gardé ici : le module reste pur, et surtout une partie
 * rechargée ne réentend pas tout depuis le début parce qu'un module avait
 * conservé un état que personne ne remet à zéro.
 */
export function repliqueDe(idChambre, faits, dites) {
  for (const replique of REPLIQUES[idChambre] ?? []) {
    if (dites.has(replique.id)) continue;
    if (replique.quand(faits)) return replique;
    // On ne s'arrête PAS à la première condition fausse : une réplique
    // conditionnée à un échec — « tu n'as toujours rien posé » — ne doit pas
    // bloquer celles qui suivent, sans quoi un joueur efficace n'entendrait
    // plus rien du récit après la première étape qu'il saute.
  }
  return null;
}

/** Les salles qui ont une voix. Utile aux tests, et à l'auteur du prochain niveau. */
export const SALLES_NARREES = Object.freeze(Object.keys(REPLIQUES));
