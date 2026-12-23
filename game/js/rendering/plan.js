// plan.js — La géométrie d'une chambre, et rien d'autre.
//
// Extrait de `batisseur.js` parce que DEUX programmes en ont besoin : celui qui
// bâtit la pièce, et celui qui y sème la végétation. Les laisser chacun
// recalculer où est le sol garantissait qu'ils finiraient par ne plus être
// d'accord — et c'est arrivé : de l'herbe poussait au-dessus du gouffre, dans
// le vide, parce que le semis ignorait que le sol y était découpé.
//
// Ce module ne connaît pas three.js. Il ne produit aucune forme, seulement des
// nombres : des dalles, un seuil, un point de départ. C'est ce qui le rend
// testable sans WebGL, et ce qui interdit qu'une convention y soit dupliquée.

/** Pas de la grille, en mètres. Repris de kit.js, qui fait autorité. */
import { MODULE, enMetres } from './kit.js';

/**
 * Points cardinaux : rotation du mur, et normale pointant vers l'EXTÉRIEUR.
 *
 * Une seule table pour poser les murs, la porte, le seuil de sortie et le
 * départ du joueur. Le projet en a déjà eu deux qui se contredisaient, et le
 * joueur démarrait nez à la porte au lieu de lui faire face.
 */
export const ORIENTATIONS = Object.freeze({
  nord: { rotation: 0, normale: [0, -1] },
  est: { rotation: -Math.PI / 2, normale: [1, 0] },
  sud: { rotation: Math.PI, normale: [0, 1] },
  ouest: { rotation: Math.PI / 2, normale: [-1, 0] },
});

/** Marge latérale du seuil de sortie, en mètres : le rayon du joueur. */
const MARGE_SEUIL = 0.35;

/**
 * Marge verticale du seuil, en mètres.
 *
 * Généreuse : le joueur peut franchir la porte en sautant, ou pendant les
 * dernières dizaines de centimètres d'une plate-forme qui s'arrête. Trop
 * serrée, la sortie ne se déclencherait qu'en marchant parfaitement à plat, ce
 * qui donne l'impression d'une porte qui refuse de s'ouvrir sans raison.
 */
const MARGE_HAUTEUR_SEUIL = 1.1;

/**
 * Flèche de la verrière courbe : de combien elle bombe vers le DEHORS.
 *
 * Vers le dehors, et c'est ce qui compte. Vue de l'intérieur, la paroi
 * enveloppe alors le joueur — c'est cette concavité qui donne la sensation de
 * baie vitrée des références. Bombée vers l'intérieur elle aurait été plus
 * simple (le plancher existant l'aurait couverte) mais elle se serait lue comme
 * une bosse au milieu de la pièce, exactement l'inverse.
 *
 * Le plancher doit donc s'étendre sous la baie. C'est fait ICI, dans les dalles,
 * et pas seulement dans le bâtisseur : le semis lit les mêmes dalles, et il
 * pourra donc faire pousser de l'herbe le long de la vitre — ce que montrent les
 * références — sans qu'on ait à l'y autoriser à part.
 */
export const FLECHE_VERRIERE = 1.2;

/**
 * Découpe le sol en dalles autour du gouffre.
 *
 * Le gouffre n'est pas un décor : c'est l'absence de plancher qui rend la
 * séparation des zones RÉELLE. Sans découpe, le vérificateur jurait que la
 * plate-forme exigeait le pont, et le joueur y marchait sur un sol plein.
 *
 * Coordonnées de sortie : `x` et `z` en MÈTRES, `largeur` et `profondeur` en
 * MODULES. C'est ce que consomme le bâtisseur ; `dalleContient` fait la
 * conversion pour qui raisonne en mètres.
 */
