// vegetation.js — Vraies plantes, instanciées (T-021).
//
// Trois tentatives de feuillage procédural ont produit, dans l'ordre : du
// confetti vert, un feu d'artifice, puis des roseaux clairsemés. La structure
// était juste — feuilles sur tiges, tiges enracinées séparément — mais une
// plante générée par formule ne fait pas illusion. Le problème n'était pas le
// réglage, c'était l'approche.
//
// Ce module charge de vrais modèles et les répète par instanciation.
//
// ─── Pourquoi ne pas simplement cloner le modèle ─────────────────────────────
// `gltf.scene.clone()` par plante donne autant d'appels de dessin que de plantes.
// Trente plantes dans une chambre coûteraient trente fois le prix d'une. On
// extrait donc géométrie et matériau du modèle chargé pour bâtir un
// `InstancedMesh` : trente plantes coûtent alors le prix d'une.
//
// ─── Repli assumé ────────────────────────────────────────────────────────────
// Si les modèles sont absents ou que le réseau manque, le feuillage procédural
// de `kit.js` reprend la main. Une chambre laide reste jouable ; une chambre qui
// ne charge pas ne l'est pas.

import * as THREE from 'three';
import { geometrieMousse, materiaux } from './kit.js';

/** Espèces disponibles, et ce qu'elles racontent du lieu. */
export const ESPECES = Object.freeze({
  plante_pot: {
    fichier: 'models/vegetation/plante-pot.glb',
    hauteur: 0.84,
    // CC-BY 4.0 : l'attribution doit apparaître dans le jeu, pas seulement dans
    // le dépôt. Voir models/vegetation/CREDITS.md.
    attributionRequise: true,
    usage: 'soigne',
  },
  plante_pot_loin: {
    // Même plante, simplifiée à 12 %. Le premier rendu massé atteignait
    // 5,7 millions de triangles pour trente-six plantes — le modèle de près est
    // détaillé pour être vu de près, pas répété au fond d'une salle.
    fichier: 'models/vegetation/plante-pot-loin.glb',
    hauteur: 0.84,
    attributionRequise: true,
    usage: 'soigne',
  },
  fleurs_vase: {
    fichier: 'models/vegetation/fleurs-vase.glb',
    hauteur: 0.42,
    attributionRequise: false,
    usage: 'soigne',
  },

  // ─── Lot Stylized Nature (Quaternius) ─────────────────────────────────────
  //
  // CC0 1.0 : domaine public, aucune attribution exigée. C'est la meilleure
  // licence possible pour un jeu qu'on veut publier — celle qui ne crée aucune
  // dette. Les crédits restent écrits par correction, pas par obligation.
  //
  // Dix-neuf modèles retenus sur les soixante-huit du lot. Le reste est
  // constitué d'arbres de plein champ de plusieurs mètres, sans emploi dans un
  // complexe sous verrière à 3,6 m sous plafond. Tout importer parce que c'est
  // gratuit n'aurait alourdi le jeu que de fichiers jamais vus.
  herbe_courte: {
    fichier: 'models/vegetation/herbe-courte.glb',
    emprise: 0.74,
    hauteur: 1.33,
    attributionRequise: false,
    usage: 'envahi',
  },
  herbe_haute: {
    fichier: 'models/vegetation/herbe-haute.glb',
    emprise: 0.99,
    hauteur: 1.87,
    attributionRequise: false,
    usage: 'envahi',
  },
  herbe_fine_courte: {
    fichier: 'models/vegetation/herbe-fine-courte.glb',
    emprise: 1.32,
    hauteur: 1.07,
    attributionRequise: false,
    usage: 'envahi',
  },
  herbe_fine_haute: {
    fichier: 'models/vegetation/herbe-fine-haute.glb',
    emprise: 1.59,
    hauteur: 1.67,
    attributionRequise: false,
    usage: 'envahi',
  },
  trefle_1: {
    fichier: 'models/vegetation/trefle-1.glb',
    emprise: 0.8,
    hauteur: 1.14,
    attributionRequise: false,
    usage: 'envahi',
  },
  trefle_2: {
    fichier: 'models/vegetation/trefle-2.glb',
    emprise: 0.85,
    hauteur: 1.26,
    attributionRequise: false,
    usage: 'envahi',
  },
  fougere: {
    fichier: 'models/vegetation/fougere.glb',
    emprise: 9.05,
    hauteur: 2.69,
    attributionRequise: false,
    usage: 'envahi',
  },
  plante_1: {
    fichier: 'models/vegetation/plante-1.glb',
    emprise: 1.39,
    hauteur: 1.01,
    attributionRequise: false,
    usage: 'envahi',
  },
  plante_1_grande: {
    fichier: 'models/vegetation/plante-1-grande.glb',
    emprise: 3.13,
    hauteur: 3.76,
    attributionRequise: false,
    usage: 'envahi',
  },
  plante_7: {
    fichier: 'models/vegetation/plante-7.glb',
    emprise: 1.05,
    hauteur: 0.33,
    attributionRequise: false,
    usage: 'envahi',
  },
  plante_7_grande: {
    fichier: 'models/vegetation/plante-7-grande.glb',
    emprise: 1.36,
    hauteur: 0.3,
    attributionRequise: false,
    usage: 'envahi',
  },
  buisson: {
    fichier: 'models/vegetation/buisson.glb',
    emprise: 1.97,
    hauteur: 1.58,
    attributionRequise: false,
    usage: 'envahi',
  },
  buisson_fleuri: {
    fichier: 'models/vegetation/buisson-fleuri.glb',
    emprise: 1.97,
    hauteur: 1.58,
    attributionRequise: false,
    usage: 'envahi',
  },
  champignon: {
    fichier: 'models/vegetation/champignon.glb',
    emprise: 0.78,
    hauteur: 0.46,
    attributionRequise: false,
    usage: 'envahi',
  },
  fleurs_3: {
    fichier: 'models/vegetation/fleurs-3.glb',
    emprise: 1.59,
    hauteur: 2.05,
    attributionRequise: false,
    usage: 'envahi',
  },
  fleurs_4: {
    fichier: 'models/vegetation/fleurs-4.glb',
    emprise: 1.78,
    hauteur: 2.49,
    attributionRequise: false,
    usage: 'envahi',
  },
  caillou_1: {
    fichier: 'models/vegetation/caillou-1.glb',
    emprise: 0.5,
    hauteur: 0.1,
    attributionRequise: false,
    usage: 'envahi',
  },
  caillou_2: {
    fichier: 'models/vegetation/caillou-2.glb',
    emprise: 0.48,
    hauteur: 0.1,
    attributionRequise: false,
    usage: 'envahi',
  },
  // Produite par le code : le lot n'a pas de mousse, et une mousse est une
  // tache au sol, pas un objet. Elle porte les mêmes champs que les espèces
  // chargées pour que le semis n'ait pas à connaître la différence.
  mousse: {
    procedurale: true,
    emprise: 0.9,
    hauteur: 0.04,
    attributionRequise: false,
    usage: 'envahi',
  },
  rocher: {
    fichier: 'models/vegetation/rocher.glb',
    emprise: 3.23,
    hauteur: 2.26,
    attributionRequise: false,
    usage: 'envahi',
  },
});

