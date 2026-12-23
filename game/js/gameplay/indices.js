// indices.js — L'aide qui sait où en est le joueur (T-046).
//
// ─── Pourquoi ce module existe ───────────────────────────────────────────────
//
// Le joueur a demandé comment finir les salles 2 et 3. C'est le seul retour qui
// ne se discute pas : un jeu d'énigmes dont il faut demander la solution à son
// auteur a raté quelque chose en amont de sa difficulté.
//
// Deux causes, et il fallait traiter les deux. La première était que tous les
// objets étaient des cubes — corrigée par `formes.js` : on voit maintenant ce
// qu'on cherche. La seconde est ici : il n'existait AUCUN recours. Le panneau de
// consigne dit la règle, jamais la piste, et c'est bien ainsi ; mais entre « la
// règle » et « la solution » il manquait un échelon.
//
// ─── Ce qu'un bon indice fait, et ce qu'il ne fait pas ───────────────────────
//
// Il nomme la PROCHAINE question, jamais sa réponse. « Le boîtier demande de
// quoi ponter deux contacts » relance la recherche ; « prends le tournevis » y
// met fin, et le joueur qui a cliqué pour être débloqué se retrouve à avoir
// regardé la fin d'un film.
//
// Il est donc PROGRESSIF : il dépend de ce qui est déjà fait. Un indice figé
// répète ce qu'on sait déjà dès qu'on a avancé d'un cran, ce qui apprend au
// joueur à ne plus le lire.
//
// Et il est DEMANDÉ. Rien ne s'affiche tant qu'on n'a pas cliqué : une aide qui
// se propose d'elle-même retire au joueur la partie qu'il était en train de
// gagner.
//
// ─── Ce que ce module ne fait pas ────────────────────────────────────────────
//
// Il ne connaît ni le rendu, ni l'interface, ni la position du joueur. Il prend
// une chambre et un ensemble de FAITS, il rend une phrase. Fonction pure, donc
// testable : un indice qui se trompe d'étape est exactement le genre de défaut
// qu'on ne voit qu'en jouant, et seulement si l'on est bloqué.

/**
 * Étapes d'aide, salle par salle.
 *
 * Chaque étape : une condition sur les faits acquis, et le texte à montrer tant
 * qu'elle n'est pas remplie. La PREMIÈRE non remplie gagne — c'est ce qui rend
 * l'aide progressive sans qu'on ait à écrire une machine à états.
 *
 * `quand` reçoit l'ensemble des faits (réceptacles tenus, terminaux enclenchés,
 * passerelles et élévateurs sortis) et renvoie vrai si l'étape est FAITE.
 */