export function dallesDe(chambre) {
  const { largeur, profondeur } = chambre.taille;
  const gouffre = chambre.gouffre;
  if (!gouffre) {
    const dalles = [{ x: 0, z: 0, largeur, profondeur }];
    ajouterBaie(chambre, dalles);
    return dalles;
  }

  const dalles = [];
  const avant = gouffre.zMin + profondeur / 2;
  const arriere = profondeur / 2 - gouffre.zMax;
  if (avant > 0) {
    dalles.push({
      x: 0, z: enMetres((gouffre.zMin + -profondeur / 2) / 2),
      largeur, profondeur: avant,
    });
  }
  if (arriere > 0) {
    dalles.push({
      x: 0, z: enMetres((gouffre.zMax + profondeur / 2) / 2),
      largeur, profondeur: arriere,
    });
  }
  decoupeGouffre(chambre, dalles);
  ajouterBaie(chambre, dalles);
  return dalles;
}

/** Nombre de bandes approchant la courbe du tablier de baie. */
const BANDES_BAIE = 5;

/**
 * Tablier de plancher sous la baie vitrée, s'il y en a une.
 *
 * En BANDES qui suivent l'arc, pas en un seul rectangle. Un rectangle de la
 * flèche entière dépassait la vitre aux extrémités — là où l'arc revient au
 * plan du mur — et l'on voyait une corniche de carrelage blanc s'avancer dans
 * le désert. Le joueur l'a vue tout de suite : « le sol qui déborde ».
 *
 * Cinq bandes suffisent : chacune ne dépasse que de la différence entre l'arc
 * et sa corde, quelques centimètres, cachés sous l'allège du vitrage.
 */
function ajouterBaie(chambre, dalles) {
  if (!chambre.verriere) return;
  const { largeur, profondeur } = chambre.taille;
  const [nx, nz] = ORIENTATIONS[chambre.verriere].normale;
  const murEnX = nx === 0;   // mur nord ou sud : il court le long de X
  const recul = (murEnX ? enMetres(profondeur) : enMetres(largeur)) / 2;
  const longueur = (murEnX ? largeur : profondeur) * MODULE;

  // Même arc que `paroiCourbe` : rayon déduit de la corde et de la flèche.
  const rayon = (longueur * longueur / 4 + FLECHE_VERRIERE * FLECHE_VERRIERE)
    / (2 * FLECHE_VERRIERE);
  const centre = FLECHE_VERRIERE - rayon;

  for (let i = 0; i < BANDES_BAIE; i++) {
    const t = (i + 0.5) / BANDES_BAIE - 0.5;      // -0.5 … +0.5
    const long = t * longueur;
    // Profondeur de l'arc à cette abscisse : la bande ne va pas plus loin.
    const profond = Math.max(0.05, centre + Math.sqrt(
      Math.max(0, rayon * rayon - long * long)));
    const large = longueur / BANDES_BAIE;
    const avance = recul + profond / 2;
    dalles.push({
      x: (murEnX ? long : nx * avance),
      z: (murEnX ? nz * avance : long),
      largeur: (murEnX ? large : profond) / MODULE,
      profondeur: (murEnX ? profond : large) / MODULE,
    });
  }
}

/**
 * Dalles latérales : le gouffre ne barre pas toujours toute la largeur.
 *
 * Extraite lors de l'ajout de la baie vitrée, et l'extraction a bien failli
 * coûter cher — la fonction s'est retrouvée orpheline, jamais appelée. Les deux
 * chambres actuelles ont un gouffre qui traverse toute la pièce, donc rien ne
 * se voyait ; c'est le test au gouffre déplacé qui l'aurait attrapé.
 */
function decoupeGouffre(chambre, dalles) {
  const { largeur, profondeur } = chambre.taille;
  const gouffre = chambre.gouffre;
  const gauche = gouffre.xMin + largeur / 2;
  const droite = largeur / 2 - gouffre.xMax;
  const profondeurGouffre = gouffre.zMax - gouffre.zMin;
  if (gauche > 0) {
    dalles.push({
      x: enMetres((gouffre.xMin + -largeur / 2) / 2),
      z: enMetres((gouffre.zMin + gouffre.zMax) / 2),
      largeur: gauche, profondeur: profondeurGouffre,
    });
  }
  if (droite > 0) {
    dalles.push({
      x: enMetres((gouffre.xMax + largeur / 2) / 2),
      z: enMetres((gouffre.zMin + gouffre.zMax) / 2),
      largeur: droite, profondeur: profondeurGouffre,
    });
  }
}

