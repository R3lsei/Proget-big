// kit.js — Pièces modulaires du complexe NOVA-7.
//
// Un vocabulaire restreint de modules réutilisés partout, à la manière de Portal.
// Ce n'est pas qu'un choix esthétique : un kit répétitif est exactement ce que la
// fusion de géométries sait exploiter. Vingt chambres bâties avec dix pièces
// coûtent moins cher qu'une chambre modelée à la main.
//
// Voir docs/ART_DIRECTION.md pour les intentions. Ce fichier n'en est que la
// traduction ; s'il s'en écarte, c'est le document qui tranche.
//
// ─── Ce que le module ne fait pas ────────────────────────────────────────────
// Il ne connaît ni le gameplay, ni les énigmes, ni la caméra. Il fabrique des
// pièces. L'assemblage d'une chambre et la preuve qu'elle est franchissable
// appartiennent à `gameplay/`.

import * as THREE from 'three';
import { motifCarrelage, motifPanneau, motifRayures, cartesDe } from './matieres.js';

/** Pas de la grille, en mètres. Toute dimension en est un multiple. */
export const MODULE = 1.2;

/** Hauteur standard d'une chambre, en modules. */
export const HAUTEUR_CHAMBRE = 3;

/** Épaisseur des cloisons. Assez pour que la tranche se voie à l'œil. */
const EPAISSEUR = 0.12;

/** Creux du joint entre deux panneaux. C'est lui qui donne l'échelle. */
const JOINT = 0.02;

/**
 * États du lieu. Le décor bascule du cultivé au subi à mesure qu'on progresse.
 * @typedef {'soigne'|'envahi'} Etat
 */
export const ETATS = Object.freeze(['soigne', 'envahi']);

/**
 * Palette, en trois familles et pas une de plus : panneau, structure, vivant.
 *
 * Les matériaux sont créés UNE fois et partagés par toutes les pièces. Deux
 * matériaux identiques mais distincts empêchent la fusion des géométries et
 * doublent les appels de dessin — c'est le défaut B-003 déjà corrigé une fois,
 * et la mémoire du projet doit rester dans le code, pas dans nos têtes.
 */
function creerMateriaux() {
  const panneau = (couleur, rugosite) => new THREE.MeshStandardMaterial({
    color: couleur, roughness: rugosite, metalness: 0.02, envMapIntensity: 0.35,
  });

  // Motifs calculés une seule fois pour toute la partie. Deux cent cinquante-six
  // pixels de côté suffisent : ces surfaces sont vues de loin autant que de
  // près, et la répétition règle le détail mieux que la résolution.
  // UN seul carreau par texture. La géométrie porte déjà les carreaux — chaque
  // dalle est un maillage distinct, avec ses UV de 0 à 1 — si bien qu'une
  // texture à quatre carreaux par côté en dessinait seize sur CHAQUE dalle
  // réelle. Le sol se retrouvait quadrillé deux fois, à deux échelles. La
  // texture n'apporte donc que la salissure et le relief ; le découpage reste
  // affaire de géométrie.
  const carrelagePropre = cartesDe(motifCarrelage({ carreaux: 1, salete: 0.35, graine: 3 }), 1);
  const carrelageSale = cartesDe(
    motifCarrelage({ carreaux: 1, salete: 0.95, graine: 7, teinte: [206, 205, 196] }), 1);
  const panneauPropre = cartesDe(motifPanneau({ salete: 0.3, graine: 9 }), 1);
  const panneauUse = cartesDe(
    motifPanneau({ salete: 0.95, graine: 13, teinte: [211, 210, 201] }), 1);
  return Object.freeze({
    panneau_propre: new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: 0.55, metalness: 0.02, envMapIntensity: 0.35,
      ...panneauPropre,
    }),
    panneau_use: new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: 0.85, metalness: 0.02, envMapIntensity: 0.3,
      ...panneauUse,
    }),
    joint: panneau(0x9aa3a8, 0.9),
    // Parement de fosse : du béton brut, jamais du carrelage. Une fosse
    // technique carrelée se lirait comme une pièce en dessous, donc comme un
    // endroit où l'on pourrait descendre — exactement ce qu'il ne faut pas
    // suggérer d'un trou dont on ne remonte pas.
    // La RÉPÉTITION n'est pas un réglage de finition : c'est elle qui donne son
    // échelle à une surface. À trois répétitions sur les douze mètres d'une
    // fosse, chaque panneau faisait quatre mètres de large, et le fond du trou
    // se lisait comme une caisse posée dedans — on a cherché quel meuble
    // flottait au-dessus du vide avant de comprendre qu'il n'y avait aucun
    // meuble. Un motif à la mauvaise échelle ne paraît pas « mal texturé » : il
    // paraît être un autre objet.
    fosse: new THREE.MeshStandardMaterial({
      color: 0x6e6a63, roughness: 1, metalness: 0, envMapIntensity: 0.18,
      side: THREE.BackSide,
      // Une émissive minuscule, et elle n'est pas décorative. Aucune lumière
      // n'atteint le fond d'une fosse : les parois rendaient donc un noir
      // absolu, sur lequel tout objet sombre placé DERRIÈRE se découpait en
      // silhouette et paraissait flotter dans le trou. On a cherché longtemps
      // quel meuble était mal posé — il n'y en avait aucun, c'était un coffre
      // contre le mur du fond que le vide avalait. Un noir pur ne donne aucune
      // profondeur : il supprime le plan sur lequel l'œil se repère.
      emissive: 0x24211d, emissiveIntensity: 1,
      ...cartesDe(motifPanneau({ salete: 1, graine: 23, teinte: [150, 146, 138] }), 11),
    }),
    // Quatorze répétitions sur un rail de douze mètres : des bandes de
    // quatre-vingt-cinq centimètres. À six, elles faisaient deux mètres et ne
    // ressemblaient plus à rien de connu ; à vingt-quatre, le filtrage les
    // moyennait en un aplat orange dès trois mètres de recul — un marquage
    // trop fin cesse d'être un marquage aussi sûrement qu'un marquage trop
    // grossier.
    marquage_danger: new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: 0.7, metalness: 0.02, envMapIntensity: 0.4,
      ...cartesDe(motifRayures({ graine: 41 }), 14),
    }),
    structure: new THREE.MeshStandardMaterial({
      color: 0x2f3538, roughness: 0.45, metalness: 0.85, envMapIntensity: 0.6,
    }),
    // Ossature de verrière : CLAIRE, comme celle de toute serre réelle. En métal
    // sombre, les meneaux vus en enfilade — c'est-à-dire dès qu'on lève les yeux
    // — fusionnaient en une masse noire qui bouchait le ciel. Le défaut ne
    // venait d'aucun réglage de lumière : une résille sombre vue par la tranche
    // est un mur, quelle que soit la scène derrière.
    ossature: new THREE.MeshStandardMaterial({
      color: 0xd8dedf, roughness: 0.4, metalness: 0.3, envMapIntensity: 0.9,
    }),
    sol_beton: panneau(0x8f8b81, 0.95),
    // Verre ORANGÉ : c'est lui la frontière du jeu. Dehors la tempête, dedans le
    // laboratoire — et la seule chose qui sépare les deux est cette teinte. Un
    // verre neutre laisserait le désert entrer tel quel dans l'image et il n'y
    // aurait plus de dedans du tout.
    verre: new THREE.MeshStandardMaterial({
      color: 0xe89a52, roughness: 0.08, metalness: 0, transparent: true,
      opacity: 0.16, envMapIntensity: 1.2, side: THREE.DoubleSide,
      // Le verre ne s'éteint jamais complètement. Sa sous-face ne reçoit aucune
      // lumière directe — le soleil est au-dessus — et une vitre parfaitement
      // noire par en dessous n'existe pas : une vraie vitre diffuse dans son
      // épaisseur. Sans ce minimum, la toiture formait une masse sombre au
      // milieu du ciel, et c'était bien le verre, pas une géométrie parasite.
      emissive: 0xe89a52, emissiveIntensity: 0.18,
    }),
    // Carrelage du laboratoire : peu rugueux, donc il REND l'environnement.
    // C'est ce reflet qui fait entrer l'orange du dehors sur le sol blanc, et
    // qui lie les deux moitiés de l'image sans rien peindre.
    // La COULEUR passe à blanc : c'est la carte qui porte désormais la teinte.
    // La laisser colorée multiplierait la carte par elle-même et assombrirait
    // tout d'un cran — l'erreur la plus discrète en posant une texture.
    sol_poli: new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: 1, metalness: 0.05, envMapIntensity: 1.6,
      ...carrelagePropre,
    }),
    // Le même carrelage, mais plus personne ne le lave : terne, mat, sans
    // reflet. C'est l'entretien qui distingue les deux états, pas la matière.
    sol_terni: new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: 1, metalness: 0.02, envMapIntensity: 0.5,
      ...carrelageSale,
    }),
    joint_sol: new THREE.MeshStandardMaterial({
      color: 0xaeb6b8, roughness: 0.5, metalness: 0.05, envMapIntensity: 0.8,
    }),
    // Découpe binaire, jamais de fondu : le fondu impose un tri par profondeur
    // et interdit la fusion. Voir ART_DIRECTION §6.
    feuillage: new THREE.MeshStandardMaterial({
      color: 0x4f7f42, roughness: 0.8, metalness: 0, side: THREE.DoubleSide,
      alphaTest: 0.5,
    }),
    mousse: panneau(0x5d7a4a, 1),
    terre: panneau(0x4a3b2e, 1),
  });
}

/**
 * Intensité des voyants. Au-delà de 1 volontairement.
 *
 * Une couleur d'écran plafonne à 1, et la floraison ne saisit que ce qui
 * dépasse son seuil : un voyant à 1,0 ne rayonnerait donc pas plus qu'un mur
 * blanc, qui est la plus grande surface de la scène. C'est en sortant de
 * l'intervalle affichable qu'une source devient une SOURCE — le rendu à plage
 * dynamique étendue n'est pas un effet, c'est ce qui distingue une lampe d'un
 * carré peint en jaune.
 */
export const INTENSITE_SIGNAL = 2.2;

const SIGNAL_ACTIF = 0x44dd88;
const SIGNAL_INACTIF = 0xff5533;

/**
 * Teinte d'attente du capteur fragile : bleu pâle, et non le rouge des autres.
 *
 * La couleur porte ici une information de RÈGLE, pas d'état. Rouge et vert
 * disent « pas encore / c'est bon » ; le bleu dit « celui-ci ne demande pas la
 * même chose ». Deux plaques au repos côte à côte, l'une rouge et l'autre
 * bleue, posent la question avant qu'on ait rien essayé.
 */
const SIGNAL_FRAGILE = 0x4ab8e0;

/**
 * Couleur d'un voyant selon son état, en valeurs non bornées.
 *
 * Le capteur fragile rayonne MOINS fort au repos, et pour une raison de
 * lisibilité et non de goût : sa vitre laisse voir le témoin ENTIER là où la
 * plaque de charge n'en montre qu'une bordure de quelques centimètres. À
 * intensité égale, la même valeur produit donc une dalle lumineuse d'un côté et
 * un liseré de l'autre — c'est la surface qui change, pas le réglage. Le défaut
 * est exactement celui du témoin d'un mètre de côté qui faisait rougir les
 * bornes voisines, B-030, sous une autre forme.
 */
export function couleurSignal(actif, fragile = false) {
  const teinte = actif ? SIGNAL_ACTIF : (fragile ? SIGNAL_FRAGILE : SIGNAL_INACTIF);
  const intensite = (fragile && !actif) ? INTENSITE_SIGNAL * 0.34 : INTENSITE_SIGNAL;
  return new THREE.Color(teinte).multiplyScalar(intensite);
}

let materiauxPartages = null;

/** Palette partagée. Une seule instance par exécution, volontairement. */
export function materiaux() {
  if (!materiauxPartages) materiauxPartages = creerMateriaux();
  return materiauxPartages;
}

/** Convertit des modules en mètres. */
export const enMetres = (modules) => modules * MODULE;

/** Le nombre est-il aligné sur la grille ? */
export function surGrille(metres, tolerance = 1e-9) {
  return Math.abs(metres / MODULE - Math.round(metres / MODULE)) < tolerance;
}