const chargees = new Map();

/**
 * Parties instanciables d'un modèle : une géométrie, un matériau, une transformation.
 *
 * Un modèle glTF est un arbre de maillages ; l'instanciation travaille sur des
 * maillages plats. On aplatit donc l'arbre en appliquant les transformations
 * parentes, sans quoi les feuilles se retrouveraient à l'origine et le pot
 * ailleurs.
 */
function extraireParties(racine) {
  const parties = [];
  racine.updateMatrixWorld(true);
  racine.traverse((noeud) => {
    if (!noeud.isMesh) return;
    parties.push({
      geometrie: noeud.geometry,
      materiau: noeud.material,
      locale: noeud.matrixWorld.clone(),
    });
  });
  return parties;
}

/**
 * Charge une espèce. Renvoie `null` plutôt que de lever si elle est indisponible.
 *
 * Un modèle manquant ne doit pas empêcher de jouer : c'est une dégradation
 * visuelle, pas une panne. L'appelant se rabat sur le feuillage procédural.
 */
export async function chargerEspece(nom, chargeur, base = '') {
  if (chargees.has(nom)) return chargees.get(nom);
  const espece = ESPECES[nom];
  if (!espece) return null;

  // Une espèce procédurale n'a pas de fichier : on la fabrique. Elle passe
  // ensuite par exactement le même chemin que les autres — même cache, même
  // instanciation, même contrat.
  if (espece.procedurale) {
    const charge = {
      nom, ...espece,
      parties: [{
        geometrie: geometrieMousse({ rayon: espece.emprise / 2, graine: 7 }),
        materiau: materiaux().mousse,
        locale: new THREE.Matrix4(),
      }],
    };
    chargees.set(nom, charge);
    return charge;
  }

  try {
    const gltf = await chargeur.loadAsync(base + espece.fichier);
    const parties = extraireParties(gltf.scene);
    for (const partie of parties) {
      partie.materiau.side = THREE.DoubleSide;
      partie.materiau.shadowSide = THREE.DoubleSide;
    }
    const charge = { nom, ...espece, parties };
    chargees.set(nom, charge);
    return charge;
  } catch (erreur) {
    console.warn(`Végétation : « ${nom} » indisponible, repli procédural.`, erreur.message);
    chargees.set(nom, null);
    return null;
  }
}