/** Le point (mètres) tombe-t-il sur cette dalle ? */
function dalleContient(dalle, x, z) {
  const demiLargeur = enMetres(dalle.largeur) / 2;
  const demiProfondeur = enMetres(dalle.profondeur) / 2;
  return Math.abs(x - dalle.x) <= demiLargeur
    && Math.abs(z - dalle.z) <= demiProfondeur;
}

/**
 * Y a-t-il du sol sous ce point ? Coordonnées en mètres.
 *
 * Dérivé des dalles RÉELLEMENT posées, jamais d'un calcul parallèle sur le
 * gouffre. Deux formules pour la même question finissent toujours par diverger,
 * et la divergence ne se voit qu'à l'écran.
 */
export function solPresent(chambre, x, z) {
  return dallesDe(chambre).some((dalle) => dalleContient(dalle, x, z));
}

/**
 * Le sol porte-t-il un objet de ce rayon, entièrement ?
 *
 * On teste les quatre coins de l'emprise et son centre. Tester le seul centre
 * laisserait une touffe déborder à moitié dans le vide — ce qui se voit
 * exactement autant qu'une touffe entièrement dans le vide.
 */
export function solPorte(chambre, x, z, rayon) {
  const points = [
    [x, z],
    [x - rayon, z - rayon], [x + rayon, z - rayon],
    [x - rayon, z + rayon], [x + rayon, z + rayon],
  ];
  return points.every(([px, pz]) => solPresent(chambre, px, pz));
}

/**
 * Position d'un casier mural, en mètres.
 *
 * ─── Pourquoi une fonction, et pas deux calculs ────────────────────────────
 *
 * Parce que DEUX programmes en ont besoin : le bâtisseur, qui pose le coffret,
 * et la déclaration de chambre, qui doit y poser son contenu au même endroit.
 * La salle 2 a déjà payé le prix d'une divergence de ce genre — des plaques
 * déclarées au-delà du gouffre et bâties en deçà — et rien ne pouvait le voir,
 * puisque chacun des deux calculs était juste de son côté.
 *
 * Le coffret est VISSÉ SUR la paroi et dépasse dans la pièce : les cloisons
 * sont pleines, un casier encastré s'y enfoncerait et l'on n'en verrait rien.
 */
export function positionCasier(chambre, decl) {
  const [nx, nz] = ORIENTATIONS[decl.mur ?? 'sud'].normale;
  const { largeur, profondeur } = chambre.taille;
  const murEnX = nx === 0;
  const recul = (murEnX ? enMetres(profondeur) : enMetres(largeur)) / 2;
  return {
    x: murEnX ? enMetres(decl.long ?? 0) : nx * (recul - 0.03),
    y: decl.hauteurPose ?? 0.55,
    z: murEnX ? nz * (recul - 0.03) : enMetres(decl.long ?? 0),
    rotation: Math.atan2(-nx, -nz),
    // Le contenu repose au fond du coffret, donc décalé vers l'intérieur de la
    // pièce de sa profondeur : c'est cette valeur-là qu'une chambre doit
    // utiliser pour poser ce qu'elle enferme.
    profondeur: PROFONDEUR_CASIER,
  };
}

/** Débord d'un casier dans la pièce, en mètres. Repris de `kit.casier`. */
export const PROFONDEUR_CASIER = 0.42;

