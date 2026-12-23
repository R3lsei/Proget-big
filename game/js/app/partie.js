// partie.js — Assemblage : c'est le seul module autorisé à tout connaître.
//
// Il branche ensemble des pièces qui s'ignorent : le bâtisseur ne sait rien du
// joueur, le joueur ne sait rien des mécanismes, les mécanismes ne savent rien
// du rendu. Tout se rejoint ici, et nulle part ailleurs.

import * as THREE from 'three';
import { RoomEnvironment } from '../../lib/RoomEnvironment.js';

import { CHAMBRES } from '../gameplay/chambres.js';
import {
  receptaclesActifs, circuitOuvert, enclencher, faitsDeChambre,
} from '../gameplay/mecanismes.js';
import {
  creerInventaire, memoriser, materialiser, dematerialiser, contenu, placesRestantes,
  purger,
} from '../gameplay/inventaire.js';
import { chercher } from '../perception/base/index.js';
import { ouvrir as ouvrirCamera, fermer as fermerCamera, estActive } from '../perception/camera.js';
import {
  creerStabilisateur, stabiliser, versEntree, meilleure,
} from '../perception/detecteur.js';
import * as cocossd from '../perception/detecteurs/cocossd.js';
import { batir, departDe, aFranchi } from '../rendering/batisseur.js';
import { ambiance, clignotement, COULEUR_SPOT, enMetres, pieceFabriquee } from '../rendering/kit.js';
import { dehors, soleilDeTempete, cieletSable, PORTEE_VISION } from '../rendering/dehors.js';
import { creerComposeur, redimensionner } from '../rendering/posttraitement.js';
import { PALIERS, ECHANTILLONS, REPOS, palierSuivant, nouvelleFinesse, mediane }
  from '../rendering/finesse.js';
import { semer } from '../rendering/semis.js';
import { chargerEspece, planterSemis, chargerMeuble, poserMobilier } from '../rendering/vegetation.js';
import { MEUBLES, meubler } from '../rendering/mobilier.js';
import { positionIlot } from '../rendering/plan.js';
const PIECES_FABRIQUEES = ['table', 'banc', 'paillasse', 'banque_optique'];
import { depuisCentre } from '../physics/aabb.js';
import { SEMABLES } from '../rendering/semis.js';
import { GLTFLoader } from '../../lib/GLTFLoader.js';
import { DRACOLoader } from '../../lib/DRACOLoader.js';
import {
  creerJoueur, regarder, avancer, basculerPrise, majObjets, occupations,
  objetVise, terminalAPortee, restaurerEgares, HAUTEUR_YEUX,
} from './joueur.js';
import { GABARIT_OBJET } from '../rendering/batisseur.js';
import { avancerPlateforme } from '../physics/plateforme.js';
import {
  etatCinematique, dureeDe, instantDePurge, ENTREE_HALLE, REVEIL,
} from '../rendering/cinematique.js';
import { repliqueDe } from '../gameplay/scenario.js';
import { GABARIT as GABARIT_JOUEUR } from './joueur.js';
import { PORTEE_SAISIE } from '../physics/portage.js';
import {
  // `dureeDe` est renommée : la cinématique en exporte une autre, et les deux
  // noms entraient en collision. Le jeu ne démarrait plus du tout — et les 428
  // tests restaient verts, parce qu'aucun ne charge la page. C'est ce trou que
  // `npm run lancement` comble désormais en ouvrant un vrai navigateur.
  avancerEpreuve, messageDe, dureeDe as dureeEpreuve, bloqueLesMains,
} from '../gameplay/epreuves.js';
import { permet } from '../perception/affordances.js';
import * as son from './son.js';

/** Distance à laquelle on peut agir sur une épreuve, en mètres. */
const PORTEE_EPREUVE = 2.0;

/**
 * Écart de hauteur toléré entre le joueur et le pied d'une épreuve, en mètres.
 *
 * Un peu plus d'un étage de jambe : assez pour qu'un obstacle posé sur une
 * marche reste manipulable, trop peu pour en atteindre un depuis le niveau du
 * dessous.
 */
const MARGE_HAUTEUR_EPREUVE = 1.2;

/** Distance à laquelle on peut lire l'étiquette d'un terminal, en mètres. */
const PORTEE_LECTURE = 2.6;

/** Vitesse d'ouverture de la porte, en fraction par seconde. */
const VITESSE_PORTE = 1.4;

/**
 * Démarre une partie sur une chambre.
 *
 * @param {HTMLCanvasElement} canvas
 * @param {number} indexChambre
 * @returns {object} l'état, exposé pour les tests automatisés
 */