/** Matériau de panneau correspondant à l'état du lieu. */
function materiauPanneau(etat) {
  const m = materiaux();
  return etat === 'envahi' ? m.panneau_use : m.panneau_propre;
}

/**
 * Cloison faite de panneaux jointifs.
 *
 * Les joints sont des creux réels, pas une texture : ils accrochent la lumière
 * rasante des verrières et donnent au mur son échelle. Un mur lisse est
 * exactement ce qui faisait paraître la version précédente une maquette.
 */
/**
 * Un lot de pièces identiques en UN SEUL appel de dessin.
 *
 * ─── Pourquoi c'était le plus gros gâchis du jeu ───────────────────────────
 *
 * Les murs d'une salle sont faits de panneaux : une cloison de 14 modules sur
 * 3 en compte 42, et ils partagent tous la MÊME géométrie et le MÊME matériau.
 * Ils étaient pourtant 42 maillages distincts, donc 42 appels de dessin — et
 * en comptant les trois cloisons, le plafond et les dalles, la halle de
 * maintenance en dépensait environ CENT CINQUANTE pour mille cinq cents
 * triangles. Mille cinq cents : une poignée de secondes de calcul pour une
 * carte graphique, étalée sur cent cinquante changements d'état.
 *
 * Le coût d'une image ne se compte pas en triangles mais en appels, et c'est
 * exactement le piège : la scène paraissait légère (148 000 triangles, rien du
 * tout) pendant que le processeur passait son temps à préparer des dessins de
 * douze triangles.
 *
 * Un `InstancedMesh` les rend tous d'un coup. Les décalages et les rotations
 * de panneau — ce qui raconte l'abandon — tiennent dans la matrice de chaque
 * instance : on ne perd rien de ce qui se voit.
 */
export function lotInstancie(nom, geometrie, matiere, poses) {
  const maille = new THREE.InstancedMesh(geometrie, matiere, poses.length);
  maille.name = nom;
  const matrice = new THREE.Matrix4();
  const quartier = new THREE.Quaternion();
  const point = new THREE.Vector3();
  const euler = new THREE.Euler();
  const unite = new THREE.Vector3(1, 1, 1);
  poses.forEach((pose, i) => {
    point.set(pose.x, pose.y, pose.z);
    euler.set(pose.rx ?? 0, pose.ry ?? 0, pose.rz ?? 0);
    quartier.setFromEuler(euler);
    matrice.compose(point, quartier, unite);
    maille.setMatrixAt(i, matrice);
  });
  maille.instanceMatrix.needsUpdate = true;
  maille.castShadow = true;
  maille.receiveShadow = true;
  return maille;
}

export function mur({ largeur = 4, hauteur = HAUTEUR_CHAMBRE, etat = 'soigne' } = {}) {
  const groupe = new THREE.Group();
  groupe.name = `mur_${largeur}x${hauteur}_${etat}`;
  const m = materiaux();
  const matiere = materiauPanneau(etat);

  const geometriePanneau = new THREE.BoxGeometry(
    MODULE - JOINT * 2, MODULE - JOINT * 2, EPAISSEUR);

  const poses = [];
  for (let colonne = 0; colonne < largeur; colonne++) {
    for (let rangee = 0; rangee < hauteur; rangee++) {
      // Un panneau déboîté par endroits raconte l'abandon mieux qu'une tache.
      // Le déboîtement passe dans la matrice d'instance : il ne coûte rien de
      // plus qu'un panneau droit, et il se voit exactement pareil.
      const deboite = etat === 'envahi' && (colonne * 7 + rangee * 3) % 11 === 0;
      poses.push({
        x: (colonne - (largeur - 1) / 2) * MODULE,
        y: (rangee + 0.5) * MODULE,
        z: deboite ? 0.03 : 0,
        rz: deboite ? 0.012 : 0,
      });
    }
  }
  groupe.add(lotInstancie(`panneaux_${largeur}x${hauteur}`, geometriePanneau, matiere, poses));

  // Fond de joint : c'est lui qu'on voit dans les creux.
  const fond = new THREE.Mesh(
    new THREE.BoxGeometry(largeur * MODULE, hauteur * MODULE, EPAISSEUR * 0.5),
    m.joint);
  fond.position.set(0, (hauteur * MODULE) / 2, -EPAISSEUR * 0.4);
  fond.receiveShadow = true;
  groupe.add(fond);

  return groupe;
}

/**
 * Sol carrelé, poli, à joints creux.
 *
 * Le sol n'était qu'une dalle d'une seule couleur mate. Or c'est la plus grande
 * surface visible du jeu : tant qu'elle ne renvoie rien, la salle reste une
 * maquette quelle que soit la qualité du reste. Poli, il rend l'environnement —
 * et fait donc entrer l'orange de la tempête sur le blanc du laboratoire, ce
 * qui lie les deux moitiés de l'image sans qu'on ait rien à peindre.
 *
 * Le carrelage est fait de vraies dalles séparées par des creux, comme les
 * murs. Une texture de damier aurait été moins chère, mais un joint creux
 * accroche la lumière rasante des verrières : c'est en relief qu'il donne
 * l'échelle, pas en dessin.
 */
export function sol({ largeur = 4, profondeur = 4, etat = 'soigne' } = {}) {
  const m = materiaux();
  const groupe = new THREE.Group();
  groupe.name = `sol_${largeur}x${profondeur}_${etat}`;

  // Fond de joint : c'est lui qu'on aperçoit entre les carreaux.
  const fond = new THREE.Mesh(
    new THREE.BoxGeometry(largeur * MODULE, EPAISSEUR, profondeur * MODULE),
    etat === 'envahi' ? m.sol_beton : m.joint_sol);
  fond.position.y = -EPAISSEUR / 2;
  fond.receiveShadow = true;
  groupe.add(fond);

  // Une zone envahie garde son CARRELAGE — c'est le même bâtiment. Elle l'a
  // seulement laissé se salir : plus terne, plus mat, moins de reflet. La
  // première version renvoyait du béton nu, et la serre se retrouvait sans
  // sol carrelé du tout alors que les références en montrent partout. L'état
  // d'un lieu se lit à son ENTRETIEN, pas à son changement de nature.

  // Les carreaux ne sont pas alignés sur la grille des modules : deux carreaux
  // par module. Un carreau de 1,2 m se lirait comme une dalle de béton, pas
  // comme du carrelage de laboratoire.
  const pas = MODULE / 2;
  const carreau = new THREE.BoxGeometry(pas - JOINT * 2, 0.02, pas - JOINT * 2);
  const colonnes = Math.round(largeur * 2);
  const rangees = Math.round(profondeur * 2);
  const carrelage = new THREE.InstancedMesh(
    carreau, etat === 'envahi' ? m.sol_terni : m.sol_poli, colonnes * rangees);
  carrelage.receiveShadow = true;

  const pose = new THREE.Object3D();
  let index = 0;
  for (let c = 0; c < colonnes; c++) {
    for (let r = 0; r < rangees; r++) {
      pose.position.set(
        (c - (colonnes - 1) / 2) * pas, 0.001, (r - (rangees - 1) / 2) * pas);
      pose.updateMatrix();
      carrelage.setMatrixAt(index++, pose.matrix);
    }
  }
  carrelage.instanceMatrix.needsUpdate = true;
  groupe.add(carrelage);
  return groupe;
}

/**
 * Verrière : la source de lumière principale du jeu.
 *
 * Un cadre métallique et du verre. C'est par là que passe le soleil, donc les
 * ombres portées — et c'est ce qui justifie que des plantes poussent à
 * l'intérieur d'un complexe fermé.
 */
export function verriere({ largeur = 4, profondeur = 4 } = {}) {
  const groupe = new THREE.Group();
  groupe.name = `verriere_${largeur}x${profondeur}`;
  const m = materiaux();

  // Une NAPPE, pas une boîte. Une boîte de verre présente deux surfaces à
  // traverser : le ciel était teinté deux fois et s'assombrissait d'autant.
  // Une vitre de toiture se regarde par en dessous, jamais par la tranche.
  const vitrage = new THREE.Mesh(
    new THREE.PlaneGeometry(largeur * MODULE, profondeur * MODULE), m.verre);
  vitrage.rotation.x = -Math.PI / 2;
  groupe.add(vitrage);

  // Les meneaux découpent la lumière : c'est ce quadrillage projeté au sol qui
  // donne au lieu sa profondeur, bien plus qu'une texture de mur.
  const geometrieMeneau = new THREE.BoxGeometry(0.07, 0.09, profondeur * MODULE);
  for (let i = 0; i <= largeur; i++) {
    const meneau = new THREE.Mesh(geometrieMeneau, m.ossature);
    meneau.position.x = (i - largeur / 2) * MODULE;
    meneau.castShadow = true;
    groupe.add(meneau);
  }
  return groupe;
}

/**
 * Verrière en arc : le côté vitré de la serre.
 *
 * Un quart de cylindre qui part du sol, se redresse et rejoint la toiture. La
 * salle cessait d'être une boîte au moment précis où l'on ajoutait cette
 * courbe : quatre murs droits et un plafond plat se lisent comme un couloir,
 * quel que soit le soin porté aux matières. Une paroi courbe dit « serre »
 * avant qu'on ait nommé quoi que ce soit.
 *
 * Facettée, et non lisse. D'abord parce que c'est ainsi que se construit une
 * vraie verrière — des panneaux plats sur une ossature cintrée. Ensuite parce
 * que chaque facette prend la lumière sous un angle légèrement différent : la
 * courbe se lit alors dans le dégradé des reflets, ce qu'une surface lisse à ce
 * niveau de détail ne donnerait pas.
 *
 * @param {object} options
 * @param {number} options.largeur   étendue le long du mur, en modules
 * @param {number} options.rayon     rayon de l'arc, en mètres
 * @param {number} options.segments  nombre de facettes sur le quart de tour
 */
export function verriereArc({ largeur = 8, rayon = HAUTEUR_CHAMBRE * MODULE, segments = 10 } = {}) {
  const groupe = new THREE.Group();
  groupe.name = `verriere_arc_${largeur}`;
  const m = materiaux();

  const longueur = largeur * MODULE;
  const pas = (Math.PI / 2) / segments;
  // Corde d'une facette : la largeur réelle du panneau plat qui sous-tend
  // l'angle. La calculer évite les fentes entre panneaux, qu'une largeur
  // approchée laisserait apparaître comme des rais de lumière.
  const corde = 2 * rayon * Math.sin(pas / 2);

  const panneau = new THREE.BoxGeometry(longueur, corde, 0.04);
  const vitrage = new THREE.InstancedMesh(panneau, m.verre, segments);
  const meneauArc = new THREE.BoxGeometry(longueur, 0.045, 0.10);
  const meneaux = new THREE.InstancedMesh(meneauArc, m.ossature, segments + 1);
  meneaux.castShadow = true;

  const pose = new THREE.Object3D();
  for (let i = 0; i < segments; i++) {
    const angle = (i + 0.5) * pas;
    pose.position.set(0, rayon * Math.sin(angle), rayon * Math.cos(angle));
    pose.rotation.set(-angle, 0, 0);
    pose.updateMatrix();
    vitrage.setMatrixAt(i, pose.matrix);
  }
  for (let i = 0; i <= segments; i++) {
    const angle = i * pas;
    pose.position.set(0, rayon * Math.sin(angle), rayon * Math.cos(angle));
    pose.rotation.set(-angle, 0, 0);
    pose.updateMatrix();
    meneaux.setMatrixAt(i, pose.matrix);
  }
  vitrage.instanceMatrix.needsUpdate = true;
  meneaux.instanceMatrix.needsUpdate = true;
  groupe.add(vitrage, meneaux);

  // Montants verticaux, un par module : ils découpent la lumière sur toute la
  // hauteur de l'arc, et c'est ce quadrillage projeté au sol qui donne au lieu
  // sa profondeur — bien plus qu'une texture de mur.
  const points = [];
  for (let i = 0; i <= segments; i++) {
    points.push(new THREE.Vector3(0, rayon * Math.sin(i * pas), rayon * Math.cos(i * pas)));
  }
  const nervure = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), segments * 2, 0.022, 5, false);
  // Un montant tous les deux modules : à chaque module, l'ossature masquait le
  // dehors qu'elle est censée encadrer.
  for (let c = 0; c <= largeur; c += 2) {
    const montant = new THREE.Mesh(nervure, m.ossature);
    montant.position.x = (c - largeur / 2) * MODULE;
    montant.castShadow = true;
    groupe.add(montant);
  }
  return groupe;
}