/** Le seuil de sortie : plan du mur percé, et direction pour le franchir. */
export function seuilDe(chambre) {
  const murDeSortie = chambre.porte?.mur ?? 'nord';
  const [nx, nz] = ORIENTATIONS[murDeSortie].normale;
  const { largeur, profondeur } = chambre.taille;
  const distance = ((murDeSortie === 'nord' || murDeSortie === 'sud')
    ? enMetres(profondeur) : enMetres(largeur)) / 2;
  return {
    nx, nz, distance,
    ouverture: enMetres(chambre.porte?.ouverture ?? 2),
    // Hauteur du seuil. Zéro tant que la porte est au sol ; c'est la mezzanine
    // qui la relève. Sans cette information, une salle verticale déclarerait la
    // sortie franchie dès qu'on passe SOUS la porte, trois mètres plus bas.
    y: chambre.porte?.y ?? 0,
  };
}

/**
 * Le joueur a-t-il franchi la porte ?
 *
 * On teste le plan du mur, pas une zone posée au-delà : il n'y a PAS de sol
 * derrière la porte, et le joueur commence à tomber dès le pas suivant. Le
 * franchissement doit donc être constaté au moment même où il passe.
 */
export function aFranchi(position, chambre) {
  const { nx, nz, distance, ouverture, y } = seuilDe(chambre);
  const avance = position.x * nx + position.z * nz;
  if (avance < distance) return false;
  // Et par l'ouverture, pas à travers le mur : le long du mur, l'écart au centre
  // doit tenir dans la largeur de la porte. La marge couvre le rayon du joueur,
  // dont le centre reste en deçà du chambranle quand son corps le frôle.
  const lateral = Math.abs(position.x * -nz + position.z * nx);
  if (lateral > ouverture / 2 + MARGE_SEUIL) return false;
  // ET à la bonne HAUTEUR. Dans une salle à un seul niveau la question ne se
  // posait pas ; dès qu'une porte est perchée sur une mezzanine, un joueur qui
  // passe dessous au rez-de-chaussée franchit exactement le même plan. Sans ce
  // test, la salle 3 se terminerait en marchant sous la sortie.
  return Math.abs((position.y ?? 0) - y) <= MARGE_HAUTEUR_SEUIL;
}

/**
 * Position de départ du joueur : au centre, dos au mur de sortie.
 *
 * Calculée plutôt que déclarée. Une position écrite à la main dans chaque
 * chambre finit tôt ou tard à l'intérieur d'un mur après un redimensionnement —
 * c'est exactement le bogue B-001 qui a éjecté le joueur hors du décor.
 */
export function departDe(chambre) {
  const murDeSortie = chambre.porte?.mur ?? 'nord';
  const [nx, nz] = ORIENTATIONS[murDeSortie].normale;
  const { largeur, profondeur } = chambre.taille;
  const recul = ((murDeSortie === 'nord' || murDeSortie === 'sud')
    ? enMetres(profondeur) : enMetres(largeur)) / 2 - MODULE;

  // Le joueur démarre au mur OPPOSÉ à la sortie et la regarde. Démarrer collé à
  // la porte priverait la chambre de sa lecture : on doit voir où l'on va avant
  // de chercher comment y aller.
  return {
    x: -nx * recul,
    y: 0,
    z: -nz * recul,
    // La direction du regard vaut (-sin, -cos) chez le joueur ; on veut qu'elle
    // égale la normale du mur de sortie.
    yaw: Math.atan2(-nx, -nz),
  };
}

/**
 * Où se trouve une épreuve, en mètres.
 *
 * ─── La même leçon, pour la troisième fois ──────────────────────────────────
 *
 * Trois programmes ont besoin de cette position : le bâtisseur qui pose
 * l'obstacle, le semis qui doit s'en écarter, et quiconque voudra demain y
 * accrocher autre chose. La salle 2 a payé une divergence de ce genre — des
 * plaques déclarées au-delà du gouffre et bâties en deçà — puis le casier de la
 * salle 3, déclaré dedans et posé deux mètres plus loin. Les deux fois, chacun
 * des calculs était juste DE SON CÔTÉ, et c'est bien pour cela que rien ne
 * pouvait le voir.
 *
 * La première conséquence s'est vue tout de suite : le mobilier se posait
 * par-dessus l'arête de la salle 1. Le commentaire de `interdits` avait écrit
 * d'avance ce qui allait arriver — « une liste tenue à la main oublierait le
 * mécanisme ajouté la semaine suivante ».
 */
