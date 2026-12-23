// formes.js — Donner à chaque objet la silhouette de ce qu'il EST (T-045).
//
// ─── Le défaut que ce module supprime ────────────────────────────────────────
//
// Tout objet ramassable était un CUBE. Une brique, un tournevis, un extincteur
// et une éponge avaient la même forme, distingués par leur seule taille et deux
// nuances de gris. Or les énigmes du jeu demandent exactement ceci :
//
//     « quelque chose de LOURD »          pour une plaque de pression
//     « quelque chose de MÉTALLIQUE et ALLONGÉ »  pour ponter un boîtier
//
// Le joueur devait donc s'approcher de chaque cube et lire l'étiquette pour
// savoir ce qu'il avait sous les yeux. L'énigme n'était pas difficile : elle
// était ILLISIBLE, ce qui n'est pas la même chose. Une énigme se résout en
// regardant ; celle-ci se résolvait en inventoriant.
//
// ─── Le principe, et pourquoi il est juste ───────────────────────────────────
//
// La base compte quatre cent huit objets : on ne peut pas les modeler à la
// main, et la caméra permet d'en invoquer n'importe lequel. Mais le vocabulaire
// de propriétés du jeu DÉCRIT DÉJÀ DES FORMES — `allonge`, `plat`, `mince`,
// `creux` ne sont pas des étiquettes abstraites, ce sont des descriptions
// géométriques. On en dérive donc la silhouette.
//
// Ce qui en découle vaut mieux qu'une économie de travail : ce que le joueur
// VOIT devient exactement ce sur quoi le jeu RAISONNE. Un objet qui a l'air
// allongé et métallique est allongé et métallique ; il pontera le boîtier. La
// silhouette cesse d'être une décoration pour devenir une preuve.
//
// Les objets que les salles contiennent vraiment gardent une silhouette écrite
// à la main : ce sont eux qui portent les énigmes, et une brique doit ressembler
// à une brique, pas à « un pavé lourd ».
//
// ─── Ce que ce module ne fait pas ────────────────────────────────────────────
//
// Il ne connaît pas three.js. Il renvoie une LISTE DE PIÈCES — des primitives,
// des dimensions, des teintes — et le bâtisseur en fait des maillages. Même
// raison que partout ailleurs : une décision de forme se teste, un maillage non.

/**
 * Teintes des objets, par matière.
 *
 * Hors de la palette du kit, et c'est délibéré. Le kit décrit l'ARCHITECTURE —
 * quinze matières, plafond tenu, chaque ajout doit en déloger une autre. Les
 * objets ramassables sont d'une autre nature : ils doivent se distinguer les uns
 * des autres au premier regard, ce qui est l'exigence inverse de celle d'un
 * décor cohérent.
 */
export const TEINTES = Object.freeze({
  pierre: 0x8d8578,
  brique: 0x9c4f39,
  metal: 0xb9bec2,
  metal_sombre: 0x6a7075,
  terre_cuite: 0xb06844,
  vegetal: 0x5c8a4a,
  tissu: 0xe3d46a,
  plastique: 0x4f6f86,
  securite: 0xc0392b,
  bois: 0x9a7043,
  papier: 0xe8e4d9,
  verre: 0x9fd3d8,
});

/**
 * Silhouettes écrites à la main, pour les objets dont dépendent les énigmes.
 *
 * Chaque pièce : `forme` (boite | cylindre | cone | sphere), `taille` en mètres,
 * `position` du centre par rapport au point de pose, et une teinte. L'origine
 * est AU SOL, ce qui rend les hauteurs lisibles à l'écriture — un objet posé
 * commence à zéro.
 */