const PARCOURS = Object.freeze({
  c01_reveil: [
    {
      // Les liens d'abord : tant qu'ils tiennent, on ne ramasse rien, et un
      // indice qui parlerait de la plaque enverrait le joueur essayer un geste
      // que le jeu lui refuse — la pire chose qu'un indice puisse faire.
      quand: (f) => f.has('liens'),
      texte: 'Vos poignets sont liés : impossible de rien ramasser. '
        + 'Montrez à la caméra n\'importe quoi de TRANCHANT — ou frottez-les '
        + 'contre l\'arête de tôle, mais ce sera long.',
    },
    {
      quand: (f) => f.has('plaque'),
      texte: 'La porte s\'ouvre tant que la plaque du sol reste enfoncée. '
        + 'Il faut donc y laisser quelque chose de LOURD, pas se tenir dessus.',
    },
    {
      quand: () => false,
      texte: 'La plaque est enfoncée : la porte est ouverte, au fond de la salle.',
    },
  ],

  c02_serre: [
    {
      quand: (f) => f.has('pont'),
      texte: 'La fosse ne se franchit que par la passerelle. Le boîtier la '
        + 'commande : ses deux contacts sont nus, il faut les RELIER l\'un à '
        + 'l\'autre — une tige de métal fait le pont, le courant passe. '
        + 'Approchez-vous du boîtier, son étiquette le dit.',
    },
    {
      quand: (f) => f.has('plaque_charge') && f.has('capteur'),
      texte: 'Les deux plaques ensemble, mais elles ne demandent PAS la même '
        + 'chose. L\'ambre, épaisse, veut une masse. La bleue, vitrée, est un '
        + 'capteur fragile : une masse la bloque, il lui faut du léger.',
    },
    {
      // La barre : seule étape de la salle qui ne se règle pas en posant un
      // objet. Elle demande un VERBE, et l'indice doit le nommer sans nommer
      // l'outil — sinon il ne reste plus rien à trouver.
      quand: (f) => f.has('barre'),
      texte: 'Une barre de condamnation tient encore la porte. Il faut FAIRE '
        + 'LEVIER dessus : approchez-vous avec quelque chose de rigide et '
        + 'd\'allongé, et maintenez E.',
    },
    {
      quand: () => false,
      texte: 'Tout est en place. La sortie est au fond, au-delà de la fosse.',
    },
  ],

  // Trois maillons, trois étapes d'aide. Chacune nomme la PROCHAINE question et
  // s'efface dès qu'elle est résolue — c'est ce qui fait la différence entre
  // une aide et une solution qu'on aurait mise en plusieurs fois.
  c03_halle: [
    {
      quand: (f) => f.has('console_levage') || f.has('boitier_levage'),
      texte: 'La passerelle est garée en haut et ne bougera pas tant que le '
        + 'levage est condamné. Le boîtier a deux contacts nus : les RELIER '
        + 'l\'un à l\'autre suffit — une tige de métal, et le courant passe.',
    },
    {
      quand: (f) => f.has('capteur_casier'),
      texte: 'Rien ici n\'est assez lourd pour la plaque de charge : la masse '
        + 'est au casier, et le casier obéit au capteur bleu. Un capteur '
        + 'fragile : posez-y quelque chose de LÉGER, une masse le bloquerait.',
    },
    {
      quand: (f) => f.has('plaque_rappel'),
      texte: 'Le casier est ouvert. Ce qu\'il contient est assez lourd pour la '
        + 'plaque de charge, et c\'est elle qui renvoie la passerelle en haut.',
    },
    {
      quand: (f) => f.has('monte_charge'),
      texte: 'La passerelle remonte SANS vous attendre. Montez dessus pendant '
        + 'qu\'elle s\'élève : un gyrophare annonce le départ, vous avez le '
        + 'temps de traverser.',
    },
    {
      quand: (f) => f.has('capot'),
      texte: 'Un capot de verre armé protège le déverrouillage du sas. '
        + 'Il faut le BRISER : il n\'y a dans cette halle qu\'un seul objet '
        + 'assez lourd et assez contondant, et il n\'est pas au sol.',
    },
    {
      quand: () => false,
      texte: 'Le capot est brisé. La sortie est devant vous.',
    },
  ],

  c04_bloc: [
    {
      // Le cadenas d'abord : c'est le premier maillon, et tant qu'il tient, la
      // seule masse de la salle est hors d'atteinte. Un indice qui parlerait de
      // la plaque enverrait chercher ce qui n'existe pas encore.
      quand: (f) => f.has('cadenas'),
      texte: 'La cage est cadenassée. Un cadenas se CROCHÈTE : approchez-vous '
        + 'avec quelque chose de fin, d\'allongé et de rigide, puis maintenez E. '
        + 'Il y en a un dans la salle, mais ce n\'est pas un outil.',
    },
    {
      quand: (f) => f.has('plaque'),
      texte: 'La cage est ouverte. Ce qu\'elle contient est la seule chose assez '
        + 'lourde pour la plaque du sol.',
    },
    {
      quand: () => false,
      texte: 'La plaque est enfoncée. La porte est ouverte.',
    },
  ],

  c05_refectoire: [
    {
      quand: (f) => f.has('feu'),
      texte: 'Le feu barre la sortie. Il faut le NOYER : approchez-vous avec '
        + 'quelque chose qui contient du liquide, et maintenez E. '
        + 'Attention — le bidon d\'huile en contient aussi, et il est '
        + 'inflammable : il nourrirait le feu au lieu de l\'éteindre.',
    },
    {
      quand: () => false,
      texte: 'Le feu est éteint. La sortie est dégagée.',
    },
  ],

  c06_optique: [
    {
      quand: (f) => f.has('renvoi'),
      texte: 'La cellule du sas ne reçoit plus le faisceau. Présentez quelque '
        + 'chose de RÉFLÉCHISSANT devant le renvoi et maintenez E. '
        + 'Il y a de quoi faire dans la salle, mais ça brille mal : un vrai '
        + 'miroir montré à la caméra va cinq fois plus vite.',
    },
    {
      quand: (f) => f.has('plaque'),
      texte: 'Le faisceau est rétabli. Il reste la plaque de charge, et elle '
        + 'ne répond qu\'à une vraie masse.',
    },
    {
      quand: () => false,
      texte: 'Faisceau rétabli et plaque tenue. Le sas est ouvert.',
    },
  ],
});

/**
 * Indice courant pour une chambre, selon ce qui est déjà acquis.
 *
 * @param {object} chambre
 * @param {Set<string>} faits
 * @returns {string} la phrase à montrer, ou une phrase de repli
 */
export function indiceDe(chambre, faits = new Set()) {
  const etapes = PARCOURS[chambre?.id];
  if (!etapes) {
    // Repli honnête plutôt qu'une chaîne vide. Une salle sans parcours écrit
    // est une salle où l'on n'a pas fait le travail ; le dire vaut mieux que
    // laisser le joueur cliquer sur un bouton qui ne répond rien.
    return 'Aucun indice n\'est écrit pour cette salle.';
  }
  for (const etape of etapes) {
    if (!etape.quand(faits)) return etape.texte;
  }
  return etapes[etapes.length - 1].texte;
}

/** Toutes les salles ont-elles un parcours d'indices ? Pour les tests. */
export const SALLES_AIDEES = Object.freeze(Object.keys(PARCOURS));