export function positionEpreuve(chambre, decl) {
  const [nx, nz] = ORIENTATIONS[decl.mur ?? 'nord'].normale;
  const { largeur, profondeur } = chambre.taille;
  const murEnX = nx === 0;
  const recul = (murEnX ? enMetres(profondeur) : enMetres(largeur)) / 2;
  return {
    x: murEnX ? enMetres(decl.long ?? 0) : nx * (recul - 0.09),
    // Hauteur du pied de l'obstacle. Zéro au sol ; la hauteur d'une mezzanine
    // quand il barre un passage en étage. Sans ce champ, un obstacle déclaré
    // là-haut se bâtissait au rez-de-chaussée et l'on passait par-dessous —
    // exactement le défaut qu'avait la porte surélevée de la salle 3.
    y: decl.hauteurPose ?? 0,
    z: murEnX ? nz * (recul - 0.09) : enMetres(decl.long ?? 0),
    rotation: Math.atan2(-nx, -nz),
    // Demi-largeur du dégagement à réserver. Un obstacle sur lequel on peine
    // pendant sept secondes a besoin qu'on puisse s'en approcher : la réserver
    // trop juste remettrait une caisse devant.
    demiLargeur: (decl.largeur ?? 1.6) / 2 + 0.45,
  };
}


/**
 * Où se pose un îlot, et quelle place il occupe.
 *
 * ─── Pourquoi une fonction, et pas trois listes ────────────────────────────
 *
 * Même raison que `positionEpreuve` juste au-dessus, et c'est la quatrième
 * fois que le projet l'apprend : trois modules ont besoin de cette position —
 * le mobilier qui le dessine, le semis qui doit cesser de faire pousser de
 * l'herbe à travers une table, et la physique qui doit l'empêcher d'être
 * traversé. Trois copies à la main, c'est trois occasions d'en oublier une, et
 * celle qu'on oublie ne se voit jamais tout de suite.
 *
 * Les coordonnées déclarées sont en MODULES, comme partout ailleurs dans une
 * chambre ; ce qui sort est en mètres, comme tout ce que lisent le rendu et la
 * physique.
 */
export function positionIlot(chambre, decl) {
  // ─── L'encombrement est RECTANGULAIRE, et c'est tout le sujet ─────────────
  //
  // Première version : un `rayon` déclaré à la main, et un carré de côté
  // 1,55 × rayon pour la collision. Une table de 1,80 m sur 0,78 réservait
  // ainsi un carré de 3,10 m — quatre fois sa surface réelle. Le balayage des
  // emplacements libres a rendu le verdict sans appel : ZÉRO place pour une
  // paillasse dans la serre, alors qu'il y a de quoi en poser deux.
  //
  // Un meuble n'est pas un disque. Une table est longue et étroite, et c'est
  // précisément ce qui permet d'en aligner deux dans un couloir où un carré
  // n'entrerait pas. On déclare donc ses vraies dimensions, et la rotation
  // les échange quand elle vaut un quart de tour.
  const [longueur, profondeur] = decl.taille ?? [1.0, 1.0];
  const quartDeTour = Math.abs(Math.abs(decl.rotation ?? 0) - Math.PI / 2) < 0.2;
  const demiX = (quartDeTour ? profondeur : longueur) / 2;
  const demiZ = (quartDeTour ? longueur : profondeur) / 2;
  return {
    x: enMetres(decl.x),
    z: enMetres(decl.z),
    demiX,
    demiZ,
    // Dégagement pour la verdure : l'empreinte plus une main. On ne fait pas
    // pousser d'herbe SOUS une table, mais on en laisse tout autour.
    rayon: Math.hypot(demiX, demiZ) + 0.2,
    hauteur: decl.hauteur ?? 1.0,
    rotation: decl.rotation ?? 0,
  };
}