/** Générateur déterministe, identique à celui du kit : un décor doit être reproductible. */
function hasard(graine) {
  let etat = graine >>> 0;
  return () => {
    etat = (etat * 1664525 + 1013904223) >>> 0;
    return etat / 4294967296;
  };
}

/**
 * Massif de plantes : une espèce répétée, en instances.
 *
 * @param {object} espece   résultat de `chargerEspece`
 * @param {object} options  nombre, étendue, échelle, aplatissement, graine
 * @returns {THREE.Group}   un groupe coûtant autant d'appels que le modèle a de parties
 */
export function massif(espece, {
  nombre = 6, etendue = 1, echelle = 1, aplatissement = 1, graine = 1,
} = {}) {
  const groupe = new THREE.Group();
  groupe.name = `massif_${espece.nom}_${nombre}`;

  const suivant = hasard(graine);
  const placements = [];
  for (let i = 0; i < nombre; i++) {
    const pose = new THREE.Matrix4();
    const facteur = echelle * (0.75 + suivant() * 0.5);
    pose.compose(
      new THREE.Vector3(
        (suivant() - 0.5) * 2 * etendue,
        0,
        (suivant() - 0.5) * 2 * etendue * aplatissement),
      // Rotation autour de la verticale seulement : une plante couchée sur le
      // flanc trahit immédiatement la répétition.
      new THREE.Quaternion().setFromAxisAngle(
        new THREE.Vector3(0, 1, 0), suivant() * Math.PI * 2),
      new THREE.Vector3(facteur, facteur, facteur));
    placements.push(pose);
  }

  for (const partie of espece.parties) {
    const instances = new THREE.InstancedMesh(
      partie.geometrie, partie.materiau, nombre);
    instances.castShadow = true;
    instances.receiveShadow = true;
    for (let i = 0; i < nombre; i++) {
      instances.setMatrixAt(i, placements[i].clone().multiply(partie.locale));
    }
    instances.instanceMatrix.needsUpdate = true;
    groupe.add(instances);
  }
  return groupe;
}

/**
 * Charge un modèle quelconque et le met à la taille voulue.
 *
 * Mesuré à la pose, pas déclaré à l'avance. Les modèles viennent de lots
 * modelés pour d'autres pièces que les nôtres, et une taille écrite à la main
 * est un pari — c'est ce pari qui avait donné des fleurs plus larges qu'une
 * plaque de pression. La boîte englobante ne se trompe jamais.
 */