export const SILHOUETTES = Object.freeze({
  brique: [
    { forme: 'boite', taille: [0.22, 0.11, 0.11], position: [0, 0.055, 0], teinte: 'brique' },
  ],
  caillou: [
    { forme: 'sphere', taille: [0.15, 0.11, 0.13], position: [0, 0.055, 0], teinte: 'pierre' },
  ],
  couteau: [
    { forme: 'boite', taille: [0.20, 0.012, 0.032], position: [0.05, 0.012, 0], teinte: 'metal' },
    { forme: 'boite', taille: [0.10, 0.026, 0.026], position: [-0.10, 0.014, 0], teinte: 'bois' },
  ],
  'éponge': [
    { forme: 'boite', taille: [0.14, 0.055, 0.09], position: [0, 0.028, 0], teinte: 'tissu' },
  ],
  tournevis: [
    // La tige d'abord : c'est ELLE qui ponte le boîtier, et c'est elle qu'on
    // doit reconnaître de loin. Un tournevis dont on ne voit que le manche ne
    // dit pas « conducteur et allongé ».
    { forme: 'cylindre', taille: [0.011, 0.17, 0.011], position: [0.085, 0.012, 0], teinte: 'metal', couche: true },
    { forme: 'cylindre', taille: [0.021, 0.10, 0.021], position: [-0.05, 0.012, 0], teinte: 'securite', couche: true },
  ],
  'pot de fleurs': [
    { forme: 'cone', taille: [0.105, 0.16, 0.105], position: [0, 0.08, 0], teinte: 'terre_cuite', tronque: 0.72 },
    { forme: 'sphere', taille: [0.13, 0.10, 0.13], position: [0, 0.20, 0], teinte: 'vegetal' },
  ],
  arrosoir: [
    { forme: 'cylindre', taille: [0.085, 0.17, 0.085], position: [0, 0.085, 0], teinte: 'plastique' },
    { forme: 'cylindre', taille: [0.016, 0.20, 0.016], position: [0.11, 0.15, 0], teinte: 'plastique', incline: 0.5 },
    { forme: 'boite', taille: [0.022, 0.09, 0.022], position: [-0.09, 0.19, 0], teinte: 'plastique' },
  ],
  extincteur: [
    { forme: 'cylindre', taille: [0.075, 0.30, 0.075], position: [0, 0.15, 0], teinte: 'securite' },
    { forme: 'cylindre', taille: [0.028, 0.07, 0.028], position: [0, 0.335, 0], teinte: 'metal_sombre' },
    { forme: 'boite', taille: [0.10, 0.02, 0.02], position: [0.05, 0.355, 0], teinte: 'metal_sombre' },
  ],
  // Une feuille d'aluminium, froissée. Quatre plaques très fines, décalées et
  // à des hauteurs légèrement différentes : les silhouettes ne savent pas
  // tourner une pièce, et c'est le décalage qui doit donner le froissé. Une
  // seule plaque bien plate se lirait comme un miroir — exactement ce que cet
  // objet N'EST PAS, puisque tout son intérêt est d'être un reflet médiocre.
  'papier aluminium': [
    { forme: 'boite', taille: [0.19, 0.009, 0.15], position: [0, 0.0045, 0], teinte: 'metal' },
    { forme: 'boite', taille: [0.13, 0.009, 0.11], position: [0.035, 0.013, -0.022], teinte: 'metal' },
    { forme: 'boite', taille: [0.09, 0.008, 0.14], position: [-0.046, 0.012, 0.018], teinte: 'metal' },
    { forme: 'boite', taille: [0.07, 0.008, 0.06], position: [0.012, 0.02, 0.038], teinte: 'metal' },
  ],
  // Une canette : un cylindre, un léger rétreint en haut, un opercule. Le
  // rétreint est ce qui la distingue d'une boîte de conserve — sans lui, le
  // joueur voit une conserve et ne pense pas « il y a du liquide dedans ».
  canette: [
    { forme: 'cylindre', taille: [0.066, 0.105, 0.066], position: [0, 0.055, 0], teinte: 'metal' },
    { forme: 'cylindre', taille: [0.054, 0.014, 0.054], position: [0, 0.114, 0], teinte: 'metal' },
    { forme: 'cylindre', taille: [0.058, 0.006, 0.058], position: [0, 0.123, 0], teinte: 'metal_sombre' },
  ],
  // Un bidon d'huile : corps trapu, bouchon décentré, poignée moulée. Il doit se
  // lire comme un contenant de LIQUIDE au premier coup d'œil — c'est tout
  // l'intérêt du leurre. S'il ne ressemblait pas à une solution, le refuser
  // n'apprendrait rien.
  huile: [
    { forme: 'boite', taille: [0.13, 0.2, 0.09], position: [0, 0.1, 0], teinte: 'plastique' },
    { forme: 'cylindre', taille: [0.042, 0.05, 0.042], position: [0.035, 0.222, 0], teinte: 'metal_sombre' },
    { forme: 'boite', taille: [0.022, 0.07, 0.055], position: [-0.072, 0.15, 0], teinte: 'plastique' },
    { forme: 'boite', taille: [0.1, 0.055, 0.004], position: [0, 0.1, 0.047], teinte: 'papier' },
  ],
  // Un trombone : un fil plat replié deux fois sur lui-même. Trois barres et
  // deux coudes suffisent — ce qu'on reconnaît d'un trombone, c'est sa boucle
  // allongée, pas le détail de sa courbure. Il est minuscule, et c'est voulu :
  // le joueur doit comprendre en le voyant que ce n'est pas un outil, c'est un
  // dépannage.
  trombone: [
    { forme: 'boite', taille: [0.009, 0.009, 0.052], position: [0, 0.0045, 0], teinte: 'metal' },
    { forme: 'boite', taille: [0.009, 0.009, 0.042], position: [0.011, 0.0045, 0.004], teinte: 'metal' },
    { forme: 'boite', taille: [0.031, 0.009, 0.009], position: [0.005, 0.0045, -0.025], teinte: 'metal' },
    { forme: 'boite', taille: [0.022, 0.009, 0.009], position: [0.006, 0.0045, 0.020], teinte: 'metal' },
  ],
  // Une chaîne ne se dessine pas maillon par maillon — trente maillons pour un
  // objet qu'on regarde deux secondes, c'est payer une géométrie qu'on ne verra
  // jamais. Ce qu'il faut rendre, c'est la SILHOUETTE : un tas lové, bas, large,
  // et qui s'affaisse. Trois boucles décalées suffisent à le dire, et l'œil
  // complète le reste parce qu'il sait déjà à quoi ressemble une chaîne par
  // terre.
  'chaîne': [
    { forme: 'tore', taille: [0.21, 0.05, 0.21], position: [0, 0.025, 0], teinte: 'metal_sombre' },
    { forme: 'tore', taille: [0.17, 0.046, 0.17], position: [0.028, 0.052, 0.018], teinte: 'metal_sombre' },
    { forme: 'tore', taille: [0.13, 0.042, 0.13], position: [-0.022, 0.076, -0.015], teinte: 'metal_sombre' },
  ],
  'téléphone': [
    { forme: 'boite', taille: [0.072, 0.008, 0.146], position: [0, 0.004, 0], teinte: 'metal_sombre' },
    { forme: 'boite', taille: [0.062, 0.002, 0.132], position: [0, 0.009, 0], teinte: 'verre' },
  ],
});

