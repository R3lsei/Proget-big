/**
 * Finesse de rendu : combien de pixels on calcule vraiment.
 *
 * ─── Le coût qu'on ne voit pas en relisant son code ────────────────────────
 *
 * Le jeu rendait à `min(devicePixelRatio, 2)`. Sur un écran ordinaire ça vaut
 * 1 et la ligne ne se remarque pas ; sur un portable à écran fin ça vaut 2, et
 * 2 en largeur fois 2 en hauteur font QUATRE FOIS plus de pixels à calculer.
 * Un écran 1920×1080 devient 3840×2160, soit huit millions de pixels par
 * image — que la floraison repasse ensuite plusieurs fois.
 *
 * Et comme le rendu logiciel des machines de test annonce toujours 1, le
 * surcoût est strictement invisible à la mesure côté développement : il
 * n'apparaît que chez le joueur. C'est exactement le genre de réglage qu'il
 * faut rendre AUTOMATIQUE plutôt que deviner.
 *
 * ─── Pourquoi un palier, et pas un facteur continu ─────────────────────────
 *
 * Changer la finesse réalloue toutes les cibles de rendu : c'est cher, et ça
 * se voit. Un facteur continu la changerait à chaque image et passerait son
 * temps à réallouer. Des paliers francs, avec un repos obligatoire entre deux,
 * la font bouger quelques fois au démarrage puis plus du tout.
 *
 * ─── Pourquoi la MÉDIANE, et jamais la moyenne ─────────────────────────────
 *
 * Une seule image longue — un ramasse-miettes, la compilation d'un shader, un
 * modèle qui finit de charger — suffit à tirer une moyenne au-dessus du seuil.
 * Le jeu baisserait alors sa qualité à cause d'un hoquet qui ne se reproduira
 * pas. La médiane ignore ces accidents par construction : il faut que la
 * MOITIÉ des images soient lentes pour qu'elle bouge.
 */

/** Les paliers, du plus économe au plus fin. Multiplient la finesse d'écran. */
export const PALIERS = Object.freeze([0.5, 0.6, 0.72, 0.85, 1.0]);

/** Palier de départ : 0.85 — net partout, sans parier sur la machine. */
export const PALIER_INITIAL = 3;

/** Sous ce temps d'image (en ms), on peut se permettre plus fin. ~100 im/s. */
export const BUDGET_CONFORT = 10;

/** Au-dessus, on descend d'un palier. 20 ms, c'est déjà 50 im/s. */
export const BUDGET_LIMITE = 20;

/** Nombre d'images observées avant toute décision. */
export const ECHANTILLONS = 30;

/** Secondes de repos après un changement, le temps que tout se réalloue. */
export const REPOS = 1.0;

export function mediane(valeurs) {
  if (valeurs.length === 0) return 0;
  const triees = [...valeurs].sort((a, b) => a - b);
  const milieu = Math.floor(triees.length / 2);
  return triees.length % 2 === 1
    ? triees[milieu]
    : (triees[milieu - 1] + triees[milieu]) / 2;
}

/**
 * Le palier que l'état observé réclame. Fonction PURE : même état, même
 * réponse, ce qui permet de la mettre à l'épreuve sans navigateur ni horloge.
 *
 * @param {{palier:number, mesures:number[], repos:number}} etat
 * @returns {number} le palier à appliquer (identique s'il ne faut rien changer)
 */
export function palierSuivant({ palier, mesures, repos }) {
  // On ne juge pas pendant le repos : les images qui suivent une réallocation
  // sont lentes POUR CETTE RAISON. Les lire reviendrait à constater que la
  // baisse de qualité n'a rien donné, et à baisser encore.
  if (repos > 0) return palier;
  if (mesures.length < ECHANTILLONS) return palier;

  const milieu = mediane(mesures);
  if (milieu > BUDGET_LIMITE) return Math.max(0, palier - 1);
  if (milieu < BUDGET_CONFORT) return Math.min(PALIERS.length - 1, palier + 1);
  return palier;
}

/** État neuf, prêt à observer. */
export function nouvelleFinesse(palier = PALIER_INITIAL) {
  return { palier, mesures: [], repos: 0 };
}