/**
 * Plaque de mousse : la première chose qui repousse dans un lieu abandonné.
 *
 * Le lot de modèles n'en contient pas, et c'est la seule espèce qui manquait
 * vraiment. La mousse ne se dresse pas, elle ÉPOUSE — un modèle importé aurait
 * de toute façon dû être aplati jusqu'à n'être plus qu'une tache. Autant la
 * produire directement, d'autant qu'une tache irrégulière est exactement ce
 * qu'un polygone à rayon variable sait faire.
 *
 * Renvoie une géométrie, pas un maillage : elle rejoint le catalogue des
 * espèces et se plante par instanciation comme les modèles chargés.
 */
export function geometrieMousse({ rayon = 0.45, cotes = 11, graine = 1 } = {}) {
  let etat = (graine * 2654435761) >>> 0;
  const suivant = () => {
    etat = (etat * 1664525 + 1013904223) >>> 0;
    return etat / 4294967296;
  };

  const sommets = [0, 0, 0];
  const index = [];
  // Rayon irrégulier : un disque parfait se lit comme une pastille collée.
  for (let i = 0; i < cotes; i++) {
    const angle = (i / cotes) * Math.PI * 2;
    const r = rayon * (0.55 + suivant() * 0.45);
    // Un léger bombement au centre : la mousse s'épaissit là où elle est vieille.
    sommets.push(Math.cos(angle) * r, suivant() * 0.012, Math.sin(angle) * r);
    index.push(0, 1 + i, 1 + ((i + 1) % cotes));
  }
  const geometrie = new THREE.BufferGeometry();
  geometrie.setAttribute('position', new THREE.Float32BufferAttribute(sommets, 3));
  geometrie.setIndex(index);
  geometrie.computeVertexNormals();
  return geometrie;
}

/**
 * Paroi vitrée courbe : le mur qui ouvre sur le dehors.
 *
 * VERTICALE, et courbée en plan — pas une voûte au-dessus de la tête. La
 * première version faisait arche par-dessus la pièce ; les références montrent
 * une baie qui enveloppe le regard à hauteur d'homme, sous un plafond plat. La
 * différence n'est pas décorative : une voûte se lit comme une serre horticole,
 * une baie courbe se lit comme un poste d'observation. C'est un laboratoire.
 *
 * Elle bombe vers le DEHORS, de `fleche` mètres. Vue de l'intérieur elle est
 * donc concave, et c'est cette concavité qui donne la sensation d'être au bord
 * du monde. Le plancher qui la porte est ajouté par `plan.js`, qui sert aussi
 * le semis — l'herbe pourra ainsi pousser le long de la vitre.
 *
 * @param {object} options
 * @param {number} options.largeur  étendue du mur, en modules
 * @param {number} options.fleche   bombement vers l'extérieur, en mètres
 */
export function paroiCourbe({
  largeur = 8, hauteur = HAUTEUR_CHAMBRE, fleche = 1.2, segments = 9,
} = {}) {
  const groupe = new THREE.Group();
  groupe.name = `paroi_courbe_${largeur}`;
  const m = materiaux();

  const corde = largeur * MODULE;
  const haut = hauteur * MODULE;
  // Rayon d'un arc de corde `corde` et de flèche `fleche`. Calculé, jamais
  // choisi : un rayon écrit à la main ne passerait pas par les deux extrémités
  // du mur, et la baie laisserait une fente à chaque angle de la pièce.
  const rayon = (corde * corde / 4 + fleche * fleche) / (2 * fleche);
  const centre = fleche - rayon;          // sur l'axe sortant, en local
  const demiAngle = Math.asin(corde / (2 * rayon));
  const pas = (demiAngle * 2) / segments;

  const surArc = (angle) => new THREE.Vector3(
    rayon * Math.sin(angle), 0, centre + rayon * Math.cos(angle));

  // Panneaux plats tangents à l'arc. Facettés, comme toute verrière réelle :
  // c'est le dégradé des reflets d'une facette à l'autre qui donne la courbe.
  const largeurPanneau = 2 * rayon * Math.sin(pas / 2);
  const vitrage = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(largeurPanneau, haut), m.verre, segments);
  const montants = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.07, haut, 0.12), m.ossature, segments + 1);
  montants.castShadow = true;

  const pose = new THREE.Object3D();
  for (let i = 0; i < segments; i++) {
    const angle = -demiAngle + (i + 0.5) * pas;
    const point = surArc(angle);
    pose.position.set(point.x, haut / 2, point.z);
    pose.rotation.set(0, angle, 0);
    pose.updateMatrix();
    vitrage.setMatrixAt(i, pose.matrix);
  }
  for (let i = 0; i <= segments; i++) {
    const angle = -demiAngle + i * pas;
    const point = surArc(angle);
    pose.position.set(point.x, haut / 2, point.z);
    pose.rotation.set(0, angle, 0);
    pose.updateMatrix();
    montants.setMatrixAt(i, pose.matrix);
  }
  vitrage.instanceMatrix.needsUpdate = true;
  montants.instanceMatrix.needsUpdate = true;
  groupe.add(vitrage, montants);

  // Allège au sol et bandeau en tête : sans eux, le verre semble flotter, et
  // c'est cette allège que les références montrent envahie par l'herbe.
  for (const [y, epaisseur] of [[0.09, 0.18], [haut - 0.09, 0.18]]) {
    const bande = new THREE.InstancedMesh(
      new THREE.BoxGeometry(largeurPanneau + 0.02, epaisseur, 0.16),
      y < 1 ? materiauPanneau('soigne') : m.ossature, segments);
    bande.castShadow = true;
    bande.receiveShadow = true;
    for (let i = 0; i < segments; i++) {
      const angle = -demiAngle + (i + 0.5) * pas;
      const point = surArc(angle);
      pose.position.set(point.x, y, point.z);
      pose.rotation.set(0, angle, 0);
      pose.updateMatrix();
      bande.setMatrixAt(i, pose.matrix);
    }
    bande.instanceMatrix.needsUpdate = true;
    groupe.add(bande);
  }

  // Boîtes de collision : une par facette, suivant l'arc. Un seul mur droit
  // laisserait le joueur traverser la vitre aux extrémités, là où l'arc s'en
  // écarte le plus.
  groupe.userData.colliders = [];
  for (let i = 0; i < segments; i++) {
    const angle = -demiAngle + (i + 0.5) * pas;
    const point = surArc(angle);
    groupe.userData.colliders.push({
      x: point.x, z: point.z, angle,
      largeur: largeurPanneau, hauteur: haut, epaisseur: 0.24,
    });
  }
  return groupe;
}

/**
 * Plafond à caissons, avec ses spots allumés.
 *
 * Les spots sont la seconde température de lumière, et c'est elle qui fait
 * l'image : blanc froid au plafond contre orange de tempête à la vitre. Une
 * scène à une seule température est plate quelle que soit sa géométrie — et
 * c'est exactement ce que le jeu montrait, tout baigné dans le même ambre.
 *
 * Les disques sont émissifs ET accompagnés d'une vraie lumière : l'émissif seul
 * donne des pastilles brillantes qui n'éclairent rien, la lumière seule donne
 * des flaques au sol sans source visible. Il faut les deux pour que l'œil relie
 * la cause à l'effet.
 */
export function plafondCaissons({ largeur = 8, profondeur = 8, etat = 'soigne' } = {}) {
  const groupe = new THREE.Group();
  groupe.name = `plafond_${largeur}x${profondeur}`;
  const m = materiaux();

  const dalle = new THREE.Mesh(
    new THREE.BoxGeometry(largeur * MODULE, 0.14, profondeur * MODULE),
    etat === 'envahi' ? m.panneau_use : m.panneau_propre);
  dalle.position.y = 0.07;
  dalle.receiveShadow = true;
  groupe.add(dalle);

  // Nervures : elles découpent le plafond en caissons et lui donnent l'échelle.
  const nervure = new THREE.BoxGeometry(largeur * MODULE, 0.06, 0.05);
  const barres = [];
  for (let i = 1; i < profondeur; i++) {
    barres.push({ x: 0, y: -0.02, z: (i - profondeur / 2) * MODULE });
  }
  if (barres.length > 0) {
    const lot = lotInstancie('nervures', nervure, m.ossature, barres);
    lot.castShadow = false;   // une nervure collée au plafond n'ombre rien.
    groupe.add(lot);
  }

  // Spots répartis sur une grille explicite. La première version calculait ses
  // bornes par divisions et planchers successifs : elle en produisait seize dans
  // une salle de huit modules, et la pièce était entièrement cramée. Un compte
  // décidé vaut mieux qu'un compte déduit — on voit ce qu'on obtient.
  const rangeesX = Math.max(2, Math.round(largeur / 3));
  const rangeesZ = Math.max(2, Math.round(profondeur / 3));
  const disque = new THREE.CircleGeometry(0.17, 16);
  // Un seul matériau pour tous les hublots de la salle : ils vacillent ensemble,
  // donc une seule couleur à modifier par image.
  const lampe = new THREE.MeshBasicMaterial({ color: COULEUR_SPOT.clone() });
  groupe.userData.matiereLampe = lampe;
  groupe.userData.lampes = [];
  for (let i = 0; i < rangeesX; i++) {
    for (let j = 0; j < rangeesZ; j++) {
      const x = ((i + 0.5) / rangeesX - 0.5) * largeur * MODULE;
      const z = ((j + 0.5) / rangeesZ - 0.5) * profondeur * MODULE;
      groupe.userData.lampes.push({ x, z });
    }
  }
  // Tous les hublots en un seul appel. Ils restent TOUS allumés : ce sont eux
  // qu'on voit, et ils ne coûtent plus rien. Seules quelques-unes des lampes
  // portent une vraie lumière — voir `lampesEclairantes`.
  const hublots = lotInstancie('hublots', disque, lampe,
    groupe.userData.lampes.map(({ x, z }) => ({ x, y: -0.03, z, rx: Math.PI / 2 })));
  hublots.castShadow = false;
  hublots.receiveShadow = false;
  groupe.add(hublots);

  return groupe;
}

/**
 * Couleur d'un spot de plafond, hors de l'intervalle affichable.
 *
 * Franchement FROIDE face à l'orange du dehors. Un blanc neutre se noierait
 * dans l'ambre général et l'on perdrait le contraste des deux mondes.
 */
export const COULEUR_SPOT = new THREE.Color(0xdfeeff).multiplyScalar(2.2);

/**
 * Défaillance de l'éclairage : un multiplicateur d'intensité entre 0 et 1.
 *
 * Le lieu est abandonné depuis assez longtemps pour que l'herbe pousse dans les
 * joints, mais les lampes tiennent encore. Ce sont donc des lampes en SURSIS —
 * et une lampe en sursis clignote. C'est ce qui transforme un décor en lieu :
 * une lumière parfaitement stable dit « rendu 3D », une lumière qui hésite dit
 * « ça tient depuis trop longtemps ».
 *
 * Tout le circuit vacille ensemble, jamais une lampe seule. Une baisse de
 * tension touche la ligne entière ; des tubes clignotant chacun dans son coin
 * se liraient comme un effet, pas comme une panne. Cela permet aussi de garder
 * un seul matériau partagé pour tous les hublots.
 *
 * Fonction PURE du temps : même instant, même valeur. Le clignotement se rejoue
 * donc à l'identique, ce qui le rend vérifiable — un effet aléatoire à chaque
 * image ne se teste pas, et ne se corrige pas non plus.
 */