/** Dimension maximale d'un objet dérivé, en mètres : il se tient à une main. */
const GABARIT_MAX = 0.34;

/**
 * Teinte déduite des propriétés, quand l'objet n'a pas de silhouette écrite.
 *
 * L'ordre compte : on cherche la propriété la plus PARLANTE d'abord. Un objet
 * conducteur et léger est d'abord du métal ; le déclarer « léger » avant
 * « conducteur » donnerait un tournevis en tissu.
 */
function teintePour(proprietes) {
  const a = (p) => proprietes.includes(p);
  if (a('conducteur') || a('magnetique')) return 'metal';
  if (a('porte_texte') && a('plat')) return 'papier';
  if (a('souple') || a('absorbant')) return 'tissu';
  if (a('contient_liquide') || a('creux')) return 'plastique';
  if (a('lourd')) return 'pierre';
  if (a('inflammable')) return 'bois';
  return 'plastique';
}

/**
 * Silhouette dérivée des propriétés.
 *
 * Quatre formes, et chacune répond à une question que le joueur se pose :
 *
 *   allongé + mince   une TIGE      → ça ponte, ça fait levier
 *   plat              une PLAQUE    → ça glisse sous, ça couvre
 *   creux             un POT ouvert → ça contient
 *   sinon             un BLOC       → ça pèse, ou ça ne fait rien de spécial
 *
 * Ce ne sont pas quatre variantes décoratives : ce sont les quatre familles
 * d'usages du jeu. Reconnaître la forme, c'est reconnaître l'usage.
 */
function derivee(proprietes) {
  const a = (p) => proprietes.includes(p);
  const teinte = teintePour(proprietes);
  const echelle = a('lourd') ? 1 : 0.82;

  if (a('allonge') && (a('mince') || a('rigide'))) {
    const longueur = Math.min(GABARIT_MAX, 0.26 * echelle * 1.3);
    return [{
      forme: 'cylindre',
      taille: [0.018 * echelle, longueur, 0.018 * echelle],
      position: [0, 0.018, 0],
      teinte,
      couche: true,
    }];
  }
  if (a('plat')) {
    return [{
      forme: 'boite',
      taille: [0.20 * echelle, 0.022, 0.14 * echelle],
      position: [0, 0.011, 0],
      teinte,
    }];
  }
  if (a('creux')) {
    return [{
      forme: 'cylindre',
      taille: [0.075 * echelle, 0.16 * echelle, 0.075 * echelle],
      position: [0, 0.08 * echelle, 0],
      teinte,
    }];
  }
  return [{
    forme: 'boite',
    taille: [0.17 * echelle, 0.12 * echelle, 0.13 * echelle],
    position: [0, 0.06 * echelle, 0],
    teinte,
  }];
}

/**
 * Silhouette d'un objet : ses pièces, prêtes à devenir des maillages.
 *
 * @param {string} nom
 * @param {string[]} proprietes
 * @returns {{forme:string,taille:number[],position:number[],teinte:string}[]}
 */
export function formeDe(nom, proprietes = []) {
  return SILHOUETTES[nom] ?? derivee(proprietes);
}

/**
 * Encombrement d'une silhouette : largeur, hauteur, profondeur en mètres.
 *
 * Dérivé des pièces réellement posées, jamais déclaré à part. C'est ce qui
 * donne au corps physique son gabarit, et deux calculs parallèles pour la même
 * forme finissent toujours par diverger — un objet qu'on voit large et qu'on
 * traverse, ou l'inverse.
 */
export function encombrement(pieces) {
  let maxX = 0; let maxY = 0; let maxZ = 0;
  for (const piece of pieces) {
    const [tx, ty, tz] = piece.taille;
    const [px, py, pz] = piece.position;
    // Une pièce couchée tourne autour de Z : sa longueur part sur X.
    const dx = piece.couche ? ty : tx;
    const dy = piece.couche ? tx : ty;
    maxX = Math.max(maxX, Math.abs(px) + dx / 2);
    maxY = Math.max(maxY, py + dy / 2);
    maxZ = Math.max(maxZ, Math.abs(pz) + tz / 2);
  }
  return { largeur: maxX * 2, hauteur: maxY, profondeur: maxZ * 2 };
}
