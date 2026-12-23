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

/**
 * Marge au-dessus des images les plus rapides en deçà de laquelle on considère
 * que la machine est BRIDÉE et non essoufflée. Voir `palierSuivant`.
 */
export const MARGE_BRIDAGE = 1.12;

/** Part basse des mesures qui sert de référence « au mieux de sa forme ». */
export const PART_RAPIDE = 0.1;

/** Nombre d'images observées avant toute décision. */
export const ECHANTILLONS = 30;

/** Secondes de repos après un changement, le temps que tout se réalloue. */
export const REPOS = 1.0;

/** La valeur sous laquelle se trouve la part demandée des mesures. */
export function percentile(valeurs, part) {
  if (valeurs.length === 0) return 0;
  const triees = [...valeurs].sort((a, b) => a - b);
  const rang = Math.round(part * (triees.length - 1));
  return triees[Math.min(triees.length - 1, Math.max(0, rang))];
}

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
export function palierSuivant({ palier, mesures, repos, plafond = PALIERS.length - 1 }) {
  // On ne juge pas pendant le repos : les images qui suivent une réallocation
  // sont lentes POUR CETTE RAISON. Les lire reviendrait à constater que la
  // baisse de qualité n'a rien donné, et à baisser encore.
  if (repos > 0) return palier;
  if (mesures.length < ECHANTILLONS) return palier;

  const milieu = mediane(mesures);
  if (milieu > BUDGET_LIMITE) return Math.max(0, palier - 1);

  // ─── Pourquoi un seuil en millisecondes ne suffit pas ──────────────────────
  //
  // Le joueur a rapporté 60 images par seconde. C'est très probablement le
  // PLAFOND DE SON ÉCRAN, pas la vitesse du jeu : le navigateur ne rend jamais
  // plus vite que la synchronisation verticale, et un écran à 60 Hz impose
  // 16,7 ms par image quelle que soit la puissance de la carte graphique.
  //
  // Or le seuil « confortable » valait 10 ms. Derrière une synchro à 60 Hz il
  // est INATTEIGNABLE : même sur une machine capable de 300 images par seconde,
  // la médiane vaudra 16,7, le jeu se croira juste à la peine, et la finesse
  // resterait bloquée à son palier de départ pour toujours. Un réglage
  // automatique qui ne peut jamais monter n'est pas automatique.
  //
  // On regarde donc aussi la FORME de la distribution. Une machine bridée rend
  // toutes ses images à la même durée — celle de l'écran : sa médiane colle à
  // ses images les plus rapides. Une machine essoufflée, elle, s'étale : ses
  // bonnes images restent loin sous sa médiane. L'écart entre les deux dit ce
  // que le temps absolu ne peut pas dire.
  const rapide = percentile(mesures, PART_RAPIDE);
  const bridee = milieu <= rapide * MARGE_BRIDAGE;
  if (milieu < BUDGET_CONFORT || bridee) {
    // `plafond` : une fois qu'un palier s'est montré trop lourd, on n'y
    // remonte plus. Sans cette mémoire, une machine pile à la limite monterait,
    // s'effondrerait, redescendrait, remonterait — et le joueur verrait la
    // netteté battre sans fin, ce qui est pire que de rester un cran trop bas.
    return Math.max(0, Math.min(plafond, PALIERS.length - 1, palier + 1));
  }
  return palier;
}

/** État neuf, prêt à observer. */
export function nouvelleFinesse(palier = PALIER_INITIAL) {
  return { palier, mesures: [], repos: 0, plafond: PALIERS.length - 1 };
}