export function clignotement(temps, graine = 1) {
  const alea = (n) => {
    const x = Math.sin(n * 12.9898 + graine * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };
  const CYCLE = 6.5;
  const index = Math.floor(temps / CYCLE);
  // Deux cycles sur trois ne se passe rien : c'est l'attente qui rend la
  // défaillance efficace. Un clignotement permanent devient un papier peint.
  if (alea(index) > 0.35) return 1;

  const duree = 0.25 + alea(index + 0.25) * 0.6;
  const debut = alea(index + 0.5) * (CYCLE - duree);
  const local = temps - index * CYCLE - debut;
  if (local < 0 || local > duree) return 1;

  // Enveloppe en cloche : la crise s'installe et se résorbe. Un créneau franc
  // ressemblerait à un interrupteur, pas à un contact qui faiblit.
  const enveloppe = Math.sin(Math.PI * (local / duree));
  const battement = 0.5 + 0.5 * Math.sin(temps * 41 + graine);
  const creux = 0.12 + 0.35 * alea(index + 0.75);
  return 1 - (1 - creux) * enveloppe * battement;
}

/** Vraie lumière d'un spot : sans ombre, donc bon marché. */
export function lumiereSpot(x, y, z, facteur = 1) {
  // Sans ombre portée : quatre à six spots par salle, chacun avec sa carte
  // d'ombre, coûteraient plus cher que tout le reste de la chambre. Le soleil
  // porte déjà les ombres qui comptent, celles de la verrière.
  // `facteur` : quand une lampe en remplace plusieurs, elle doit porter plus
  // loin et plus fort. La portée suit le facteur, l'intensité sa racine — une
  // lampe deux fois plus lointaine n'a pas besoin d'être deux fois plus vive,
  // elle a besoin de ne pas s'éteindre avant le mur suivant.
  const lumiere = new THREE.PointLight(
    0xdfeeff, 2.2 * Math.sqrt(facteur), 7 * facteur, 2);
  lumiere.position.set(x, y, z);
  lumiere.castShadow = false;
  return lumiere;
}

/** Jardinière : le végétal cultivé, celui du cœur entretenu. */
export function jardiniere({ largeur = 2, etat = 'soigne' } = {}) {
  const groupe = new THREE.Group();
  groupe.name = `jardiniere_${largeur}_${etat}`;
  const m = materiaux();

  const bac = new THREE.Mesh(
    new THREE.BoxGeometry(largeur * MODULE, 0.45, MODULE * 0.7),
    etat === 'envahi' ? m.panneau_use : m.structure);
  bac.position.y = 0.225;
  bac.castShadow = true;
  bac.receiveShadow = true;
  groupe.add(bac);

  const terre = new THREE.Mesh(
    new THREE.BoxGeometry(largeur * MODULE - 0.1, 0.05, MODULE * 0.7 - 0.1), m.terre);
  terre.position.y = 0.44;
  groupe.add(terre);

  groupe.add(touffe({
    nombre: etat === 'envahi' ? 14 : 9,
    etendue: largeur * MODULE * 0.45,
    hauteur: etat === 'envahi' ? 1.1 : 0.7,
    graine: largeur * 31 + (etat === 'envahi' ? 7 : 0),
  }));
  groupe.children.at(-1).position.y = 0.46;

  return groupe;
}

/**
 * Générateur pseudo-aléatoire déterministe.
 *
 * `Math.random` donnerait une chambre différente à chaque chargement : les
 * captures ne seraient pas comparables, un bug de placement serait
 * irreproductible, et la sauvegarde ne pourrait pas restituer le décor vu.
 */
function hasard(graine) {
  let etat = graine >>> 0;
  return () => {
    etat = (etat * 1664525 + 1013904223) >>> 0;
    return etat / 4294967296;
  };
}

/**
 * Touffe de feuillage, en instances.
 *
 * Une seule instance dessinée `nombre` fois, jamais `nombre` objets : c'est la
 * différence entre une chambre verdoyante à 120 images par seconde et la même à
 * 30. Voir ART_DIRECTION §6.
 */
/**
 * Silhouette de feuille : une ogive pointue, base à l'origine, pointe vers +Y.
 *
 * Un simple rectangle donnait du confetti vert — c'est le premier rendu du kit
 * qui l'a montré, et aucun réglage de couleur n'y aurait changé quoi que ce soit.
 * La forme se joue en géométrie plutôt qu'en découpe d'image : une trentaine de
 * triangles coûtent moins qu'une texture à charger, et surtout la forme existe
 * aussi hors du navigateur, donc les tests la vérifient.
 */
function geometrieFeuille() {
  const contour = new THREE.Shape();
  // Une feuille de lierre fait une dizaine de centimètres. À 50, ce sont des
  // plantes tropicales, et l'échelle de la pièce entière devient illisible.
  contour.moveTo(0, 0);
  contour.bezierCurveTo(0.075, 0.06, 0.085, 0.19, 0, 0.29);
  contour.bezierCurveTo(-0.085, 0.19, -0.075, 0.06, 0, 0);
  return new THREE.ShapeGeometry(contour, 6);
}

let feuillePartagee = null;

/**
 * Feuillage porté par des brins, en instances.
 *
 * Les feuilles ne flottent pas : elles poussent le long de brins qui partent de
 * la base. C'est ce qui distingue une plante d'un nuage de feuilles éparpillées,
 * et le premier rendu a prouvé qu'aucun réglage ne remplace cette structure.
 *
 * Un seul dessin pour toutes les feuilles, un autre pour toutes les tiges :
 * la différence entre une chambre verdoyante à 120 images par seconde et la même
 * à 30. Voir ART_DIRECTION §6.
 */
export function touffe({
  nombre = 10, etendue = 0.6, hauteur = 0.8, graine = 1, profondeur = etendue,
  brins = Math.max(3, Math.round(nombre / 4)),
} = {}) {
  const m = materiaux();
  const groupe = new THREE.Group();
  groupe.name = `touffe_${nombre}`;

  if (!feuillePartagee) feuillePartagee = geometrieFeuille();
  const feuilles = new THREE.InstancedMesh(feuillePartagee, m.feuillage, nombre);
  feuilles.castShadow = true;
  const tiges = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.006, 0.012, 1, 4), m.mousse, brins);
  tiges.castShadow = true;

  const suivant = hasard(graine);
  const aplatissement = profondeur / (etendue || 1);
  const transformation = new THREE.Object3D();

  // Chaque brin part de la base et monte en s'écartant : les feuilles se
  // répartissent le long de son trajet plutôt qu'au hasard dans le volume.
  // Les pieds sont RÉPARTIS sur l'emprise, jamais confondus en un point : des
  // tiges partant toutes du même endroit forment une gerbe de feu d'artifice,
  // ce que le rendu précédent a montré sans ambiguïté. Une plante a plusieurs
  // points d'ancrage, ou plusieurs plantes en ont chacune le leur.
  const trajets = [];
  for (let b = 0; b < brins; b++) {
    const pied = new THREE.Vector3(
      (suivant() - 0.5) * 2 * etendue, 0,
      (suivant() - 0.5) * 2 * etendue * aplatissement);
    const angle = suivant() * Math.PI * 2;
    const derive = etendue * 0.35 * suivant();
    const sommet = new THREE.Vector3(
      pied.x + Math.cos(angle) * derive,
      hauteur * (0.45 + suivant() * 0.55),
      pied.z + Math.sin(angle) * derive * aplatissement);
    trajets.push({ pied, sommet });

    const axe = sommet.clone().sub(pied);
    transformation.position.copy(pied).addScaledVector(axe, 0.5);
    transformation.scale.set(1, axe.length(), 1);
    transformation.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0), axe.clone().normalize());
    transformation.updateMatrix();
    tiges.setMatrixAt(b, transformation.matrix);
  }

  for (let i = 0; i < nombre; i++) {
    const { pied, sommet } = trajets[i % brins];
    // Feuilles réparties sur la moitié haute du brin : le bas d'une tige est nu.
    const avancement = 0.45 + suivant() * 0.55;
    transformation.position.set(
      pied.x + (sommet.x - pied.x) * avancement,
      pied.y + (sommet.y - pied.y) * avancement,
      pied.z + (sommet.z - pied.z) * avancement);
    // Les feuilles s'ouvrent autour de leur brin, inclinées vers l'extérieur :
    // une orientation entièrement libre redonnerait l'aspect éparpillé.
    transformation.rotation.set(
      -0.5 + suivant() * 0.5, suivant() * Math.PI * 2, (suivant() - 0.5) * 0.8);
    transformation.scale.setScalar(0.55 + suivant() * 0.7);
    transformation.updateMatrix();
    feuilles.setMatrixAt(i, transformation.matrix);
  }

  feuilles.instanceMatrix.needsUpdate = true;
  tiges.instanceMatrix.needsUpdate = true;
  groupe.add(tiges, feuilles);
  return groupe;
}

/**
 * Lierre courant le long d'un mur : la marque des zones abandonnées.
 *
 * Volontairement plaqué contre la paroi et sans épaisseur notable. Le décor ne
 * doit jamais s'avancer dans l'espace jouable, où il finirait par masquer un
 * mécanisme — la règle qui prime sur l'esthétique, ART_DIRECTION §2.
 */
export function lierre({ largeur = 4, hauteur = HAUTEUR_CHAMBRE, densite = 18, graine = 5 } = {}) {
  const groupe = new THREE.Group();
  groupe.name = `lierre_${largeur}x${hauteur}`;
  groupe.add(touffe({
    nombre: densite, etendue: largeur * MODULE * 0.5,
    // Presque nulle : le lierre couvre la paroi, il ne s'en détache pas.
    profondeur: 0.12,
    hauteur: hauteur * MODULE, graine,
  }));
  return groupe;
}

/**
 * Éclairage d'une zone : un soleil unique, une seule carte d'ombre.
 *
 * Vingt lampes ponctuelles porteuses d'ombre coûtent vingt rendus de scène et
 * produisent des ombres molles qui se contredisent. Une directionnelle en coûte
 * un et donne des ombres franches, lisibles, cohérentes d'un bout à l'autre du
 * complexe. C'est la correction du défaut le plus visible de la version
 * précédente.
 */
export function soleil({ intensite = 2.1, portee = 30 } = {}) {
  const lumiere = new THREE.DirectionalLight(0xfff4e2, intensite);
  lumiere.name = 'soleil';
  lumiere.position.set(6, 14, 4);
  lumiere.castShadow = true;
  lumiere.shadow.mapSize.set(2048, 2048);
  lumiere.shadow.camera.near = 1;
  lumiere.shadow.camera.far = 60;
  lumiere.shadow.camera.left = -portee;
  lumiere.shadow.camera.right = portee;
  lumiere.shadow.camera.top = portee;
  lumiere.shadow.camera.bottom = -portee;
  // Sans ce décalage, les surfaces s'auto-ombrent en bandes rayées.
  lumiere.shadow.bias = -0.0006;
  lumiere.shadow.normalBias = 0.02;
  return lumiere;
}

/**
 * Lumière d'ambiance, délibérément basse.
 *
 * Une ambiance généreuse efface les ombres et ramène le décor plat que ce kit
 * existe pour corriger. Le ciel bleuté et le sol chaud donnent la variation de
 * teinte que le blanc uniforme n'avait pas.
 */
export function ambiance({ intensite = 0.5 } = {}) {
  const lumiere = new THREE.HemisphereLight(0xd8ecf5, 0x6f6a5c, intensite);
  lumiere.name = 'ambiance';
  return lumiere;
}

/**
 * Cloison percée d'une ouverture de porte.
 *
 * Construite en trois morceaux — deux jambages et un linteau — plutôt qu'en
 * découpant un mur plein. Découper produirait une géométrie irrégulière que la
 * fusion par zone ne saurait plus regrouper, et l'ouverture ne tomberait plus
 * sur la grille.
 */
export function murPerce({
  largeur = 8, hauteur = HAUTEUR_CHAMBRE, etat = 'soigne',
  ouverture = 2, hauteurOuverture = 2,
} = {}) {
  const groupe = new THREE.Group();
  groupe.name = `mur_perce_${largeur}_${ouverture}`;

  const cote = Math.floor((largeur - ouverture) / 2);
  const decalage = (ouverture + cote) * MODULE / 2;

  for (const signe of [-1, 1]) {
    if (cote <= 0) continue;
    const jambage = mur({ largeur: cote, hauteur, etat });
    jambage.position.x = signe * decalage;
    groupe.add(jambage);
  }

  const restant = hauteur - hauteurOuverture;
  if (restant > 0) {
    const linteau = mur({ largeur: ouverture, hauteur: restant, etat });
    linteau.position.y = hauteurOuverture * MODULE;
    groupe.add(linteau);
  }
  return groupe;
}