export function demarrer(canvas, indexChambre = 0) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setSize(canvas.clientWidth || 1280, canvas.clientHeight || 720);
  // Finesse de rendu : voir `finesse.js`. On part sous le maximum et on laisse
  // la mesure décider — c'est la machine du joueur qui tranche, pas un pari
  // écrit ici. `plafondFinesse` est ce que l'écran peut montrer ; `PALIERS` dit
  // quelle part on en calcule.
  const compteur = document.createElement('div');
  compteur.id = 'compteur';
  compteur.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:50;'
    + 'font:12px/1.5 ui-monospace,monospace;color:#9ff;background:rgba(0,0,0,.62);'
    + 'padding:6px 9px;border-radius:6px;white-space:pre;display:none;'
    + 'pointer-events:none';
  document.body.appendChild(compteur);

  const plafondFinesse = Math.min(devicePixelRatio, 2);
  const finesse = nouvelleFinesse();
  const appliquerFinesse = () => {
    const ratio = plafondFinesse * PALIERS[finesse.palier];
    renderer.setPixelRatio(ratio);
    image?.composeur?.setPixelRatio?.(ratio);
  };
  renderer.setPixelRatio(plafondFinesse * PALIERS[finesse.palier]);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.78;

  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer)
    .fromScene(new RoomEnvironment(), 0.04).texture;

  // Le désert et sa tempête. Ajoutés à la scène plutôt qu'en fond : une couleur
  // de fond n'a pas d'horizon, donc pas d'échelle, et le dehors se lirait comme
  // un aplat peint sur la vitre au lieu d'un lieu où l'on pourrait aller.
  const exterieur = dehors();
  scene.add(exterieur.groupe);
  scene.fog = exterieur.brume;

  scene.add(soleilDeTempete({ portee: 26 }));
  scene.add(cieletSable());
  scene.add(ambiance());

  // La distance de vision vient du DEHORS, jamais d'un nombre écrit ici : c'est
  // lui qui sait jusqu'où le monde s'étend. Réglée trop court — elle l'a été,
  // à 200 m pour un ciel à 220 — la caméra tranche le dôme et laisse des trous
  // noirs dans le ciel, un défaut qu'on met des semaines à attribuer à sa vraie
  // cause parce qu'il ressemble à un problème de matière.
  const camera = new THREE.PerspectiveCamera(
    72, (canvas.clientWidth || 1280) / (canvas.clientHeight || 720), 0.1, PORTEE_VISION);

  // ─── Reflets ──────────────────────────────────────────────────────────────
  //
  // Une sonde cubique placée au centre de la salle capte ce qui l'entoure, et
  // le résultat devient l'environnement de TOUS les matériaux. La vitre reflète
  // alors le laboratoire, le carrelage poli reflète la baie et le ciel — les
  // reflets des références, qui ne s'inventent pas au réglage.
  //
  // Capturée UNE fois par chambre, pas à chaque image : le décor ne bouge pas,
  // et six rendus de scène par image coûteraient plus cher que tout le reste.
  // Un reflet figé d'un décor figé est exact.
  // Même portée que la caméra du joueur, et pour la même raison : réglée à
  // 150 m, la sonde tranchait le ciel et capturait du NOIR au-dessus de
  // l'horizon. Tout ce que le carrelage poli et la vitre reflétaient d'un peu
  // haut était alors assombri — un reflet faux ne se lit pas comme un bug, il
  // se lit comme un mauvais éclairage, et on cherche des heures du mauvais côté.
  const sonde = new THREE.CubeCamera(0.3, PORTEE_VISION,
    new THREE.WebGLCubeRenderTarget(256, {
      generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter,
    }));
  sonde.position.set(0, 1.7, 0);
  scene.add(sonde);

  /** Recapture l'environnement. À appeler quand le décor a changé. */
  function capterReflets() {
    // L'environnement précédent sert de fond à la capture : un seul rebond,
    // ce qui suffit. Le remettre à zéro avant capturerait une salle noire.
    sonde.update(renderer, scene);
    scene.environment = sonde.renderTarget.texture;
  }

  // Réassignés à chaque chambre. Ce sont des `let` et non des `const` parce que
  // le jeu ENCHAÎNE désormais les chambres dans la même page : tout recharger
  // en rouvrant l'URL perdrait la sacoche, qui doit survivre à toute la partie.
  let chambre; let bati; let depart; let joueur; let objets;
  /** Distance parcourue depuis le dernier pas entendu, en mètres. */
  let distanceMarchee = 0;

  const intentions = {
    avancer: false, reculer: false, gauche: false, droite: false, sauter: false,
  };
  // Les touches ZQSD d'un clavier français correspondent aux codes physiques
  // WASD : on écoute `code` et non `key`, sinon la disposition du clavier
  // changerait les commandes.
  const TOUCHES = {
    KeyW: 'avancer', KeyS: 'reculer', KeyA: 'gauche', KeyD: 'droite', Space: 'sauter',
    ArrowUp: 'avancer', ArrowDown: 'reculer', ArrowLeft: 'gauche', ArrowRight: 'droite',
  };

  const etat = {
    scene, camera, renderer,
    ouverture: 0, ouverte: false, actifs: new Set(),
    enclenches: new Set(),
    // Créé UNE fois, hors du chargement de chambre : ce que le joueur a montré
    // à sa caméra lui appartient pour toute la partie. Le remettre à zéro à
    // chaque porte franchie punirait le joueur d'avoir progressé.
    inventaire: creerInventaire(),
    indexChambre: 0,
    termine: false,
    dernierMessage: '',
  };
  // Exposé APRÈS la création de l'état : l'affectation figurait au-dessus de sa
  // déclaration, ce que `const` interdit. Le module se chargeait, la page
  // restait noire, et rien ne le disait — c'est exactement le cas que le témoin
  // de démarrage sait maintenant distinguer.
  etat.capterReflets = capterReflets;

  // ─── Végétation ───────────────────────────────────────────────────────────
  //
  // Les modèles se chargent une seule fois pour toute la partie, en arrière-plan.
  // La chambre s'affiche AVANT eux : attendre huit cents kilo-octets de plantes
  // pour montrer une pièce jouable ferait patienter le joueur devant un écran
  // noir, alors que rien du jeu n'en dépend. La verdure apparaît quand elle est
  // prête, et le décor procédural tient la place en attendant.
  const especes = new Map();
  const meubles = new Map();
  // Les pièces fabriquées entrent dans la même table que les modèles chargés,
  // et tout de suite : elles ne dépendent d'aucun téléchargement, donc une
  // salle meublée d'îlots est complète dès la première image, là où les GLB
  // arrivent au fil de l'eau.
  for (const nom of PIECES_FABRIQUEES) {
    const racine = pieceFabriquee(nom);
    // ─── Le contrat complet, et pas la moitié ───────────────────────────────
    //
    // `poserMobilier` lit cinq champs : `racine`, `facteur`, `centreX`,
    // `centreZ` et `poserSurZero`. Les trois derniers servent à recentrer un
    // GLB dont l'origine est quelconque. Une pièce fabriquée est déjà centrée
    // et posée sur zéro — mais OMETTRE les champs n'est pas la même chose que
    // les mettre à zéro : `pose.x + undefined` vaut NaN, et un maillage à NaN
    // ne lève aucune erreur, ne s'affiche nulle part, et se compte quand même
    // dans la scène. Les sept îlots du réfectoire étaient bien là, bien
    // nommés, bien construits, et tous à NaN.
    if (racine) {
      meubles.set(nom, { racine, facteur: 1, centreX: 0, centreZ: 0, poserSurZero: 0 });
    }
  }
  let verdurePosee = null;
  let mobilierPose = null;
  let ilotsSolides = [];

  /** Sème et plante la verdure de la chambre en place. */
  function verdir() {
    if (!especes.size) return;
    if (verdurePosee) {
      verdurePosee.traverse((noeud) => noeud.geometry?.dispose?.());
      verdurePosee.parent?.remove(verdurePosee);
    }
    // La graine dérive de l'identifiant de chambre : chaque salle a SON jardin,
    // le même à chaque partie. Un décor qui change à chaque chargement rend
    // tout défaut visuel irreproductible.
    const graine = [...chambre.id].reduce((s, c) => s + c.charCodeAt(0), 0);
    verdurePosee = planterSemis(semer(chambre, { depart, graine }), especes);
    bati.groupe.add(verdurePosee);

    if (mobilierPose) {
      mobilierPose.parent?.remove(mobilierPose);
      mobilierPose = null;
    }
    if (meubles.size) {
      mobilierPose = poserMobilier(meubler(chambre, { depart, graine }), meubles);
      bati.groupe.add(mobilierPose);
    }
    // ─── Un îlot ARRÊTE le joueur ────────────────────────────────────────────
    //
    // Tout le mobilier du jeu est décoratif : on le traverse. Contre un mur
    // personne ne s'en aperçoit — on ne marche pas dans les murs. Au MILIEU
    // d'une pièce, une table qu'on traverse n'est pas du décor, c'est un
    // défaut, et le joueur le lit comme tel en une seconde.
    //
    // Les colliders se recalculent ici, et pas une fois pour toutes : la
    // chambre change à chaque salle franchie, et une boîte oubliée du niveau
    // précédent serait un mur invisible — le pire bogue de collision qui soit,
    // parce qu'il ne se voit nulle part.
    ilotsSolides = (chambre.ilots ?? []).map((decl) => {
      const pos = positionIlot(chambre, decl);
      return depuisCentre(pos.x, pos.hauteur / 2, pos.z,
        pos.demiX * 2, pos.hauteur, pos.demiZ * 2);
    });
    // La verdure fait partie de ce que la vitre reflète : on recapte une fois
    // qu'elle est en place, sinon les reflets montreraient une salle vide.
    capterReflets();
  }

  etat.especesChargees = 0;
  etat.verdureEnErreur = null;
  (async () => {
    const draco = new DRACOLoader().setDecoderPath('./lib/draco/');
    const chargeur = new GLTFLoader().setDRACOLoader(draco);
    // En parallèle, pas l'une après l'autre. Dix-neuf modèles chargés en série
    // attendaient chacun le décodage Draco du précédent : deux espèces prêtes
    // au bout de douze secondes, pour huit cents kilo-octets au total. Le
    // navigateur sait mener plusieurs requêtes de front, et le décodage occupe
    // ses ouvriers de fond ; le faire attendre ne servait personne.
    await Promise.all([
      ...SEMABLES.map(async ({ espece }) => {
        const charge = await chargerEspece(espece, chargeur, './');
        if (charge) especes.set(espece, charge);
        etat.especesChargees = especes.size;
      }),
      ...MEUBLES.map(async (descripteur) => {
        const charge = await chargerMeuble(descripteur, chargeur, './');
        if (charge) meubles.set(descripteur.nom, charge);
        etat.meublesCharges = meubles.size;
      }),
    ]);
    verdir();
  })().catch((erreur) => {
    // Une promesse rejetée sans `catch` disparaît sans un mot : la verdure ne
    // s'affiche pas, le jeu tourne, et rien n'indique où chercher. On l'expose
    // dans l'état, où le test de navigateur peut la lire.
    etat.verdureEnErreur = String(erreur);
    console.warn('Verdure indisponible :', erreur);
  });

  /**
   * Charge une chambre, en remplaçant celle en place.
   *
   * Ce qui est conservé et ce qui est jeté n'est pas un détail d'implémentation
   * mais une règle de jeu : la sacoche traverse les chambres, les mécanismes
   * non. Un terminal piraté dans la salle de réveil n'a aucun sens dans la
   * serre.
   */
  // ─── Cinématique ──────────────────────────────────────────────────────────
  //
  // Un seul état, trois règles. Elle se passe à n'importe quelle touche ; elle
  // ne bloque jamais la simulation plus que sa durée ; et elle est le SEUL
  // endroit d'où la sacoche se purge, pour que la purge et son éclair soient le
  // même événement aux yeux du joueur.
  let plan = null;

  function lancerCinematique(sequence) {
    // L'horloge de la séquence est la SIENNE, prise au démarrage. La dériver du
    // pas de la boucle ne marche pas : la toute première image après un
    // chargement de chambre porte tout le temps du chargement, et la séquence
    // sautait d'un coup à sa dernière image. Bornée, elle traînait sur les
    // machines lentes ; non bornée, elle s'évaporait. Le bon repère n'était ni
    // l'un ni l'autre : c'est l'instant où elle commence.
    // `debut` est laissé VIDE : l'horloge part à la première image réellement
    // affichée, pas à la construction de la chambre. Bâtir la halle et capturer
    // ses reflets prend plusieurs secondes, pendant lesquelles l'écran de
    // chargement est encore là — la séquence s'y jouait en entier, et le joueur
    // reprenait la main sans avoir rien vu.
    plan = sequence ? { sequence, temps: 0, debut: null, purgeFaite: false } : null;
    etat.cinematique = plan;
    if (!sequence) rendreLaMain();
  }

  function rendreLaMain() {
    plan = null;
    etat.cinematique = null;
    if (etat.surCinematique) etat.surCinematique({ voile: 0, eclair: 0, texte: '' });
  }

  /** Avance la séquence d'une image. Renvoie vrai tant qu'elle a la main. */
  function avancerCinematique() {
    if (!plan) return false;
    if (plan.debut === null) plan.debut = performance.now();
    plan.temps = (performance.now() - plan.debut) / 1000;
    const vue = etatCinematique(plan.sequence, plan.temps);

    // La purge tombe sur l'éclair, une seule fois. Les objets déjà matérialisés
    // repartent avec — sinon le joueur garderait dans la salle des objets que
    // sa sacoche ne connaît plus, ce qui est le pire des deux états.
    if (!plan.purgeFaite && plan.temps >= instantDePurge(plan.sequence)) {
      purger(etat.inventaire);
      plan.purgeFaite = true;
    }

    camera.position.set(...vue.position);
    camera.lookAt(...vue.cible);
    if (etat.surCinematique) etat.surCinematique(vue);

    if (plan.temps >= dureeDe(plan.sequence)) { rendreLaMain(); return false; }
    return true;
  }

  /** Passe la séquence. La purge a lieu quand même : elle n'est pas optionnelle. */
  function passerCinematique() {
    if (!plan) return false;
    if (!plan.purgeFaite) purger(etat.inventaire);
    rendreLaMain();
    return true;
  }
  etat.passerCinematique = passerCinematique;

  function chargerChambre(index) {
    if (bati) {
      scene.remove(bati.groupe);
      // Les géométries sont propres à la chambre et occupent la mémoire de la
      // carte graphique jusqu'à libération explicite ; les matières, elles, sont
      // PARTAGÉES par le kit — les libérer viderait la chambre suivante.
      bati.groupe.traverse((noeud) => noeud.geometry?.dispose());
    }
    // Les objets invoqués repartent dans la sacoche : leur maillage appartenait
    // à la chambre qu'on vient de quitter, et les laisser comptés occuperait des
    // places pour des objets qui n'existent plus.
    for (const corps of objets ?? []) {
      if (corps.invoque) dematerialiser(etat.inventaire, corps.nom);
    }

    chambre = CHAMBRES[index];
    bati = batir(chambre);
    scene.add(bati.groupe);
    // Le sable s'écarte sous le gouffre de la salle. Sans cela, le terrain du
    // désert — un plan de 340 m posé à 35 cm sous le plancher — traverse la
    // fosse, et l'on voit du sable orange au fond d'un trou de laboratoire. Le
    // joueur avait raison de parler d'un « sol dupliqué » : deux sols
    // occupaient bien le même endroit, simplement l'un venait du dehors.
    exterieur.creuser(chambre.gouffre ? {
      xMin: enMetres(chambre.gouffre.xMin),
      xMax: enMetres(chambre.gouffre.xMax),
      zMin: enMetres(chambre.gouffre.zMin),
      zMax: enMetres(chambre.gouffre.zMax),
    } : null);
    depart = departDe(chambre);
    verdir();
    joueur = creerJoueur(depart);
    objets = [...bati.objets.values()];

    etat.chambre = chambre;
    etat.bati = bati;
    etat.joueur = joueur;
    etat.objets = objets;
    etat.indexChambre = index;
    etat.actifs = new Set();
    etat.enclenches = new Set();
    etat.ouverture = 0;
    etat.ouverte = false;
    etat.faits = new Set();
    // Les épreuves vaincues sont des faits ACQUIS, comme les terminaux : un
    // panneau descellé ne se rescelle pas derrière le joueur.
    etat.vaincues = new Set();
    capterReflets();

    // La cinématique d'entrée, s'il y en a une pour cette chambre. Lancée APRÈS
    // la capture des reflets : la caméra de la séquence traverse la salle, et
    // elle doit voir un décor déjà éclairé.
    // Chaque salle nomme SA cinématique. Le champ était un booléen — il ne
    // pouvait donc désigner qu'une seule séquence pour tout le jeu, et la
    // deuxième à écrire aurait forcé à le réécrire de toute façon.
    lancerCinematique({ reveil: REVEIL, entree_halle: ENTREE_HALLE }[chambre.cinematique] ?? null);
    etat.dites = new Set();
    etat.replique = null;
    /** Secondes écoulées depuis que le joueur a la main. Horloge du récit. */
    etat.secondesRecit = 0;
    /** Instant, sur cette horloge, où la prochaine réplique peut partir. */
    etat.repliqueLibreA = 0;
  }
  etat.chargerChambre = chargerChambre;

  chargerChambre(indexChambre);

  // La chaîne d'image est construite APRÈS la première chambre : sa passe de
  // rendu capture la scène et la caméra, qui doivent exister.
  const image = creerComposeur(renderer, scene, camera, {
    largeur: canvas.clientWidth || 1280, hauteur: canvas.clientHeight || 720,
  });
  etat.image = image;
  etat.redimensionner = (largeur, hauteur) => {
    renderer.setSize(largeur, hauteur);
    camera.aspect = largeur / hauteur;
    camera.updateProjectionMatrix();
    redimensionner(image, largeur, hauteur);
  };

  /**
   * Une seule touche pour agir, et l'ordre des priorités compte.
   *
   * Déclencher un terminal passe AVANT prendre ou poser : le joueur qui approche
   * son téléphone d'une console veut la pirater, pas lâcher son téléphone
   * dessus. L'ordre inverse rendrait le piratage presque impossible à déclencher.
   */
  /**
   * Objets que la main peut atteindre : tout, sauf ce qu'un casier fermé garde.
   *
   * Un casier à moitié ouvert ne rend pas encore son contenu : le seuil est haut
   * pour que le joueur voie le rideau se lever AVANT de pouvoir se servir, ce
   * qui lie la cause à l'effet au lieu de les faire coïncider.
   */
  function atteignables() {
    // ─── Les mains liées ne ramassent rien ──────────────────────────────────
    //
    // C'est la première leçon du jeu, et elle doit être PHYSIQUE : tant que les
    // liens tiennent, viser un objet ne donne rien. L'expliquer par un message
    // sans l'appliquer serait pire que de ne rien dire — le joueur croirait à
    // une commande qui ne répond pas.
    if (mainsLiees()) return [];
    return objets.filter((corps) => !corps.enferme
      || (bati.casiers?.get(corps.enferme)?.progression ?? 0) > 0.75);
  }

  /** Une épreuve encore debout bloque-t-elle les mains du joueur ? */
  function mainsLiees() {
    for (const [, e] of bati.epreuves ?? []) {
      if (!e.vaincue && bloqueLesMains(e)) return true;
    }
    return false;
  }

  /**
   * L'épreuve à portée du joueur, ou `null`.
   *
   * La plus proche, jamais la première trouvée : deux obstacles côte à côte
   * doivent se traiter dans l'ordre où on les atteint, sinon le joueur croit
   * que le jeu ignore ce qu'il vise.
   */
  function epreuveAPortee() {
    let meilleure = null;
    let distanceMin = PORTEE_EPREUVE;
    for (const [, e] of bati.epreuves ?? []) {
      if (e.vaincue) continue;
      // La HAUTEUR compte autant que la distance au sol. Un obstacle en
      // mezzanine serait sinon à portée depuis le rez-de-chaussée, et l'on
      // viendrait à bout d'une grille d'étage en restant dessous — exactement
      // le défaut qu'avait la porte surélevée de la halle avant qu'`aFranchi`
      // ne regarde la hauteur.
      if (Math.abs(joueur.y - (e.y ?? 0)) > MARGE_HAUTEUR_EPREUVE) continue;
      const d = Math.hypot(joueur.x - e.x, joueur.z - e.z);
      if (d < distanceMin) { distanceMin = d; meilleure = e; }
    }
    return meilleure;
  }

  function agir() {
    const cible = terminalAPortee(joueur, bati.terminaux);
    if (cible && !etat.enclenches.has(cible.instance)) {
      etat.enclenches = enclencher(etat.enclenches, cible.instance);
      etat.dernierMessage = `${cible.instance} enclenché.`;
      son.terminalEnclenche();
      return { action: 'enclenche', terminal: cible.instance };
    }

    const resultat = basculerPrise(joueur, atteignables(), bati.receptacles, PORTEE_SAISIE);
    if (resultat.action === 'rien') son.refus(); else son.prise();
    etat.dernierMessage = {
      pris: () => `Vous prenez ${resultat.objet}.`,
      pose: () => `${resultat.objet} repose sur ${resultat.receptacle}.`,
      lache: () => `Vous lâchez ${resultat.objet}.`,
      rien: () => 'Rien à portée.',
    }[resultat.action]();
    return resultat;
  }
  etat.agir = agir;

  /**
   * Enregistre un objet reconnu par la caméra.
   *
   * Le scan ne fait qu'ajouter à la mémoire : rien n'apparaît dans la salle
   * tant que le joueur ne le décide pas. Matérialiser d'office encombrerait la
   * pièce et retirerait au joueur le choix du moment.
   */
  etat.memoriser = (nom) => {
    const resultat = memoriser(etat.inventaire, chercher(nom));

    // ─── Le moment où la caméra sert enfin ──────────────────────────────────
    //
    // Montrer un objet qui coupe libère les poignets, sur-le-champ, sans rien
    // ramasser — ce que des mains liées interdisent de toute façon. C'est la
    // promesse du lien neural du Sujet 23 tenue littéralement : ce que tu
    // montres, on te le matérialise, et il agit.
    //
    // Les épreuves qui BLOQUENT seules se règlent ainsi. Une grille scellée, au
    // contraire, demandera toujours d'aller sur place et de peiner : sans quoi
    // scanner deviendrait une télécommande universelle, et le monde cesserait
    // d'avoir une épaisseur.
    if (resultat.ajoute) son.scanReussi();
    const entree = chercher(nom);
    let libere = null;
    if (entree) {
      for (const [id, e] of bati.epreuves ?? []) {
        if (e.vaincue || !bloqueLesMains(e)) continue;
        if (!permet(e.affordance, entree.proprietes)) continue;
        e.vaincue = true;
        e.avancement = 1;
        e.ceder(1);
        etat.vaincues.add(id);
        libere = `${entree.nom} — ${e.libelle} sectionnés.`;
      }
    }
    // La libération passe AVANT l'accusé de réception du scan : « liens
    // sectionnés » est l'événement, « mémorisé » n'en est que la mécanique.
    etat.dernierMessage = libere ?? (resultat.ajoute
      ? `${nom} mémorisé — invocable à tout moment.`
      : `${nom} : ${resultat.raison}.`);
    return resultat;
  };

  /**
   * Fait apparaître un objet mémorisé devant le joueur.
   *
   * Devant lui et non dans ses mains : l'objet doit être ramassé comme les
   * autres, pour que la caméra reste une façon d'obtenir un objet et non une
   * façon de contourner le jeu.
   */
  etat.invoquer = (nom) => {
    const resultat = materialiser(etat.inventaire, nom);
    if (!resultat.ok) {
      etat.dernierMessage = `Impossible : ${resultat.raison}.`;
      return resultat;
    }
    const taille = resultat.objet.proprietes.includes('lourd') ? 0.32 : 0.24;
    const maillage = new THREE.Mesh(
      new THREE.BoxGeometry(taille, taille, taille),
      new THREE.MeshStandardMaterial({ color: 0x6ad4b0, roughness: 0.5 }));
    maillage.castShadow = true;
    bati.groupe.add(maillage);

    const corps = {
      nom, proprietes: resultat.objet.proprietes,
      x: joueur.x - Math.sin(joueur.yaw) * 1.1, y: 0.6,
      z: joueur.z - Math.cos(joueur.yaw) * 1.1,
      vy: 0, auSol: false, maillage, invoque: true,
      gabarit: { rayon: taille / 2, hauteur: taille },
    };
    objets.push(corps);
    etat.dernierMessage = `${nom} matérialisé.`;
    return { ok: true, corps };
  };

  /** Renvoie un objet invoqué à l'inventaire, libérant une place. */
  etat.renvoyer = (nom) => {
    const index = objets.findIndex((c) => c.invoque && c.nom === nom);
    if (index < 0) return false;
    if (joueur.porte === objets[index]) joueur.porte = null;
    bati.groupe.remove(objets[index].maillage);
    objets.splice(index, 1);
    dematerialiser(etat.inventaire, nom);
    return true;
  };

  // ─── Caméra ───────────────────────────────────────────────────────────────
  //
  // Le scan MÉMORISE, il ne matérialise pas. Faire apparaître l'objet d'office
  // encombrerait la salle et retirerait au joueur le choix du moment — or c'est
  // ce choix qui fait de la caméra une mécanique et non un distributeur.

  const vision = { flux: null, modele: null, stabilisateur: creerStabilisateur(), actif: false };
  etat.vision = vision;

  /** Allume la caméra et charge le détecteur. Idempotent. */
  etat.ouvrirScanner = async (video) => {
    if (!vision.modele) {
      etat.dernierMessage = 'Chargement du module de reconnaissance…';
      try {
        vision.modele = await cocossd.charger({});
      } catch (erreur) {
        etat.dernierMessage = `Reconnaissance indisponible : ${erreur.message}`;
        return { ok: false };
      }
    }
    if (!estActive(vision.flux)) {
      const resultat = await ouvrirCamera({});
      if (!resultat.ok) {
        etat.dernierMessage = resultat.raison;
        return resultat;
      }
      vision.flux = resultat.flux;
      if (video) { video.srcObject = vision.flux; await video.play().catch(() => {}); }
    }
    vision.actif = true;
    vision.stabilisateur = creerStabilisateur();
    etat.dernierMessage = 'Montrez un objet à la caméra.';
    return { ok: true };
  };

  /** Éteint réellement la caméra : pistes arrêtées, pas seulement détachées. */
  etat.fermerScanner = (video) => {
    fermerCamera(vision.flux);
    vision.flux = null;
    vision.actif = false;
    if (video) video.srcObject = null;
    return true;
  };

  /**
   * Analyse une image et mémorise ce qui se confirme.
   *
   * La stabilisation est ici et non dans le détecteur : c'est une règle de jeu
   * — « il faut montrer l'objet un instant » — pas une propriété du modèle.
   */
  etat.analyser = async (source) => {
    if (!vision.modele || !source) return { etat: 'inactif' };
    const detections = await cocossd.detecter(vision.modele, source);
    const entree = versEntree(meilleure(detections), cocossd.traduire);
    vision.stabilisateur = stabiliser(vision.stabilisateur, entree?.nom ?? null);

    if (!entree) return { etat: 'rien' };
    if (!vision.stabilisateur.confirme) {
      return { etat: 'hesite', nom: entree.nom, serie: vision.stabilisateur.serie };
    }
    const memorise = etat.memoriser(entree.nom);
    vision.stabilisateur = creerStabilisateur();
    return { etat: memorise.ajoute ? 'memorise' : 'connu', nom: entree.nom };
  };

  etat.inventaireVisible = () => ({
    connus: contenu(etat.inventaire).map((o) => o.nom),
    places: placesRestantes(etat.inventaire),
  });

  addEventListener('keydown', (e) => {
    // N'IMPORTE QUELLE touche passe la cinématique, et elle ne fait rien
    // d'autre ce coup-là : à la deuxième partie, personne ne veut revoir douze
    // secondes de plan qu'il connaît, et la touche de saut ne doit pas faire
    // sauter le joueur au moment où il reprend la main.
    if (passerCinematique()) { e.preventDefault(); return; }
    if (TOUCHES[e.code]) { intentions[TOUCHES[e.code]] = true; e.preventDefault(); }
    // E devient aussi un MAINTIEN. Un obstacle ne cède pas à un appui : on y
    // passe du temps, et c'est ce temps qui distingue le bon outil du moyen de
    // fortune. L'appui bref garde son rôle — prendre, poser, enclencher.
    if (e.code === 'KeyE') { intentions.effort = true; if (!e.repeat) agir(); }
    // F : le compteur. « Ça rame » n'est pas une mesure ; 38 images par seconde
    // en est une, et c'est la seule qui existe sur la machine du joueur — ici,
    // le rendu logiciel ne sait rien dire des vraies cartes graphiques.
    if (e.code === 'KeyF' && !e.repeat) {
      etat.compteurVisible = !etat.compteurVisible;
      compteur.style.display = etat.compteurVisible ? 'block' : 'none';
    }
  });
  addEventListener('keyup', (e) => {
    if (TOUCHES[e.code]) intentions[TOUCHES[e.code]] = false;
    if (e.code === 'KeyE') intentions.effort = false;
  });
  canvas.addEventListener('click', () => {
    // Le son démarre ICI, au premier clic, et nulle part ailleurs. Les
    // navigateurs refusent de produire du son sans geste du joueur — et ils le
    // refusent EN SILENCE : un contexte audio créé au chargement naît suspendu
    // et ne joue rien, sans la moindre erreur à déboguer.
    son.demarrerSon();
    // Firefox renvoie `undefined` au lieu d'une promesse : l'appel doit être
    // défensif, faute de quoi le jeu plante au premier clic (B-007).
    const demande = canvas.requestPointerLock?.();
    if (demande?.catch) demande.catch(() => {});
  });
  addEventListener('mousemove', (e) => {
    if (document.pointerLockElement === canvas) {
      regarder(joueur, e.movementX, e.movementY);
    }
  });

  /** Avance la simulation d'un pas. Séparée de la boucle pour être testable. */
  function pas(dt) {
    // Une passerelle déployée devient un sol ; rentrée, elle n'existe plus.
    // Recomposer la liste à chaque pas coûte peu et évite qu'un pont rentré
    // reste marchable — le pire des deux mondes.
    // ─── Les élévateurs, AVANT tout le reste ────────────────────────────────
    //
    // Ils bougent le sol. Il faut donc les déplacer — et emporter qui est
    // dessus — avant que la gravité et la résolution de collisions n'aient leur
    // mot à dire, sinon le joueur est traité comme flottant au-dessus d'un vide
    // qui, une microseconde plus tard, sera un plancher.
    //
    // Leur consigne vient des faits du pas PRÉCÉDENT : un tour de retard,
    // invisible à l'œil, et cela évite une dépendance circulaire entre « où est
    // l'élévateur » et « quels mécanismes sont actifs », qui dépend de qui pèse
    // sur quelle plaque, qui dépend de où est l'élévateur.
    for (const [id, lift] of bati.elevateurs ?? []) {
      // Trois états. Elle ne descend QUE si le levage est déverrouillé et que
      // rien ne pèse sur la plaque ; partout ailleurs elle est en haut. Une
      // simple condition à deux états la faisait descendre dès la première
      // image, sans qu'on ait rien piraté.
      const faits = etat.faits ?? new Set();
      const descend = circuitOuvert(lift.deverrouillage, faits)
        && !(lift.rappel && circuitOuvert(lift.rappel, faits));
      const consigne = descend ? lift.bas : lift.haut;

      // Le délai d'avertissement. Il court à chaque CHANGEMENT de consigne, et
      // il est annulé si la consigne change de nouveau — reprendre l'objet sur
      // la plaque doit arrêter le départ, pas le retarder.
      if (consigne !== lift.consignePrecedente) {
        lift.consignePrecedente = consigne;
        lift.attente = Math.abs(consigne - lift.hauteur) > 1e-4 ? lift.delai : 0;
      }
      if (lift.attente > 0) {
        lift.attente = Math.max(0, lift.attente - dt);
        lift.gyrophare?.(true, etat.secondes ?? 0);
        continue;
      }
      lift.gyrophare?.(Math.abs(lift.hauteur - consigne) > 1e-4, etat.secondes ?? 0);

      const { hauteur } = avancerPlateforme(
        lift.forme, lift.hauteur, consigne, lift.vitesse, dt,
        [{ corps: joueur, gabarit: GABARIT_JOUEUR },
          ...objets.map((corps) => ({ corps, gabarit: corps.gabarit ?? GABARIT_OBJET }))]);
      lift.hauteur = hauteur;
      lift.placer(hauteur);
      if (Math.abs(hauteur - lift.haut) < 0.02) etat.deployees?.add(id);
    }

    // Une passerelle déployée devient un sol ; rentrée, elle n'existe plus.
    // Recomposer la liste à chaque pas coûte peu et évite qu'un pont rentré
    // reste marchable — le pire des deux mondes.
    const obstacles = [...bati.colliders, ...ilotsSolides];
    for (const [id, pont] of bati.passerelles) {
      if ((pont.progression ?? 0) > 0.98) obstacles.push(pont.collider);
    }
    // Le tablier de chaque élévateur, à sa hauteur du moment.
    for (const [, lift] of bati.elevateurs ?? []) obstacles.push(lift.boite(lift.hauteur));
    // Les vantaux, à leur position du moment. La porte n'arrêtait PERSONNE : on
    // sortait d'une salle non résolue en marchant droit dedans, ce qui rendait
    // toutes les énigmes facultatives. Recalculés à chaque pas pour la même
    // raison que le pont — une pièce qui bouge ne peut pas avoir de collision
    // figée à la construction.
    obstacles.push(...bati.porte.empreinte(etat.ouverture));

    const avantX = joueur.x; const avantZ = joueur.z;
    avancer(joueur, intentions, obstacles, dt);
    // Les pas se comptent en DISTANCE, pas en temps : un joueur qui pousse
    // contre un mur ne marche pas, et un jeu qui le fait quand même marteler le
    // sol se trahit immédiatement.
    if (joueur.auSol) {
      distanceMarchee += Math.hypot(joueur.x - avantX, joueur.z - avantZ);
      if (distanceMarchee > 2.1) { distanceMarchee = 0; son.pas(); }
    }
    majObjets(joueur, objets, obstacles, dt);

    const egares = restaurerEgares(joueur, objets, depart);
    for (const nom of egares.rendus) {
      const index = objets.findIndex((c) => c.invoque && c.nom === nom);
      if (index >= 0) bati.groupe.remove(objets[index].maillage);
      dematerialiser(etat.inventaire, nom);
    }
    if (egares.objets.length) {
      etat.dernierMessage = `${egares.objets.join(', ')} remonté du gouffre.`;
    } else if (egares.rendus.length) {
      etat.dernierMessage = `${egares.rendus.join(', ')} rendu à l'inventaire.`;
    } else if (egares.joueurTombe) {
      etat.dernierMessage = 'Vous êtes tombé. Rien n\'est perdu.';
    }

    etat.actifs = receptaclesActifs(occupations(joueur, objets, bati.receptacles));
    for (const [instance, recep] of bati.receptacles) {
      recep.socle.userData.signaler(etat.actifs.has(instance));
    }

    // Les faits d'une chambre sont de trois natures — réceptacles maintenus,
    // terminaux enclenchés, passerelles déployées — mais la grammaire n'en voit
    // qu'un seul ensemble. C'est ce qui permet à une sortie de les mélanger sans
    // une ligne de code supplémentaire.
    // Les élévateurs entrent dans le même sac que les passerelles : ils
    // produisent un fait selon la même condition, c'est ce qui a permis au
    // vérificateur de les comprendre sans rien apprendre de neuf.
    // Les épreuves entrent dans le même sac que les terminaux : elles produisent
    // un fait acquis. Rien de neuf pour le reste du jeu, qui sait déjà
    // raisonner sur des faits — c'est tout l'intérêt de n'avoir qu'un seul
    // vocabulaire pour les mécanismes.
    // Un son par transition. Comparer à l'image précédente plutôt que sonner
    // l'état évite le bourdonnement d'un jeu qui bipe soixante fois par
    // seconde — et garantit qu'un son important reste audible.
    for (const instance of etat.actifs) {
      if (!etat.actifsPrecedents?.has(instance)) son.plaqueEnfoncee();
    }
    for (const instance of etat.actifsPrecedents ?? []) {
      if (!etat.actifs.has(instance)) son.plaqueRelachee();
    }
    etat.actifsPrecedents = new Set(etat.actifs);

    const faits = faitsDeChambre(
      etat.actifs, new Set([...etat.enclenches, ...etat.vaincues]),
      [...bati.passerelles, ...(bati.elevateurs ?? [])]);
    for (const [instance, terminal] of bati.terminaux) {
      terminal.borne.userData.signaler(etat.enclenches.has(instance));
    }

    etat.deployees = new Set();
    for (const [id, pont] of bati.passerelles) {
      const sortie = faits.has(id) ? 1 : 0;
      pont.progression = (pont.progression ?? 0)
        + Math.sign(sortie - (pont.progression ?? 0))
          * Math.min(Math.abs(sortie - (pont.progression ?? 0)), dt);
      pont.deployer(pont.progression);
      if (pont.progression > 0.98) etat.deployees.add(id);
    }
    // Les casiers suivent les faits, comme les passerelles. Ils n'ouvrent aucun
    // passage : ils rendent un objet ATTEIGNABLE, ce que le vérificateur sait
    // déjà exprimer par les zones. Rien de neuf à lui apprendre, donc.
    for (const [id, coffret] of bati.casiers ?? []) {
      const cible = circuitOuvert(coffret.condition, faits) ? 1 : 0;
      coffret.progression += Math.sign(cible - coffret.progression)
        * Math.min(Math.abs(cible - coffret.progression), dt * 1.2);
      coffret.ouvrir(coffret.progression);
    }
    etat.faits = faits;

    // ─── La voix du Dr Lenoir ───────────────────────────────────────────────
    //
    // Accrochée aux FAITS, jamais à une horloge : un récit minuté double le
    // rythme du joueur, et coupe celui qui va vite autant qu'il devance celui
    // qui cherche. Muette pendant la cinématique — deux voix à la fois, dont
    // l'une commente ce que l'autre montre, et l'on n'entend ni l'une ni l'autre.
    if (!etat.cinematique) {
      // L'horloge du RÉCIT n'est pas celle de la partie. `etat.secondes` tourne
      // pendant la cinématique : à la fin du réveil elle marque déjà huit
      // secondes, si bien que toute réplique conditionnée à « au bout de sept
      // secondes » était éligible avant que le joueur n'ait fait un pas. Le
      // récit se compte donc depuis l'instant où l'on reprend la main.
      etat.secondesRecit += dt;

      // Et deux répliques ne se chevauchent pas. Sans ce délai, la première et
      // la deuxième partaient à une image d'intervalle : le sous-titre affichait
      // l'une pendant un soixantième de seconde avant que l'autre ne l'écrase, et
      // la voix de synthèse coupait la première au premier mot.
      if (etat.secondesRecit >= etat.repliqueLibreA) {
        const replique = repliqueDe(chambre.id, {
          secondes: etat.secondesRecit, faits, actifs: etat.actifs,
          vaincues: etat.vaincues, enclenches: etat.enclenches, ouverte: etat.ouverte,
        }, etat.dites);
        if (replique) {
          etat.dites.add(replique.id);
          etat.replique = replique.texte;
          son.dire(replique.texte);
          // Le temps de la dire : même base que le sous-titre, pour que l'oreille
          // et l'œil ne se contredisent pas. Plus une respiration.
          etat.repliqueLibreA = etat.secondesRecit
            + Math.max(3, replique.texte.length / 16) + 0.9;
        }
      }
    }

    const ouverteAvant = etat.ouverte;
    etat.ouverte = circuitOuvert(chambre.sortie, faits);
    if (etat.ouverte && !ouverteAvant) son.porteOuverte();
    const cible = etat.ouverte ? 1 : 0;
    // La porte s'anime au lieu de sauter : un changement instantané se lit comme
    // un défaut d'affichage, pas comme une conséquence de ce qu'on vient de faire.
    etat.ouverture += Math.sign(cible - etat.ouverture)
      * Math.min(Math.abs(cible - etat.ouverture), VITESSE_PORTE * dt);
    bati.porte.ouvrir(etat.ouverture);

    // Franchir la porte fait passer à la chambre suivante.
    //
    // Sans cela, la porte s'ouvrait sur le VIDE : il n'y a pas de sol au-delà du
    // mur, le joueur tombait, et le jeu le remettait au départ en annonçant
    // « rien n'est perdu ». La récompense d'avoir résolu la salle était une
    // chute. Le test se fait ici, dans le pas de simulation, parce que le joueur
    // commence à tomber dès le pas suivant.
    if (etat.ouverte && !etat.termine && aFranchi(joueur, chambre)) {
      const suivante = etat.indexChambre + 1;
      if (suivante < CHAMBRES.length) {
        chargerChambre(suivante);
        etat.dernierMessage = `${chambre.titre}.`;
        return;   // le reste du pas concernait la chambre qu'on vient de quitter
      }
      // Dernière chambre : on ramène le joueur en deçà du seuil. Le laisser
      // passer le ferait tomber dans le vide, et le message de chute
      // remplacerait aussitôt celui de victoire — on finirait le jeu par un
      // échec affiché.
      etat.termine = true;
      Object.assign(joueur, { x: depart.x, y: depart.y, z: depart.z, vy: 0 });
      etat.dernierMessage = 'Vous êtes sorti du complexe. Fin de la démonstration.';
    }

    camera.position.set(joueur.x, joueur.y + HAUTEUR_YEUX, joueur.z);
    camera.rotation.set(joueur.pitch, joueur.yaw, 0, 'YXZ');
    // Les objets encore sous clé ne sont ni visables ni prenables. Ils existent
    // physiquement — ils tombent, ils reposent — mais la main ne les atteint
    // pas : c'est ce qui rend la chaîne du casier obligatoire plutôt que
    // décorative.
    // ─── Les épreuves ────────────────────────────────────────────────────────
    //
    // Un obstacle cède à un EFFORT CONTINU, pas à un appui. C'est ce qui rend
    // le bon outil désirable sans rendre le moyen de fortune impossible : la
    // jauge se remplit d'un coup avec un couteau, lentement avec une arête de
    // tôle, et le joueur le voit au lieu qu'on le lui dise.
    const epreuve = epreuveAPortee();
    etat.epreuve = null;
    for (const [id, e] of bati.epreuves ?? []) {
      const active = e === epreuve && intentions.effort === true;
      e.avancement = avancerEpreuve(e.avancement, e, joueur.porte, dt, active);
      if (!e.vaincue && e.avancement >= 1) {
        e.vaincue = true;
        etat.vaincues.add(id);
        etat.dernierMessage = `${e.libelle} — cédé.`;
        son.obstacleCede();
      }
      // L'obstacle bascule au rythme de l'effort : le joueur VOIT son travail
      // avancer dans le monde, pas seulement dans une barre d'interface.
      e.ceder(e.vaincue ? 1 : e.avancement * 0.18);
    }
    // Le grincement suit l'effort en continu : c'est le seul son du jeu qui ne
    // soit pas un événement, parce qu'il doit faire SENTIR la différence entre
    // un bon outil et un moyen de fortune pendant qu'elle dure.
    son.effort(epreuve?.avancement ?? 0,
      Boolean(epreuve) && intentions.effort === true && !epreuve.vaincue);

    if (epreuve) {
      etat.epreuve = {
        libelle: epreuve.libelle,
        message: messageDe(epreuve, joueur.porte),
        avancement: epreuve.avancement,
        possible: Number.isFinite(dureeEpreuve(epreuve, joueur.porte?.proprietes ?? [])),
      };
    }

    etat.vise = objetVise(joueur, atteignables(), PORTEE_SAISIE)?.nom ?? null;

    // ─── Notes de service ────────────────────────────────────────────────────
    //
    // Elles étaient écrites dans les chambres depuis le début et RIEN ne les
    // affichait : j'avais posé le champ sans jamais brancher sa lecture. Une
    // donnée que personne ne lit est pire qu'une donnée absente — on la croit
    // livrée. Elles se lisent en s'approchant d'un terminal, sans rien tenir :
    // c'est la voie diégétique annoncée, celle qui récompense la curiosité là
    // où l'aide du panneau, elle, se demande.
    etat.note = null;
    for (const [instance, terminal] of bati.terminaux) {
      const note = chambre.notes?.[instance];
      if (!note) continue;
      const b = terminal.boite;
      const d = Math.hypot(
        joueur.x - (b.minX + b.maxX) / 2, joueur.z - (b.minZ + b.maxZ) / 2);
      if (d < PORTEE_LECTURE) { etat.note = note; break; }
    }
  }
  etat.pas = pas;

  /**
   * Pas de simulation fixe, découplé de l'affichage.
   *
   * Sans lui, la distance parcourue dépend de la fréquence d'images : chaque
   * image applique un pas borné, donc une machine à 20 images par seconde
   * déplace le joueur deux fois moins vite qu'une à 60. Le premier essai en
   * navigateur l'a montré — 0,84 m parcourus là où il en fallait 3.
   * Un pas fixe rend le jeu identique partout, ce qui compte d'autant plus que
   * la cible est 120 images par seconde sans l'imposer.
   */
  const PAS_FIXE = 1 / 120;
  /** Au-delà, on abandonne le retard : rattraper une seconde d'un coup gèlerait
   *  la page et téléporterait le joueur. */
  const RETARD_MAX = 0.25;

  let precedent = performance.now();
  let accumulateur = 0;
  /** Horodatage du rendu précédent, pour mesurer le temps d'une image. Il lui
   *  faut sa propre variable : `precedent` est remis à jour en haut de boucle,
   *  et vaudrait donc toujours zéro une fois l'image rendue. */
  let dernierRendu = 0;

  function boucle(maintenant) {
    // Le compteur du renderer se remet à zéro à CHAQUE `render`, et la chaîne
    // de post-traitement en fait quatre par image : lu à la fin, il ne montre
    // que la dernière passe — un rectangle, deux triangles. On prend donc la
    // main sur la remise à zéro pour mesurer l'image entière, ombres comprises.
    renderer.info.autoReset = false;
    renderer.info.reset();
    accumulateur += Math.min((maintenant - precedent) / 1000, RETARD_MAX);
    precedent = maintenant;
    // Pendant une cinématique, la simulation est GELÉE. Pas ralentie : gelée.
    // La faire tourner en arrière-plan laisserait la gravité, les plaques et
    // les élévateurs agir sans que le joueur puisse rien y faire — et il
    // reprendrait la main dans un état qu'il n'a pas produit.
    //
    // Elle a sa propre horloge, prise à son démarrage, et n'emprunte rien au
    // pas de simulation. Celui-ci est bridé pour que la physique survive à un
    // à-coup, ce qui allongeait la séquence sur les machines lentes ; le
    // débrider la faisait au contraire s'évaporer, la première image après un
    // chargement portant tout le temps du chargement. Une cinématique dure ce
    // qu'elle annonce, quelle que soit la carte graphique — c'est tout.
    const enPlan = avancerCinematique();
    if (enPlan) {
      accumulateur = 0;
    } else {
      while (accumulateur >= PAS_FIXE) {
        pas(PAS_FIXE);
        accumulateur -= PAS_FIXE;
      }
    }
    // On rend par le composeur, jamais par le renderer : `renderer.render`
    // afficherait la scène brute et court-circuiterait toute la chaîne, sans
    // erreur ni avertissement. L'image serait simplement fade.
    // Le ciel avance avec l'horloge du navigateur, pas avec le pas de
    // simulation : la tempête n'est pas du jeu, elle est de l'ambiance, et rien
    // du gameplay ne doit en dépendre.
    const secondes = maintenant / 1000;
    exterieur.animer(secondes);

    // Les épreuves qui bougent — le feu, pour l'instant. Sur l'horloge du
    // navigateur comme le ciel, et non sur le pas de simulation : une flamme
    // est de l'ambiance, et rien du gameplay ne doit dépendre de sa phase.
    for (const epreuve of bati.epreuves.values()) {
      epreuve.groupe?.userData?.animer?.(secondes);
    }

    // L'éclairage vacille. Tout le circuit ensemble : une baisse de tension
    // touche la ligne entière, et des tubes clignotant chacun de son côté se
    // liraient comme un effet plutôt que comme une panne.
    const facteur = clignotement(secondes, etat.indexChambre + 1);
    for (const { lumiere, intensite } of bati.eclairage.lumieres) {
      lumiere.intensity = intensite * facteur;
    }
    bati.eclairage.matiere.color.copy(COULEUR_SPOT).multiplyScalar(facteur);
    etat.eclairage = facteur;
    // Horloge d'ambiance, partagée avec les mécanismes qui battent — le
    // gyrophare de l'élévateur en particulier. Une seconde source de temps le
    // ferait battre à un rythme différent des lumières, et deux clignotements
    // désaccordés se lisent comme un défaut d'affichage.
    etat.secondes = secondes;
    image.composeur.render();

    // ─── On mesure APRÈS avoir rendu ────────────────────────────────────────
    //
    // Le temps d'une image ne se connaît qu'une fois l'image faite. On observe
    // donc l'écart entre deux passages ici, et on ne décide qu'au bout de
    // `ECHANTILLONS` images — jamais sur une seule, qui ne dit rien.
    const ecartImage = dernierRendu > 0 ? maintenant - dernierRendu : 0;
    dernierRendu = maintenant;
    if (ecartImage > 0) {
      finesse.mesures.push(ecartImage);
      if (finesse.mesures.length > ECHANTILLONS) finesse.mesures.shift();
    }
    finesse.repos = Math.max(0, finesse.repos - ecartImage / 1000);
    const vise = palierSuivant(finesse);
    if (vise !== finesse.palier) {
      // Descendre, c'est constater que le palier qu'on quitte est trop lourd
      // POUR CETTE MACHINE. On s'en souvient : sans ça, la règle de montée le
      // reprendrait, il s'effondrerait de nouveau, et la netteté battrait sous
      // les yeux du joueur sans jamais se fixer.
      if (vise < finesse.palier) finesse.plafond = vise;
      finesse.palier = vise;
      appliquerFinesse();
      // On repart d'une page blanche : les images qui suivent sont lentes à
      // cause de la réallocation des cibles de rendu, pas à cause de la scène.
      finesse.mesures.length = 0;
      finesse.repos = REPOS;
    }
    etat.finesse = PALIERS[finesse.palier];
    if (etat.compteurVisible && finesse.mesures.length > 4) {
      const ms = mediane(finesse.mesures);
      // La PIRE image, autant que la médiane : 60 images par seconde avec un
      // à-coup à 120 ms et 60 images par seconde bien régulières se lisent
      // pareil sur une moyenne, et ne se jouent pas du tout pareil. C'est
      // l'à-coup qu'on ressent comme « ça rame », pas la cadence.
      const pire = Math.max(...finesse.mesures);
      compteur.textContent =
        `${Math.round(1000 / ms)} images/s   ${ms.toFixed(1)} ms`
        + `   (pire ${pire.toFixed(0)} ms)\n`
        + `finesse ${PALIERS[finesse.palier]} x ${plafondFinesse}`
        + ` = ${(PALIERS[finesse.palier] * plafondFinesse).toFixed(2)}\n`
        + `${renderer.info.render.calls} appels  `
        + `${(renderer.info.render.triangles / 1000).toFixed(0)}k triangles`;
    }

    requestAnimationFrame(boucle);
  }
  requestAnimationFrame(boucle);

  return etat;
}