/** Borne un décalage à l'échelle du modèle : au-delà, c'est une erreur. */
function borner(valeur, echelle) {
  const limite = echelle * 0.75;
  return Math.max(-limite, Math.min(limite, valeur));
}

export async function chargerMeuble(descripteur, chargeur, base = '') {
  if (chargesMeubles.has(descripteur.nom)) return chargesMeubles.get(descripteur.nom);
  try {
    const gltf = await chargeur.loadAsync(base + descripteur.fichier);
    const racine = gltf.scene;
    racine.updateMatrixWorld(true);
    const boite = new THREE.Box3().setFromObject(racine);
    const hauteur = Math.max(1e-3, boite.max.y - boite.min.y);
    const charge = {
      ...descripteur,
      racine,
      // Facteur ramenant le modèle à sa taille de jeu, et décalage remettant sa
      // base à zéro : un modèle dont l'origine n'est pas au sol s'enfoncerait
      // ou flotterait, et cela varie d'un fichier à l'autre.
      // Contraint par les DEUX dimensions. Mettre à l'échelle par la seule
      // hauteur avait déjà donné des fleurs plus larges qu'une plaque de
      // pression ; ici, un décal mural de deux centimètres d'épaisseur visé à
      // quarante-cinq était gonflé vingt-deux fois et barrait la salle. Le
      // même piège, à trois semaines d'intervalle, parce que la leçon était
      // dans un commentaire au lieu d'être dans le code partagé.
      // La HAUTEUR commande, la largeur ne fait que garde-fou. Contraindre les
      // deux à égalité écrasait les meubles à soixante centimètres : un modèle
      // large et bas voyait sa largeur décider, et la console de laboratoire
      // arrivait à hauteur de genou. La tolérance de 1,8 laisse chaque meuble
      // atteindre sa taille voulue, tout en rattrapant le cas extrême — un
      // décal de deux centimètres d'épaisseur, que la seule hauteur gonflait
      // vingt-deux fois.
      facteur: Math.min(
        descripteur.hauteurVisee / hauteur,
        (descripteur.largeur * 1.8) / Math.max(1e-3, Math.max(
          boite.max.x - boite.min.x, boite.max.z - boite.min.z))),
      poserSurZero: -boite.min.y,
      // Recentrage horizontal. Ces modèles ont chacun leur origine où l'auteur
      // l'a laissée — au coin, au centre de la pale, ailleurs. Posés par leur
      // origine, ils atterrissaient à côté de leur emplacement : le ventilateur
      // s'est retrouvé au milieu de la salle, le panneau de signalétique en
      // travers d'un angle. Ce n'était pas le placement qui était faux, c'était
      // le point par lequel on les tenait.
      // Borné à la demi-largeur du meuble. Un modèle dont l'origine est très
      // loin de sa géométrie produirait sinon un décalage de plusieurs mètres,
      // et la pièce partirait au milieu de la salle au lieu de rejoindre son
      // mur — c'est ce qui ramenait le ventilateur au centre de la chambre.
      // Recentrer doit corriger un défaut d'origine, jamais déplacer un meuble.
      centreX: borner(-(boite.min.x + boite.max.x) / 2, hauteur),
      centreZ: borner(-(boite.min.z + boite.max.z) / 2, hauteur),
    };
    chargesMeubles.set(descripteur.nom, charge);
    return charge;
  } catch (erreur) {
    console.warn(`Mobilier : « ${descripteur.nom} » indisponible.`, erreur.message);
    chargesMeubles.set(descripteur.nom, null);
    return null;
  }
}

const chargesMeubles = new Map();

/**
 * Matérialise un ameublement calculé par `mobilier.js`.
 *
 * Par clonage et non par instanciation : les meubles sont peu nombreux et tous
 * différents, là où la végétation répète quelques espèces des dizaines de fois.
 * Instancier ce qui n'est pas répété ajoute de la complexité sans rien gagner.
 */