/**
 * Porte à deux vantaux, coulissant dans les jambages.
 *
 * `ouvrir` prend une progression de 0 à 1 : l'animation appartient à l'appelant.
 * Une porte qui s'anime toute seule ne peut ni être testée d'un coup, ni être
 * restituée dans l'état exact où une sauvegarde l'a laissée.
 */
export function porte({ ouverture = 2, hauteur = 2, etat = 'soigne' } = {}) {
  const groupe = new THREE.Group();
  groupe.name = 'porte';
  const m = materiaux();

  const vantaux = [];
  for (const signe of [-1, 1]) {
    // PEINTE, pas polie. Les vantaux utilisaient `structure` — un métal à 0,85
    // de métallicité — et un métal ne tire sa couleur que de ce qu'il reflète :
    // dans une salle où la sonde d'environnement voit surtout du blanc mat, il
    // rendait un NOIR d'encre. La porte se lisait comme un trou dans le mur, ce
    // qui est exactement le contraire de ce qu'elle doit dire. Une porte de
    // laboratoire est un panneau laqué ; c'est aussi la matière du mur qui
    // l'entoure, donc elle s'y intègre au lieu de le trouer.
    const vantail = new THREE.Mesh(
      new THREE.BoxGeometry(ouverture * MODULE / 2 - 0.01, hauteur * MODULE, 0.1),
      etat === 'envahi' ? m.panneau_use : m.panneau_propre);
    vantail.position.set(signe * ouverture * MODULE / 4, hauteur * MODULE / 2, 0);
    vantail.castShadow = true;
    vantail.receiveShadow = true;
    vantaux.push(vantail);
    groupe.add(vantail);
  }

  const course = ouverture * MODULE / 2;
  const largeurVantail = ouverture * MODULE / 2 - 0.01;
  groupe.userData.ouvrir = (progression) => {
    const p = Math.min(1, Math.max(0, progression));
    vantaux[0].position.x = -ouverture * MODULE / 4 - course * p;
    vantaux[1].position.x = ouverture * MODULE / 4 + course * p;
  };

  /**
   * Empreinte des deux vantaux, dans le repère LOCAL de la porte.
   *
   * La porte n'avait aucune collision. Aucune : ni trop fine, ni mal placée —
   * absente. Le mur de sortie est percé, la porte bouche le percement à l'œil,
   * et rien ne l'a jamais bouchée pour le corps du joueur, qui traversait donc
   * une porte fermée et sortait d'une salle non résolue. Le bâtisseur appelait
   * bien `ajouterColliders` pour chaque cloison, et jamais pour les vantaux.
   *
   * Rendue en fonction de la PROGRESSION plutôt qu'en boîte figée : une porte à
   * moitié ouverte doit bloquer sa moitié. Un seuil « ouverte / fermée » aurait
   * laissé passer le joueur pendant l'animation, ou l'aurait bloqué après.
   *
   * @param {number} progression 0 = fermée, 1 = ouverte
   * @returns {{cx:number,cy:number,cz:number,largeur:number,hauteur:number,profondeur:number}[]}
   */
  groupe.userData.empreinte = (progression) => {
    const p = Math.min(1, Math.max(0, progression));
    return [-1, 1].map((signe) => ({
      cx: signe * (ouverture * MODULE / 4 + course * p),
      cy: hauteur * MODULE / 2,
      cz: 0,
      largeur: largeurVantail,
      hauteur: hauteur * MODULE,
      // Bien plus épaisse que les 10 cm du vantail : un pas de jeu peut valoir
      // plusieurs centimètres, et une cloison plus fine que le déplacement d'une
      // image se traverse sans jamais être touchée. C'est B-014, appliqué à une
      // pièce mobile.
      profondeur: 0.34,
    }));
  };
  return groupe;
}

/**
 * Socle visible d'un réceptacle.
 *
 * Sa lisibilité prime sur son réalisme : le joueur doit comprendre au premier
 * coup d'œil qu'il y a là quelque chose à activer, et voir sans ambiguïté si
 * c'est fait. Un mécanisme dont l'état se devine est un mécanisme qui produit
 * de la frustration au lieu de la réflexion.
 */
export function socleReceptacle({ largeur = 1, etat = 'soigne', type = 'plaque_pression' } = {}) {
  const groupe = new THREE.Group();
  groupe.name = 'socle';
  const m = materiaux();

  // ─── Deux plaques, deux silhouettes ───────────────────────────────────────
  //
  // Le jeu demande tantôt une MASSE, tantôt quelque chose de LÉGER. Une règle
  // à deux sens ne vaut que si les deux se distinguent AVANT d'essayer :
  // sinon le joueur pose au hasard, constate, recommence — ce qui n'est pas
  // résoudre une énigme, c'est en faire l'inventaire.
  //
  // La plaque de CHARGE est épaisse, encastrée, cerclée d'ambre : elle a l'air
  // de devoir être écrasée. Le capteur FRAGILE est mince, affleurant, cerclé de
  // bleu pâle, et une vitre le couvre : il a l'air de devoir être ménagé. Rien
  // de tout cela n'a besoin d'être expliqué, et c'est le but.
  const fragile = type === 'capteur_fragile';
  const epaisseur = fragile ? 0.025 : 0.06;

  const plaque = new THREE.Mesh(
    new THREE.BoxGeometry(largeur * MODULE, epaisseur, largeur * MODULE),
    fragile ? m.ossature : m.structure);
  plaque.position.y = epaisseur / 2;
  plaque.receiveShadow = true;
  groupe.add(plaque);

  // Un LISERÉ, pas une dalle lumineuse.
  //
  // Le témoin couvrait auparavant presque tout le socle — un mètre de côté de
  // pure émission. Sous la floraison, cette surface débordait sur tout ce qui
  // l'entourait : les bornes en métal sombre paraissaient rouges, à un mètre de
  // là. Ce n'était pas un réglage trop fort, c'était une source trop GRANDE.
  // Une machine se signale par un liseré ; une boîte lumineuse ne signale rien.
  const temoin = new THREE.Mesh(
    new THREE.BoxGeometry(largeur * MODULE * 0.86, 0.02, largeur * MODULE * 0.86),
    new THREE.MeshBasicMaterial({ color: couleurSignal(false, fragile) }));
  temoin.position.y = epaisseur + 0.01;
  groupe.add(temoin);

  // Plateau posé par-dessus : il masque le centre et ne laisse voir du témoin
  // qu'une bordure de quelques centimètres.
  //
  // Sur le capteur fragile, c'est une VITRE, pas une tôle — on voit la membrane
  // au travers. Une chose qu'on doit ménager doit avoir l'air de se casser.
  const plateau = new THREE.Mesh(
    new THREE.BoxGeometry(largeur * MODULE * 0.72, fragile ? 0.012 : 0.03,
      largeur * MODULE * 0.72),
    fragile ? m.verre : m.structure);
  plateau.position.y = epaisseur + 0.016;
  plateau.receiveShadow = true;
  groupe.add(plateau);

  groupe.userData.signaler = (actif) => {
    temoin.material.color.copy(couleurSignal(actif, fragile));
  };
  return groupe;
}

/**
 * Borne de terminal : une console à hauteur de main.
 *
 * Volontairement haute et verticale, là où un réceptacle est plat au sol. La
 * silhouette dit ce qu'on en fait avant tout texte : on POSE sur l'un, on
 * MANIPULE l'autre.
 */
export function borneTerminal({ etat = 'soigne' } = {}) {
  const groupe = new THREE.Group();
  groupe.name = 'terminal';
  const m = materiaux();

  const fut = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.1, 0.35), m.structure);
  fut.position.y = 0.55;
  fut.castShadow = true;
  fut.receiveShadow = true;
  groupe.add(fut);

  const ecran = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.3, 0.04),
    new THREE.MeshBasicMaterial({ color: couleurSignal(false) }));
  ecran.position.set(0, 1.02, 0.19);
  ecran.rotation.x = -0.35;
  groupe.add(ecran);

  groupe.userData.signaler = (actif) => {
    ecran.material.color.copy(couleurSignal(actif));
  };
  return groupe;
}

/**
 * Passerelle rétractable.
 *
 * `deployer` prend une progression de 0 à 1, comme la porte : l'animation reste
 * à l'appelant, pour que l'état soit restituable exactement tel qu'une sauvegarde
 * l'a laissé.
 */
/**
 * Panneau de consigne : le tutoriel, accroché au mur.
 *
 * Le texte est peint dans un `canvas` — c'est la seule façon d'obtenir du texte
 * net sans embarquer une police en maillage — puis posé sur une plaque. Tout ce
 * qui se DÉCIDE (découpe des lignes, taille du panneau) vient de `consigne.js`,
 * qui est pur et testé ; ici on ne fait que peindre.
 *
 * Le cadre est légèrement émissif. Ce n'est pas un effet : c'est ce qui range
 * le panneau du bon côté de la règle que le joueur apprend en dix secondes —
 * ce qui brille compte, ce qui est mat est du décor. Un panneau de consigne
 * entièrement mat se serait fondu dans le mobilier, donc dans le bruit.
 */
export function panneauConsigne(page) {
  const groupe = new THREE.Group();
  groupe.name = 'consigne';
  const m = materiaux();

  const largeur = page.largeur;
  const hauteur = page.hauteur;

  // Plaque de fond, et un cadre qui déborde d'un centimètre : sans lui le
  // panneau se lit comme un autocollant, avec lui comme un objet posé là.
  const cadre = new THREE.Mesh(
    new THREE.BoxGeometry(largeur + 0.05, hauteur + 0.05, 0.035), m.structure);
  cadre.castShadow = true;
  groupe.add(cadre);

  const texture = texteEnTexture(page, largeur / hauteur);
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(largeur, hauteur),
    new THREE.MeshStandardMaterial({
      map: texture, roughness: 0.6, metalness: 0,
      // Émissive à partir de la MÊME carte : les zones claires du panneau
      // rayonnent, les zones sombres non. Une émissive uniforme aurait fait
      // briller le fond noir autant que le texte, donc effacé le contraste.
      emissiveMap: texture, emissive: 0xffffff, emissiveIntensity: 0.42,
    }));
  face.position.z = 0.019;
  groupe.add(face);
  return groupe;
}

/**
 * Peint une page de consigne dans une texture.
 *
 * Isolée pour une raison : c'est le SEUL endroit du rendu qui exige un
 * navigateur. Sous Node, `document` n'existe pas — on renvoie alors une texture
 * unie plutôt que de lever, pour que les tests puissent bâtir une chambre
 * entière sans WebGL ni DOM.
 */
/**
 * Dégradé vertical d'opacité pour les flammes : opaque en bas, nul en haut.
 *
 * Même règle que `texteEnTexture` juste en dessous, et pour la même raison :
 * sous Node, `document` n'existe pas, et les tests bâtissent des chambres
 * ENTIÈRES sans DOM ni WebGL pour prouver qu'elles se tiennent. Un appel direct
 * à `createElement` dans le kit casse quatre tests qui n'ont rien à voir avec le
 * feu — ils bâtissent la salle, c'est tout. On renvoie donc une texture unie
 * hors navigateur : rien ne s'affiche de toute façon.
 */
function degradeDeFlamme() {
  if (typeof document === 'undefined') {
    return new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  }
  const toile = document.createElement('canvas');
  toile.width = 4; toile.height = 16;
  const c = toile.getContext('2d');
  const d = c.createLinearGradient(0, 16, 0, 0);
  d.addColorStop(0, '#ffffff'); d.addColorStop(0.35, '#d0d0d0');
  d.addColorStop(0.72, '#3a3a3a'); d.addColorStop(1, '#000000');
  c.fillStyle = d; c.fillRect(0, 0, 4, 16);
  return new THREE.CanvasTexture(toile);
}

