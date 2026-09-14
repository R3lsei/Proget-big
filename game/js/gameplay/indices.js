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
      texte: 'La fosse ne se franchit que par la passerelle, et elle ne sort '
        + 'que si l\'on commande le pont. Deux terminaux le font : la console '
        + 'réseau demande un appareil PROGRAMMABLE, le boîtier seulement de quoi '
        + 'ponter deux contacts — quelque chose de métallique et d\'allongé.',
    },
    {
      quand: (f) => f.has('plaque_gauche') && f.has('plaque_droite'),
      texte: 'Les deux plaques doivent être enfoncées EN MÊME TEMPS. Il faut '
        + 'donc deux objets lourds DISTINCTS : un seul, déplacé de l\'une à '
        + 'l\'autre, ne tiendra jamais les deux.',
    },
    {
      quand: () => false,
      texte: 'Tout est en place. La sortie est au fond, au-delà de la fosse.',
    },
  ],

  c03_halle: [
    {
      quand: (f) => f.has('console_levage') || f.has('boitier_levage'),
      texte: 'La passerelle est garée en haut et ne bougera pas tant que le '
        + 'levage est condamné. Il se déverrouille à un terminal : la console '
        + 'veut un appareil programmable, le boîtier une pièce métallique '
        + 'allongée.',
    },
    {
      quand: (f) => f.has('plaque_rappel'),
      texte: 'La passerelle est descendue, mais en bas elle ne relie plus rien. '
        + 'C\'est la plaque de charge qui la renvoie en haut — et elle reste '
        + 'enfoncée toute seule si l\'on y pose quelque chose de lourd.',
    },
    {
      quand: (f) => f.has('monte_charge'),
      texte: 'La passerelle remonte SANS vous attendre. Montez dessus pendant '
        + 'qu\'elle s\'élève : un gyrophare annonce le départ, vous avez le '
        + 'temps de traverser.',
    },
    {
      quand: () => false,
      texte: 'Vous êtes sur la mezzanine. La sortie est devant vous.',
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