export function poserMobilier(ameublement, meubles) {
  const groupe = new THREE.Group();
  groupe.name = 'mobilier';

  // ─── Un meuble posé quarante fois coûtait quarante appels de dessin ───────
  //
  // Le semis regroupe ses plantes par espèce depuis toujours, et le commentaire
  // de `planterSemis` dit exactement pourquoi : « cinquante plantes de six
  // espèces coûtent six appels, pas cinquante ». Le mobilier, lui, clonait
  // chaque exemplaire — quatre-vingt-treize maillages dans la halle de
  // maintenance, redessinés une seconde fois par la passe d'ombre, soit plus de
  // la moitié des appels de toute la salle.
  //
  // La leçon était écrite à vingt lignes d'ici, dans ce même fichier, et elle
  // n'avait pas traversé la fonction d'à côté. Même remède : un lot par modèle,
  // et la pose de chaque exemplaire passe dans sa matrice d'instance.
  const parMeuble = new Map();
  for (const pose of ameublement) {
    if (!meubles.has(pose.meuble)) continue;
    if (!parMeuble.has(pose.meuble)) parMeuble.set(pose.meuble, []);
    parMeuble.get(pose.meuble).push(pose);
  }

  for (const [nom, poses] of parMeuble) {
    const modele = meubles.get(nom);
    const placements = poses.map((pose) => matricePose(pose, modele));

    // Le modèle a sa propre hiérarchie. On ramène chaque maillage dans le
    // repère de sa racine : c'est ce décalage interne, composé avec la pose,
    // qui donne la matrice de l'instance.
    modele.racine.updateMatrixWorld(true);
    const versRacine = new THREE.Matrix4().copy(modele.racine.matrixWorld).invert();

    modele.racine.traverse((noeud) => {
      if (!noeud.isMesh) return;
      // Un maillage à plusieurs matériaux ne s'instancie pas : three.js ne
      // sait dessiner qu'un matériau par lot. On le clone alors comme avant,
      // plutôt que de le perdre en silence.
      if (Array.isArray(noeud.material)) {
        for (const placement of placements) {
          const copie = noeud.clone();
          copie.applyMatrix4(new THREE.Matrix4()
            .multiplyMatrices(placement, new THREE.Matrix4()
              .multiplyMatrices(versRacine, noeud.matrixWorld)));
          copie.castShadow = true;
          copie.receiveShadow = true;
          groupe.add(copie);
        }
        return;
      }
      const interne = new THREE.Matrix4()
        .multiplyMatrices(versRacine, noeud.matrixWorld);
      const lot = new THREE.InstancedMesh(
        noeud.geometry, noeud.material, placements.length);
      lot.name = `lot_${nom}`;
      placements.forEach((placement, i) => {
        lot.setMatrixAt(i, new THREE.Matrix4()
          .multiplyMatrices(placement, interne));
      });
      lot.instanceMatrix.needsUpdate = true;
      lot.castShadow = true;
      lot.receiveShadow = true;
      groupe.add(lot);
    });
  }
  return groupe;
}

/** La matrice monde d'un exemplaire : échelle du modèle, orientation, place. */
function matricePose(pose, modele) {
  const piece = new THREE.Object3D();
  piece.scale.setScalar(modele.facteur);
  // ─── L'ORDRE des rotations, et pourquoi il décidait de tout ─────────────
  //
  // Un marquage mural est modelé À PLAT. Il faut donc le redresser (X) puis
  // l'orienter vers son mur (Y). Le code posait `rotation.y` puis
  // `rotation.x`, et l'ordre d'Euler par défaut (XYZ) compose R = Rx·Ry :
  // le redressement s'appliquait EN DERNIER, dans le repère du monde. Quel
  // que soit le mur, la normale finissait donc sur le même axe, et tous les
  // panneaux regardaient le nord — de face sur un mur, de tranche sur les
  // autres, où ils se lisaient comme des objets flottants.
  //
  // En 'YXZ', la composition devient R = Ry·Rx : on redresse dans le repère
  // local, puis on tourne le tout. C'est l'ordre qu'il fallait, et il ne se
  // devine pas à l'écran — un panneau mal orienté ressemble à un panneau mal
  // POSÉ, et on va corriger sa position pendant des heures.
  piece.rotation.set(pose.debout ? -Math.PI / 2 : 0, pose.rotation, 0, 'YXZ');
  // Le décalage de recentrage subit la rotation comme le reste du modèle.
  const decalage = new THREE.Vector3(
    modele.centreX * modele.facteur, 0, modele.centreZ * modele.facteur)
    .applyAxisAngle(new THREE.Vector3(0, 1, 0), pose.rotation);
  piece.position.set(
    pose.x + decalage.x,
    pose.y + modele.poserSurZero * modele.facteur,
    pose.z + decalage.z);
  piece.updateMatrix();
  return piece.matrix.clone();
}