function texteEnTexture(page, rapport) {
  if (typeof document === 'undefined') {
    return new THREE.DataTexture(new Uint8Array([30, 34, 36, 255]), 1, 1);
  }
  const H = 512;
  const L = Math.round(H * rapport);
  const toile = document.createElement('canvas');
  toile.width = L; toile.height = H;
  const c = toile.getContext('2d');

  c.fillStyle = '#181b1d';
  c.fillRect(0, 0, L, H);
  // Bandeau de titre : c'est lui qui donne au panneau son air administratif,
  // donc sa crédibilité dans un laboratoire.
  c.fillStyle = '#d8a33a';
  c.fillRect(0, 0, L, H * 0.16);

  const marge = L * 0.06;
  c.fillStyle = '#181b1d';
  c.font = `bold ${Math.round(H * 0.085)}px sans-serif`;
  c.textBaseline = 'middle';
  c.fillText(page.titre, marge, H * 0.08);

  c.fillStyle = '#f2f4f5';
  const corps = Math.round(H * 0.072);
  c.font = `${corps} px sans-serif`.replace(' px', 'px');
  let y = H * 0.28;
  for (const ligne of page.lignes) {
    c.fillText(ligne, marge, y);
    y += corps * 1.42;
  }
  if (page.rappel.length) {
    // Le rappel des touches est SECONDAIRE : plus petit, plus gris, séparé par
    // un filet. Au même niveau que la consigne, il la noierait — et c'est la
    // consigne qui débloque la salle, pas la liste des commandes.
    y += corps * 0.35;
    c.fillStyle = '#4a5054';
    c.fillRect(marge, y - corps * 0.6, L - marge * 2, 2);
    y += corps * 0.35;
    c.fillStyle = '#9aa3a8';
    const petit = Math.round(H * 0.055);
    c.font = `${petit}px sans-serif`;
    for (const ligne of page.rappel) {
      c.fillText(ligne, marge, y);
      y += petit * 1.4;
    }
  }

  const texture = new THREE.CanvasTexture(toile);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/**
 * Casier mural : un mécanisme dont l'effet est un OBJET.
 *
 * ─── Pourquoi cette pièce existe ────────────────────────────────────────────
 *
 * Les énigmes du jeu avaient toutes la même forme : un mécanisme, une porte.
 * « Une chose active une chose » demande autre chose — que la conséquence d'un
 * geste soit VISIBLE et serve au geste suivant. Un verrou logique ne le fait
 * pas : le joueur ne voit rien changer, il déduit. Un casier qui s'ouvre en
 * montrant ce qu'il contient le fait sans un mot.
 *
 * La porte coulisse vers le HAUT, comme un rideau de comptoir. Vers le côté,
 * elle disparaîtrait dans le mur voisin et l'on ne saurait pas d'où vient le
 * mouvement ; vers le haut, elle se replie au-dessus de sa propre ouverture.
 *
 * Un liseré lumineux le range du bon côté de la règle que le joueur apprend en
 * dix secondes : ce qui brille se manipule, ce qui est mat est du décor.
 */
export function casier({ largeur = 0.9, hauteur = 0.8, etat = 'soigne' } = {}) {
  const groupe = new THREE.Group();
  groupe.name = 'casier';
  const m = materiaux();
  const PROFONDEUR = 0.42;

  // Caisson : quatre parois et un fond, laissés OUVERTS vers la pièce.
  const paroi = (l, h, p, x, y, z) => {
    const piece = new THREE.Mesh(new THREE.BoxGeometry(l, h, p),
      etat === 'envahi' ? m.panneau_use : m.panneau_propre);
    piece.position.set(x, y, z);
    piece.receiveShadow = true;
    piece.castShadow = true;
    return piece;
  };
  // ─── EN SAILLIE, pas encastré ─────────────────────────────────────────────
  //
  // Un casier creusé dans le mur suppose un trou dans le mur. Les cloisons sont
  // des panneaux pleins : le caisson s'y enfonçait, et l'on n'en voyait qu'un
  // liseré — un mécanisme invisible, donc inexistant, dans une salle dont il
  // est le maillon central.
  //
  // Un coffret VISSÉ SUR la paroi règle la question sans toucher au mur, et il
  // se lit mieux : une boîte qui dépasse attire l'œil, un renfoncement se
  // confond avec le panneau voisin. Le local +Z pointe vers la pièce une fois
  // le coffret tourné vers elle.
  // Le FOND est faiblement émissif. Aucune lumière n'entre dans un coffret :
  // son intérieur rendait un noir absolu, et ce qu'il contient y disparaissait
  // — un casier qui s'ouvre sur du vide ne récompense rien. C'est la leçon de
  // la fosse, dont les parois avaient le même défaut pour la même raison.
  const fond = new THREE.Mesh(
    new THREE.BoxGeometry(largeur, hauteur, 0.04),
    new THREE.MeshStandardMaterial({
      color: 0x6f7377, emissive: 0x2e3338, emissiveIntensity: 1,
      roughness: 0.9, metalness: 0.05,
    }));
  fond.position.set(0, hauteur / 2, 0.02);
  fond.receiveShadow = true;
  groupe.add(fond);
  groupe.add(paroi(0.04, hauteur, PROFONDEUR, -largeur / 2, hauteur / 2, PROFONDEUR / 2));
  groupe.add(paroi(0.04, hauteur, PROFONDEUR, largeur / 2, hauteur / 2, PROFONDEUR / 2));
  groupe.add(paroi(largeur, 0.04, PROFONDEUR, 0, 0.02, PROFONDEUR / 2));
  groupe.add(paroi(largeur, 0.04, PROFONDEUR, 0, hauteur - 0.02, PROFONDEUR / 2));

  // ─── Un LISERÉ, pas un panneau lumineux ───────────────────────────────────
  //
  // La première version émettait sur toute la face du coffret : sous la
  // floraison, elle rendait un rectangle BLANC pur, et le casier se lisait comme
  // une lampe posée au mur. C'est B-030, exactement — le témoin d'un mètre de
  // côté qui faisait rougir les bornes voisines. Le défaut n'est jamais
  // l'intensité, c'est la SURFACE : une machine se signale par un contour.
  //
  // Quatre barres fines autour de l'ouverture, donc, et une émission modérée.
  for (const [l, h, x, y] of [
    [largeur + 0.08, 0.04, 0, hauteur + 0.02],
    [largeur + 0.08, 0.04, 0, -0.02],
    [0.04, hauteur + 0.08, -largeur / 2 - 0.02, hauteur / 2],
    [0.04, hauteur + 0.08, largeur / 2 + 0.02, hauteur / 2],
  ]) {
    // Ambre, et non le blanc des plafonniers. `COULEUR_SPOT` est déjà une
    // valeur non bornée — 2,2 fois un blanc — si bien que la moindre émission
    // la rendait BLANC PUR sous la floraison : le coffret se lisait comme une
    // lampe. Un liseré n'a pas à éclairer, seulement à se voir.
    const barre = new THREE.Mesh(new THREE.BoxGeometry(l, h, 0.035),
      new THREE.MeshStandardMaterial({
        color: 0x1c2226, emissive: 0xd8a33a, emissiveIntensity: 0.55,
        roughness: 0.4, metalness: 0.3,
      }));
    barre.position.set(x, y, PROFONDEUR + 0.018);
    groupe.add(barre);
  }

  const rideau = new THREE.Mesh(
    new THREE.BoxGeometry(largeur, hauteur, 0.05), m.structure);
  rideau.castShadow = true;
  groupe.add(rideau);

  /** 0 = fermé, 1 = ouvert. Le rideau remonte au-dessus de son ouverture. */
  groupe.userData.ouvrir = (progression) => {
    const p = Math.min(1, Math.max(0, progression));
    // Il s'ENROULE en haut de son ouverture, comme un rideau de comptoir : il
    // rapetisse et son bord haut ne bouge pas. Une première version le faisait
    // monter ET rapetisser, si bien qu'il finissait en barre noire flottant
    // au-dessus du meuble, détachée de lui — on ne comprenait plus d'où elle
    // venait, et le mouvement cessait d'expliquer quoi que ce soit.
    const reste = Math.max(0.08, 1 - p * 0.92);
    rideau.scale.y = reste;
    rideau.position.set(0, hauteur - (hauteur * reste) / 2, PROFONDEUR - 0.01);
    // Il ne disparaît jamais : un rideau qui s'évapore se lit comme un défaut
    // d'affichage, tandis qu'un rouleau visible reste la cause du passage.
  };
  groupe.userData.ouvrir(0);
  return groupe;
}

/** Profondeur d'une fosse, en mètres. Assez pour qu'on n'en voie pas le fond. */
export const PROFONDEUR_FOSSE = 3.2;

/** Largeur du marquage de danger de part et d'autre du vide, en mètres. */
const LARGEUR_MARQUAGE = 0.34;

/**
 * Habillage d'un gouffre : les parois, le fond, et le marquage du bord.
 *
 * ─── Pourquoi ce module existe ──────────────────────────────────────────────
 *
 * Le gouffre n'était RIEN : une absence de dalles. Depuis la salle on voyait
 * donc, à travers le sol, le sable du désert — et le joueur a lu cela comme un
 * bug de carrelage, pas comme un trou. C'est le diagnostic le plus instructif de
 * la séance : le vide était parfaitement fonctionnel, et parfaitement illisible.
 * Une mécanique que le joueur ne reconnaît pas n'existe pas.
 *
 * Trois éléments, et chacun répond à une question du joueur :
 *   les PAROIS      « jusqu'où ça descend ? » — sans elles, pas de profondeur ;
 *   le FOND sombre  « qu'y a-t-il en bas ? » — rien, et c'est le message ;
 *   le MARQUAGE     « où est le bord ? » — la seule information vitale.
 *
 * Les parois sont une boîte vue de l'INTÉRIEUR : une seule géométrie, douze
 * triangles, un appel de dessin. Quatre murs séparés auraient coûté quatre fois
 * plus pour un résultat identique, et auraient laissé des fentes aux angles.
 *
 * @param {{xMin:number,xMax:number,zMin:number,zMax:number}} gouffre  en mètres
 */
export function fosse(gouffre) {
  const groupe = new THREE.Group();
  groupe.name = 'fosse';
  const m = materiaux();

  const largeur = gouffre.xMax - gouffre.xMin;
  const longueur = gouffre.zMax - gouffre.zMin;
  const cx = (gouffre.xMin + gouffre.xMax) / 2;
  const cz = (gouffre.zMin + gouffre.zMax) / 2;

  // Débordement latéral de 20 cm : les extrémités du gouffre coïncident souvent
  // au millimètre avec la face intérieure des murs de la salle, et deux surfaces
  // coplanaires se disputent le même pixel — elles scintillent dès qu'on bouge.
  // Enfoncer les bouts DANS le mur les met hors de vue et supprime la question.
  const parois = new THREE.Mesh(
    new THREE.BoxGeometry(largeur + 0.4, PROFONDEUR_FOSSE, longueur),
    m.fosse);
  parois.position.set(cx, -PROFONDEUR_FOSSE / 2 + 0.01, cz);
  // Vue de dessus, la face du dessus tourne sa FACE AVANT vers nous : elle est
  // donc éliminée, et l'on voit l'intérieur. C'est ce qui permet d'utiliser une
  // boîte fermée pour ce qui doit rester ouvert.
  parois.receiveShadow = true;
  groupe.add(parois);

  // Marquage du bord, sur les deux longs côtés. Posé À 1 cm au-dessus du sol :
  // au même niveau que les dalles, il scintillerait contre elles.
  for (const bord of [gouffre.zMin, gouffre.zMax]) {
    const bande = new THREE.Mesh(
      new THREE.BoxGeometry(largeur, 0.012, LARGEUR_MARQUAGE), m.marquage_danger);
    // Décalé vers l'EXTÉRIEUR du gouffre : un marquage à cheval sur le vide
    // n'aurait de peinture que sur la moitié qui touche encore le sol.
    const sens = bord === gouffre.zMin ? -1 : 1;
    bande.position.set(cx, 0.012, bord + sens * LARGEUR_MARQUAGE / 2);
    bande.receiveShadow = true;
    groupe.add(bande);
  }
  return groupe;
}

/** Épaisseur du tablier d'une passerelle élévatrice, en mètres. */
export const EPAISSEUR_ELEVATEUR = 0.16;

/**
 * Passerelle élévatrice : le même tablier, mais il voyage vers le HAUT.
 *
 * ─── Pourquoi ce n'est pas une passerelle ordinaire ─────────────────────────
 *
 * Sur le papier, si : même fait, même condition, même déverrouillage de zone —
 * le vérificateur de résolubilité n'y voit que du feu, et c'est voulu, il ne
 * doit pas apprendre un nouveau vocabulaire pour un mouvement différent.
 *
 * En physique, non. Une passerelle horizontale est immobile une fois sortie ;
 * celle-ci PORTE quelqu'un pendant qu'elle bouge, ce qu'aucun obstacle du jeu
 * n'avait jamais fait. Tout le travail est dans `physics/plateforme.js` ; ici
 * on ne fabrique que la pièce.
 *
 * Deux montants latéraux la relient visuellement au haut et au bas de sa
 * course. Sans eux, un tablier qui monte tout seul se lit comme un objet en
 * lévitation, pas comme un ascenseur — et le joueur ne cherche pas à monter sur
 * ce qui lévite.
 */
export function elevateur({
  largeur = 2, longueur = 2, course = 2.8, etat = 'soigne',
} = {}) {
  const groupe = new THREE.Group();
  groupe.name = `elevateur_${largeur}x${longueur}`;
  const m = materiaux();

  const l = largeur * MODULE;
  const p = longueur * MODULE;

  // Rails : ils montent jusqu'en haut de la course et ne bougent jamais. C'est
  // eux qui annoncent le mouvement AVANT qu'il ait lieu — un joueur qui voit
  // deux rails verticaux comprend en une seconde ce que fait la pièce posée
  // entre eux, alors qu'un simple plateau au sol ne dit rien.
  for (const signe of [-1, 1]) {
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, course + 0.6, 0.14), m.ossature);
    rail.position.set(signe * (l / 2 + 0.12), (course + 0.6) / 2, 0);
    rail.castShadow = true;
    groupe.add(rail);
  }

  const tablier = new THREE.Group();
  const pont = new THREE.Mesh(
    new THREE.BoxGeometry(l, EPAISSEUR_ELEVATEUR, p),
    etat === 'envahi' ? m.panneau_use : m.structure);
  pont.position.y = -EPAISSEUR_ELEVATEUR / 2;
  pont.castShadow = true;
  pont.receiveShadow = true;
  tablier.add(pont);

  // Marquage de danger sur les deux bords libres du tablier : c'est un plancher
  // sans garde-corps qui s'arrête à trois mètres du sol. Le même langage que
  // pour la fosse, et pour la même raison — le bord est l'information vitale.
  for (const signe of [-1, 1]) {
    const bande = new THREE.Mesh(
      new THREE.BoxGeometry(l, 0.014, 0.22), m.marquage_danger);
    bande.position.set(0, 0.007, signe * (p / 2 - 0.11));
    tablier.add(bande);
  }
  groupe.add(tablier);

  // ─── Gyrophare ───────────────────────────────────────────────────────────
  //
  // Il n'illustre pas le délai de départ : il EST l'information. Une machine de
  // levage qui s'élance sans prévenir demande au joueur de deviner l'instant ;
  // la même machine qui s'annonce deux secondes à l'avance lui demande
  // seulement d'être prêt. C'est la différence entre un puzzle d'adresse et un
  // puzzle de décision, et ce jeu n'a pas de touche pour courir.
  const lampe = new THREE.Mesh(
    new THREE.SphereGeometry(0.075, 10, 8),
    new THREE.MeshStandardMaterial({
      color: 0xffb24a, emissive: 0xff8a1e, emissiveIntensity: 0, roughness: 0.4,
    }));
  lampe.position.set(0, course + 0.42, 0);
  groupe.add(lampe);

  /** Place le tablier à une hauteur donnée, en mètres. */
  groupe.userData.placer = (hauteur) => { tablier.position.y = hauteur; };

  /**
   * Allume ou éteint le gyrophare. `temps` fait battre la lumière : une lampe
   * fixe se lit comme un voyant d'état, une lampe qui bat comme un ordre.
   */
  groupe.userData.gyrophare = (actif, temps = 0) => {
    lampe.material.emissiveIntensity = actif
      ? 2.4 + Math.sin(temps * 9) * 1.6
      : 0;
  };
  groupe.userData.placer(0);
  groupe.userData.gyrophare(false);
  return groupe;
}

/**
 * Mezzanine : un plancher perché, avec son garde-corps.
 *
 * Le garde-corps n'est pas de la décoration et il n'est pas non plus une
 * barrière : il est laissé OUVERT côté élévateur. C'est la seule chose qui
 * indique au joueur, depuis le rez-de-chaussée, par où l'on monte — et c'est
 * moins cher qu'une flèche, plus honnête qu'un texte.
 */
export function mezzanine({
  largeur = 6, profondeur = 3, hauteur = 2.8, etat = 'soigne', ouvertureX = null,
} = {}) {
  const groupe = new THREE.Group();
  groupe.name = `mezzanine_${largeur}x${profondeur}`;
  const m = materiaux();

  const l = largeur * MODULE;
  const p = profondeur * MODULE;
  const EPAISSEUR_DALLE = 0.24;

  const dalle = new THREE.Mesh(
    new THREE.BoxGeometry(l, EPAISSEUR_DALLE, p),
    etat === 'envahi' ? m.sol_terni : m.sol_poli);
  dalle.position.y = hauteur - EPAISSEUR_DALLE / 2;
  dalle.receiveShadow = true;
  dalle.castShadow = true;
  groupe.add(dalle);

  // Sous-face : une dalle vue de dessous montre son carrelage à l'envers, ce
  // qui ne se voit nulle part dans un bâtiment réel. On la coiffe d'un béton.
  const sousFace = new THREE.Mesh(
    new THREE.BoxGeometry(l, 0.06, p), m.sol_beton);
  sousFace.position.y = hauteur - EPAISSEUR_DALLE - 0.02;
  sousFace.receiveShadow = true;
  groupe.add(sousFace);

  // Garde-corps le long du bord libre, interrompu devant l'élévateur.
  const HAUTEUR_GARDE = 1.05;
  const segments = ouvertureX === null
    ? [[-l / 2, l / 2]]
    : [[-l / 2, ouvertureX[0]], [ouvertureX[1], l / 2]];
  for (const [a, b] of segments) {
    if (b - a < 0.15) continue;
    const lisse = new THREE.Mesh(
      new THREE.BoxGeometry(b - a, 0.06, 0.06), m.ossature);
    lisse.position.set((a + b) / 2, hauteur + HAUTEUR_GARDE, p / 2 - 0.05);
    lisse.castShadow = true;
    groupe.add(lisse);
    const nb = Math.max(2, Math.round((b - a) / 1.2));
    for (let i = 0; i <= nb; i++) {
      const montant = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, HAUTEUR_GARDE, 0.06), m.ossature);
      montant.position.set(
        a + ((b - a) * i) / nb, hauteur + HAUTEUR_GARDE / 2, p / 2 - 0.05);
      montant.castShadow = true;
      groupe.add(montant);
    }
  }
  return groupe;
}

export function passerelle({ largeur = 2, longueur = 3, etat = 'soigne' } = {}) {
  const groupe = new THREE.Group();
  groupe.name = `passerelle_${largeur}x${longueur}`;
  const m = materiaux();

  const tablier = new THREE.Mesh(
    new THREE.BoxGeometry(largeur * MODULE, 0.12, longueur * MODULE),
    etat === 'envahi' ? m.panneau_use : m.structure);
  tablier.castShadow = true;
  tablier.receiveShadow = true;
  groupe.add(tablier);

  const course = longueur * MODULE;
  groupe.userData.deployer = (progression) => {
    const p = Math.min(1, Math.max(0, progression));
    // Rentrée, la passerelle glisse sous le bord : elle disparaît sans laisser
    // un tablier flottant au milieu du vide.
    tablier.position.z = -course * (1 - p);
    // Déployée, sa face supérieure est à hauteur du plancher. Une passerelle en
    // surépaisseur devient une marche de douze centimètres : la résolution de
    // collisions la traite comme un mur, et le joueur se cogne à un pont qu'il
    // voit pourtant sorti.
    tablier.position.y = -0.06 - (1 - p) * 0.4;
    tablier.visible = p > 0.02;
  };
  groupe.userData.deployer(0);
  return groupe;
}

/**
 * Obstacle physique : ce qui barre le passage tant qu'on n'a pas le bon verbe.
 *
 * ─── Ce qu'il doit dire, et dans cet ordre ──────────────────────────────────
 *
 *   1. « je bloque »        une masse en travers, pas un décor contre un mur
 *   2. « je suis fermé »    des fixations visibles — c'est là qu'on agit
 *   3. « je peux céder »    les fixations, et elles seules, sont en évidence
 *
 * Le troisième point décide de tout. Un obstacle qui a l'air monolithique
 * n'invite à rien : le joueur cherche une porte ailleurs. Celui-ci montre ses
 * boulons, ses sangles ou ses soudures — selon le VERBE qu'il demande — et le
 * regard tombe dessus avant qu'aucun texte n'ait parlé.
 *
 * Le détail des fixations suit l'affordance, parce que c'est la seule chose que
 * le joueur doit deviner. Une grille boulonnée ne se coupe pas, une sangle ne
 * se force pas au pied-de-biche, et il doit pouvoir s'en douter de loin.
 */