/**
 * Plante un semis : une InstancedMesh par espèce, quel qu'en soit le nombre.
 *
 * Le semis vient de `semis.js`, qui a déjà répondu à la seule question qui
 * compte — où est-ce qu'une plante a le droit de pousser. Ici on ne décide plus
 * rien, on matérialise : mélanger placement et rendu remettrait la contrainte
 * de sol dans un module que l'on ne peut pas tester sans WebGL.
 *
 * @param {{espece:string,x:number,z:number,rotation:number,echelle:number}[]} semis
 * @param {Map<string, object>} especes  espèces chargées, par nom
 * @returns {THREE.Group}
 */
export function planterSemis(semis, especes) {
  const groupe = new THREE.Group();
  groupe.name = 'verdure';

  // Regroupement par espèce : cinquante plantes de six espèces coûtent six
  // appels de dessin, pas cinquante. C'est la différence entre une salle
  // verdoyante à 120 images par seconde et la même à 30.
  const parEspece = new Map();
  for (const pousse of semis) {
    if (!parEspece.has(pousse.espece)) parEspece.set(pousse.espece, []);
    parEspece.get(pousse.espece).push(pousse);
  }

  for (const [nom, pousses] of parEspece) {
    const espece = especes.get(nom);
    // Un modèle absent dégrade le décor, il n'interrompt pas la partie : on
    // saute l'espèce. Le jeu reste jouable avec moins de verdure, ce qui vaut
    // infiniment mieux qu'un écran noir.
    if (!espece) continue;

    const poses = pousses.map((p) => {
      // `echelle` arrive déjà mise à l'échelle du jeu : c'est `semis.js` qui a
      // calculé le facteur, parce que c'est lui qui a réservé la place au sol.
      // Le recalculer ici ferait diverger l'espace réservé et l'espace occupé.
      const facteur = p.echelle;
      return new THREE.Matrix4().compose(
        new THREE.Vector3(p.x, 0, p.z),
        // Rotation autour de la verticale seulement : une plante couchée sur le
        // flanc trahit immédiatement la répétition.
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.rotation),
        new THREE.Vector3(facteur, facteur, facteur));
    });

    for (const partie of espece.parties) {
      const instances = new THREE.InstancedMesh(
        partie.geometrie, partie.materiau, poses.length);
      instances.castShadow = true;
      instances.receiveShadow = true;
      for (let i = 0; i < poses.length; i++) {
        instances.setMatrixAt(i, poses[i].clone().multiply(partie.locale));
      }
      instances.instanceMatrix.needsUpdate = true;
      groupe.add(instances);
    }
  }
  return groupe;
}

/**
 * Espèces chargées qui exigent une attribution dans le jeu.
 *
 * Sert à alimenter l'écran de crédits automatiquement. Une attribution tenue à
 * la main finit toujours par diverger de ce que le jeu embarque réellement —
 * et une licence qu'on ne respecte plus se découvre juste avant une publication.
 */
export function attributionsRequises() {
  return [...chargees.values()]
    .filter((espece) => espece && espece.attributionRequise)
    .map((espece) => espece.nom);
}