export function obstacle({
  largeur = 1.6, hauteur = 2.0, affordance = 'faire_levier', etat = 'soigne',
  type = 'panneau',
} = {}) {
  const groupe = new THREE.Group();
  groupe.name = `obstacle_${affordance}`;
  const m = materiaux();

  // ─── Une arête vive n'est pas un panneau ─────────────────────────────────
  //
  // Le RECOURS d'une salle — ce contre quoi on frotte quand on n'a rien — ne
  // barre rien et ne doit pas en avoir l'air. C'est un bout de tôle retroussé
  // au coin d'une machine : petit, à hauteur de hanche, et sa seule promesse
  // est qu'il coupe. Lui donner la silhouette d'un obstacle ferait croire à un
  // passage bloqué, et le joueur chercherait à le franchir.
  if (type === 'arete') {
    // En TÔLE CLAIRE, et non dans le métal sombre de la structure. Vérifié en
    // jeu : un `structure` (0x2f3538, metalness 0,85) posé à plat contre une
    // cloison blanche ne rend pas gris sombre, il rend NOIR — un rectangle
    // opaque sans un détail. C'est exactement ce que dit déjà le commentaire de
    // l'ossature de verrière : une surface de métal sombre vue de face est un
    // trou, quel que soit l'éclairage. Et un recours que le joueur doit trouver
    // est la dernière chose qu'on peut se permettre de rendre invisible.
    const support = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.3, 0.16), m.ossature);
    support.position.y = 0.82;
    support.castShadow = true;
    support.receiveShadow = true;
    groupe.add(support);
    // La dentelure : quatre éclats inclinés, qui accrochent la lumière. C'est
    // ce scintillement qui dit « tranchant » sans un mot.
    for (let i = 0; i < 4; i++) {
      const dent = new THREE.Mesh(
        new THREE.ConeGeometry(0.035, 0.12, 3), m.ossature);
      dent.position.set(-0.15 + i * 0.1, 0.99, 0.09);
      dent.rotation.set(Math.PI / 2.3, 0, i % 2 ? 0.2 : -0.2);
      dent.castShadow = true;
      groupe.add(dent);
    }
    // Un liseré ambre sous le support. Le jeu n'a qu'une règle visuelle et il
    // s'y tient : CE QUI BRILLE SE MANIPULE. Une barre fine plutôt qu'une face
    // émissive, parce qu'une surface qui émet sature en blanc pur sous le
    // bloom — c'est le défaut B-030, rencontré trois fois, et il tient toujours
    // à la surface et jamais au réglage.
    const lisere = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.028, 0.03),
      new THREE.MeshStandardMaterial({
        color: 0x1c2226, emissive: 0xd8a33a, emissiveIntensity: 0.5,
        roughness: 0.4, metalness: 0.3,
      }));
    lisere.position.set(0, 0.665, 0.085);
    groupe.add(lisere);
    groupe.userData.ceder = () => {};
    return groupe;
  }

  // ─── Un feu n'est pas un panneau non plus ────────────────────────────────
  //
  // C'est le premier obstacle du jeu qui ne soit pas un objet : rien à forcer,
  // rien à briser, une chose VIVANTE qui occupe le passage. Elle doit donc
  // bouger, et c'est la seule raison pour laquelle le jeu a besoin d'une
  // animation par image — tout le reste du décor est fixe et s'en porte bien.
  //
  // Sept langues de flamme, en cônes additifs. Pas de particules : un système
  // de particules coûte un buffer qu'on remonte à chaque image, pour un feu
  // qu'on regarde cinq secondes et toujours de face. Sept cônes déphasés, qu'on
  // étire et qu'on vrille, donnent la même lecture à un centième du prix.
  //
  // `depthWrite: false` est obligatoire : des flammes additives qui écrivent
  // dans le tampon de profondeur se découpent mutuellement en polygones nets,
  // et le feu devient un origami.
  if (type === 'feu') {
    // ─── Le dégradé est ce qui fait la différence entre un feu et un triangle
    //
    // Première version : des cônes additifs pleins. Vérifié en jeu, et le
    // verdict était net — un cône vu de face EST un triangle, et sept triangles
    // orange empilés font un origami, pas une flamme. La lueur portée sur le mur
    // était juste ; la forme ne l'était pas.
    //
    // Un dégradé vertical en carte d'opacité supprime l'arête : la flamme est
    // dense en bas, s'évanouit en haut, et ses bords n'existent plus. Seize
    // pixels de haut suffisent — c'est du flou, il n'y a rien à y voir de près.
    const fondu = degradeDeFlamme();

    // 0xff8a2e et non 0xffc46b : en additif, treize cônes qui se recouvrent
    // ADDITIONNENT leur couleur, et un orange clair empilé quatre fois donne du
    // blanc. Vérifié en jeu — le cœur du feu était une tache blanche, et les
    // seules formes encore lisibles étaient les arêtes des cônes. On part donc
    // d'un orange profond, et c'est l'empilement qui fabrique la chaleur.
    const coeur = new THREE.MeshBasicMaterial({
      color: 0xff8a2e, transparent: true, opacity: 0.6, alphaMap: fondu,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    const halo = new THREE.MeshBasicMaterial({
      color: 0xd93a10, transparent: true, opacity: 0.4, alphaMap: fondu,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    const flammes = [];
    for (let i = 0; i < 13; i++) {
      const interieure = i % 3 !== 0;
      const h = hauteur * (interieure ? 0.72 : 0.46) * (0.66 + (i % 4) * 0.13);
      const r = largeur * (interieure ? 0.062 : 0.1);
      const flamme = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6, 1, true),
        interieure ? coeur : halo);
      flamme.position.set(
        ((i * 5) % 13 / 12 - 0.5) * largeur * 0.78, h / 2,
        ((i * 7) % 5 / 4 - 0.5) * 0.34);
      flamme.userData.base = { y: h / 2, h, phase: i * 1.37 };
      flammes.push(flamme);
      groupe.add(flamme);
    }
    // Une braise au sol : sans elle, les flammes flottent au-dessus du carrelage.
    const braise = new THREE.Mesh(
      new THREE.CircleGeometry(largeur * 0.46, 16).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x6b1f08, transparent: true, opacity: 0.85 }));
    braise.position.y = 0.012;
    groupe.add(braise);

    const lueur = new THREE.PointLight(0xff7a2a, 2.6, 7.4, 2);
    lueur.position.y = hauteur * 0.42;
    groupe.add(lueur);

    let vigueur = 1;
    groupe.userData.animer = (temps) => {
      for (const f of flammes) {
        const { y, h, phase } = f.userData.base;
        const bat = 0.78 + 0.22 * Math.sin(temps * 7.3 + phase)
          + 0.12 * Math.sin(temps * 17.1 + phase * 2.3);
        f.scale.set(1 + (bat - 1) * 0.3, bat * vigueur, 1 + (bat - 1) * 0.3);
        f.position.y = y * bat * vigueur;
        f.rotation.z = Math.sin(temps * 3.1 + phase) * 0.17;
        f.visible = vigueur > 0.02;
        void h;
      }
      lueur.intensity = (2.6 + Math.sin(temps * 11.7) * 0.5) * vigueur;
      lueur.visible = vigueur > 0.02;
      braise.material.opacity = 0.85 * (0.35 + 0.65 * vigueur);
    };
    // Céder, pour un feu, c'est MOURIR, pas s'écarter. La braise reste au sol :
    // le joueur doit pouvoir voir où le feu était, sans quoi la salle vaincue
    // ressemble à une salle où il ne s'est rien passé.
    groupe.userData.ceder = (p) => { vigueur = 1 - Math.min(1, Math.max(0, p)); };
    groupe.userData.animer(0);
    return groupe;
  }

  const panneau = new THREE.Mesh(
    new THREE.BoxGeometry(largeur, hauteur, 0.11),
    etat === 'envahi' ? m.panneau_use : m.structure);
  panneau.position.y = hauteur / 2;
  panneau.castShadow = true;
  panneau.receiveShadow = true;
  groupe.add(panneau);

  // Les fixations. Leur FORME est l'indice, et c'est délibérément le seul.
  const fixations = new THREE.Group();
  if (affordance === 'couper') {
    // Sangles : larges, souples, barrant le panneau. On les tranche.
    for (const y of [hauteur * 0.3, hauteur * 0.7]) {
      const sangle = new THREE.Mesh(
        new THREE.BoxGeometry(largeur + 0.14, 0.09, 0.05), m.ossature);
      sangle.position.set(0, y, 0.08);
      sangle.castShadow = true;
      fixations.add(sangle);
    }
  } else if (affordance === 'crocheter') {
    // Un barillet, au centre, à hauteur de main.
    const serrure = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.07, 0.07, 12), m.ossature);
    serrure.rotation.x = Math.PI / 2;
    serrure.position.set(0, hauteur * 0.52, 0.08);
    fixations.add(serrure);
  } else {
    // Boulons d'angle : on fait levier, ou l'on brise. Quatre, aux coins, parce
    // que c'est ainsi qu'on scelle un panneau et que l'œil le reconnaît.
    for (const sx of [-1, 1]) {
      for (const sy of [0.18, 0.82]) {
        const boulon = new THREE.Mesh(
          new THREE.CylinderGeometry(0.045, 0.045, 0.06, 6), m.ossature);
        boulon.rotation.x = Math.PI / 2;
        boulon.position.set(sx * (largeur / 2 - 0.13), hauteur * sy, 0.08);
        fixations.add(boulon);
      }
    }
  }
  groupe.add(fixations);

  // Liseré d'état. Ambre tant que ça tient, éteint une fois cédé : le même
  // langage que les plaques et le casier, pour que le joueur n'ait qu'une règle
  // à retenir — ce qui brille se manipule.
  const liseres = [];
  for (const [l, h, x, y] of [
    [largeur + 0.06, 0.035, 0, hauteur], [largeur + 0.06, 0.035, 0, 0],
  ]) {
    const barre = new THREE.Mesh(new THREE.BoxGeometry(l, h, 0.03),
      new THREE.MeshStandardMaterial({
        color: 0x1c2226, emissive: 0xd8a33a, emissiveIntensity: 0.55,
        roughness: 0.4, metalness: 0.3,
      }));
    barre.position.set(x, y, 0.07);
    liseres.push(barre);
    groupe.add(barre);
  }

  /**
   * Fait céder l'obstacle. `p` va de 0 (intact) à 1 (franchi).
   *
   * Il BASCULE au lieu de disparaître. Un panneau qui s'évapore se lit comme un
   * défaut d'affichage ; un panneau qui tombe vers soi dit ce qui vient de se
   * passer, et laisse une trace au sol qui s'en souvient.
   */
  groupe.userData.ceder = (p) => {
    const t = Math.min(1, Math.max(0, p));
    panneau.rotation.x = t * 1.45;
    panneau.position.set(0, (hauteur / 2) * (1 - t * 0.86), t * hauteur * 0.42);
    fixations.visible = t < 0.08;
    for (const barre of liseres) barre.material.emissiveIntensity = 0.55 * (1 - t);
  };
  groupe.userData.ceder(0);
  return groupe;
}

/**
 * Mobilier d'îlot fabriqué à la main, pour ce que le catalogue n'a pas.
 *
 * ─── Pourquoi fabriquer plutôt que réutiliser ──────────────────────────────
 *
 * Les dix-neuf modèles de `mobilier.js` sont des pièces de LOCAL TECHNIQUE :
 * caisses, fûts, consoles, colonnes de conduits. Elles meublent très bien un
 * atelier, et elles ne diront jamais « réfectoire ». Or une salle qui porte un
 * nom que sa géométrie ne tient pas est précisément ce que le joueur lit comme
 * un décor posé au hasard — le panneau promet un lieu, la pièce en montre un
 * autre.
 *
 * Une table, c'est un plateau et quatre pieds. Il n'y a aucune raison d'aller
 * chercher un GLB, de le télécharger et de le décoder pour six boîtes : ça
 * coûterait plus cher à charger qu'à dessiner, et ça ne serait pas plus beau.
 *
 * Ces pièces entrent dans la MÊME table de modèles que les GLB — `{ racine,
 * facteur }` — donc le poseur de mobilier n'a rien à apprendre, et les îlots
 * déclarés marchent avec les unes comme avec les autres.
 */
export function pieceFabriquee(nom) {
  const m = materiaux();
  const g = new THREE.Group();
  g.name = `ilot_${nom}`;
  const bloc = (l, h, p, x, y, z, mat) => {
    const piece = new THREE.Mesh(new THREE.BoxGeometry(l, h, p), mat);
    piece.position.set(x, y, z);
    piece.castShadow = true;
    piece.receiveShadow = true;
    g.add(piece);
    return piece;
  };

  if (nom === 'table') {
    // 1,80 × 0,78 × 0,74 : les dimensions d'une table de cantine, parce que
    // c'est à ça qu'on la reconnaît. Une table trop petite se lit comme un
    // établi, trop grande comme un comptoir.
    bloc(1.8, 0.055, 0.78, 0, 0.715, 0, m.ossature);
    // Une ceinture sous le plateau : sans elle, quatre pieds et une planche
    // donnent un tréteau, pas un meuble.
    bloc(1.68, 0.07, 0.1, 0, 0.655, 0.3, m.structure);
    bloc(1.68, 0.07, 0.1, 0, 0.655, -0.3, m.structure);
    for (const [sx, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
      bloc(0.06, 0.69, 0.06, sx * 0.8, 0.345, sz * 0.33, m.structure);
    }
    return g;
  }

  if (nom === 'banc') {
    bloc(1.6, 0.05, 0.3, 0, 0.455, 0, m.ossature);
    for (const sx of [-1, 1]) {
      bloc(0.05, 0.43, 0.26, sx * 0.68, 0.215, 0, m.structure);
    }
    return g;
  }

  if (nom === 'paillasse') {
    // Paillasse de laboratoire : plan de travail plein, piètement fermé, une
    // joue de rangement. Plus haute qu'une table (0,90) — c'est un meuble où
    // l'on travaille DEBOUT, et cette différence de hauteur suffit à ce qu'on
    // ne la confonde pas avec une table de réfectoire à deux salles d'écart.
    bloc(1.9, 0.07, 0.72, 0, 0.885, 0, m.ossature);
    bloc(1.78, 0.78, 0.62, 0, 0.46, -0.03, m.structure);
    bloc(0.86, 0.6, 0.58, -0.45, 0.46, 0.01, m.panneau_use ?? m.structure);
    // Une potence et sa tablette : la silhouette qui dit « laboratoire ».
    bloc(0.05, 0.62, 0.05, 0.8, 1.23, -0.3, m.structure);
    bloc(0.52, 0.035, 0.3, 0.6, 1.5, -0.3, m.ossature);
    return g;
  }

  if (nom === 'banque_optique') {
    // Banc optique : un rail lourd sur deux socles, et deux montants. C'est
    // l'objet qui dit « poste optique » sans une ligne de texte.
    bloc(2.2, 0.09, 0.26, 0, 0.845, 0, m.structure);
    for (const sx of [-1, 1]) bloc(0.34, 0.8, 0.5, sx * 0.9, 0.4, 0, m.ossature);
    for (const [sx, h] of [[-0.45, 0.52], [0.5, 0.38]]) {
      bloc(0.07, h, 0.07, sx, 0.89 + h / 2, 0, m.structure);
      bloc(0.2, 0.2, 0.05, sx, 0.89 + h, 0, m.ossature);
    }
    return g;
  }

  return null;
}
