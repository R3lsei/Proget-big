// Verrouille la garantie de résolubilité (T-014).
//
// Ce module est le filet du projet : c'est lui qui empêchera de livrer une salle
// impossible. Un filet troué est pire que pas de filet — il donne l'assurance
// sans la protection. Ces tests vérifient donc autant qu'il ACCEPTE les salles
// solubles qu'il REFUSE les insolubles, avec une attention particulière au cas
// qui distingue une vraie preuve d'une vérification naïve : un seul objet pour
// deux mécanismes simultanés.

import test from 'node:test';
import assert from 'node:assert/strict';

import { chercher } from '../../game/js/perception/base/index.js';
import { CHAMBRES } from '../../game/js/gameplay/chambres.js';
import {
  MAX_RECEPTACLES, objetsCapables, coupler, verifierSalle, verifierParcours,
  zonesAtteintes,
} from '../../game/js/gameplay/resolubilite.js';
import { objetsActivant } from '../../game/js/gameplay/mecanismes.js';
import { solPresent, positionCasier, PROFONDEUR_CASIER } from '../../game/js/rendering/plan.js';
import { enMetres } from '../../game/js/rendering/kit.js';

const catalogue = (...noms) => noms.map(chercher);

// ─── Couplage ───────────────────────────────────────────────────────────────

test('deux exigences reçoivent deux objets distincts', () => {
  const affectation = coupler([
    { id: 'a', candidats: ['brique', 'caillou'] },
    { id: 'b', candidats: ['brique', 'caillou'] },
  ]);
  assert.equal(affectation.size, 2);
  assert.notEqual(affectation.get('a'), affectation.get('b'));
});

test('deux exigences pour un seul objet restent incomplètes', () => {
  // Le cas fondateur : chaque exigence est satisfaisable seule, l'ensemble ne
  // l'est pas. Une vérification naïve dirait « solubles toutes les deux ».
  const affectation = coupler([
    { id: 'a', candidats: ['brique'] },
    { id: 'b', candidats: ['brique'] },
  ]);
  assert.equal(affectation.size, 1);
});

test('le couplage reloge un occupant plutôt que d\'échouer', () => {
  // Une affectation gloutonne donnerait « brique » à `a`, puis échouerait sur
  // `b` qui n'accepte que « brique ». Le chemin augmentant déplace `a` sur
  // « caillou » et sauve la salle.
  const affectation = coupler([
    { id: 'a', candidats: ['brique', 'caillou'] },
    { id: 'b', candidats: ['brique'] },
  ]);
  assert.equal(affectation.size, 2);
  assert.equal(affectation.get('b'), 'brique');
  assert.equal(affectation.get('a'), 'caillou');
});

test('le couplage supporte des chaînes de relogement', () => {
  const affectation = coupler([
    { id: 'a', candidats: ['x', 'y', 'z'] },
    { id: 'b', candidats: ['x', 'y'] },
    { id: 'c', candidats: ['x'] },
  ]);
  assert.equal(affectation.size, 3);
  assert.equal(affectation.get('c'), 'x');
});

test('le couplage d\'une liste vide est vide, sans lever', () => {
  assert.equal(coupler([]).size, 0);
});

// ─── Objets capables ────────────────────────────────────────────────────────

test('un besoin se résout par affordance ou par réceptacle', () => {
  const cat = catalogue('couteau', 'brique', 'éponge');
  assert.deepEqual(
    objetsCapables({ affordance: 'couper' }, cat).map((e) => e.nom), ['couteau']);
  assert.deepEqual(
    objetsCapables({ receptacle: 'plaque_pression' }, cat).map((e) => e.nom), ['brique']);
});

test('un besoin mal formé lève plutôt que de passer pour satisfait', () => {
  // Silence ici produirait une salle « prouvée » sans qu'aucune preuve n'ait eu
  // lieu : le pire résultat possible pour un filet de sécurité.
  assert.throws(() => objetsCapables({ machin: 'couper' }, []), /mal formé/);
});

// ─── Salles solubles ────────────────────────────────────────────────────────

test('une salle simple est déclarée soluble', () => {
  const verdict = verifierSalle({
    id: 'cellule',
    objets: ['brique', 'couteau'],
    receptacles: { plaque: 'plaque_pression' },
    sortie: 'plaque',
    epreuves: [{ id: 'liens', affordance: 'couper' }],
  }, chercher);
  assert.equal(verdict.resoluble, true, verdict.raison);
  assert.deepEqual(verdict.combinaison, ['plaque']);
});

test('une salle à deux plaques et deux objets lourds est soluble', () => {
  const verdict = verifierSalle({
    id: 'double',
    objets: ['brique', 'caillou'],
    receptacles: { a: 'plaque_pression', b: 'plaque_pression' },
    sortie: { toutes: ['a', 'b'] },
  }, chercher);
  assert.equal(verdict.resoluble, true, verdict.raison);
});

test('une sortie alternative n\'exige qu\'un seul chemin', () => {
  const verdict = verifierSalle({
    id: 'alternative',
    objets: ['brique'],
    receptacles: { a: 'plaque_pression', b: 'rail_magnetique' },
    sortie: { auMoins: ['a', 'b'] },
  }, chercher);
  assert.equal(verdict.resoluble, true, verdict.raison);
});

test('la solution rapportée est la plus économique', () => {
  // Discriminant : ici les DEUX mécanismes sont activables simultanément, donc
  // la combinaison complète est elle aussi valide. Ne retenir que la minimale
  // est un choix — c'est la solution que le joueur trouvera, et celle qui laisse
  // le plus d'objets libres pour les épreuves. Sans ce test, l'ordre pouvait
  // s'inverser sans que rien ne le signale.
  const verdict = verifierSalle({
    id: 'economie',
    objets: ['brique', 'aimant'],
    receptacles: { a: 'plaque_pression', b: 'rail_magnetique' },
    sortie: { auMoins: ['a', 'b'] },
  }, chercher);
  assert.equal(verdict.resoluble, true, verdict.raison);
  assert.equal(verdict.combinaison.length, 1,
    `solution à ${verdict.combinaison.length} mécanismes : ${verdict.combinaison}`);
});

test('le couplage libère un objet pour l\'outil quand c\'est possible', () => {
  // « couteau suisse » sert de coupe ET est magnétique. S'il part sur le rail,
  // plus rien ne coupe — mais l'aimant peut le remplacer sur le rail.
  const verdict = verifierSalle({
    id: 'arbitrage',
    objets: ['couteau suisse', 'aimant'],
    receptacles: { rail: 'rail_magnetique' },
    sortie: 'rail',
    epreuves: [{ id: 'liens', affordance: 'couper' }],
  }, chercher);
  assert.equal(verdict.resoluble, true, verdict.raison);
});

// ─── Salles insolubles ──────────────────────────────────────────────────────

test('une salle sans objet capable est refusée', () => {
  const verdict = verifierSalle({
    id: 'vide',
    objets: ['éponge', 'mouchoir'],
    receptacles: { plaque: 'plaque_pression' },
    sortie: 'plaque',
  }, chercher);
  assert.equal(verdict.resoluble, false);
  assert.match(verdict.raison, /rien n'active/);
});

test('deux plaques et un seul objet lourd : refusée', () => {
  // LE cas qui justifie tout ce module. Chaque plaque a une solution ; la salle
  // n'en a pas. Une vérification exigence par exigence la déclarerait soluble.
  const verdict = verifierSalle({
    id: 'piege',
    objets: ['brique', 'éponge'],
    receptacles: { a: 'plaque_pression', b: 'plaque_pression' },
    sortie: { toutes: ['a', 'b'] },
  }, chercher);
  assert.equal(verdict.resoluble, false);
  assert.match(verdict.raison, /pas assez d'objets distincts/);
});

test('l\'unique objet mobilisé prive l\'épreuve de sa solution : refusée', () => {
  // Le couteau suisse est le seul objet magnétique ET le seul coupant. Posé sur
  // le rail, il ne coupe plus. Rien ne peut le remplacer.
  const verdict = verifierSalle({
    id: 'dilemme',
    objets: ['couteau suisse', 'éponge'],
    receptacles: { rail: 'rail_magnetique' },
    sortie: 'rail',
    epreuves: [{ id: 'liens', affordance: 'couper' }],
  }, chercher);
  assert.equal(verdict.resoluble, false);
  assert.match(verdict.raison, /plus d'objet disponible/);
});

test('une épreuve sans aucune solution est refusée', () => {
  const verdict = verifierSalle({
    id: 'sans-outil',
    objets: ['éponge', 'mouchoir'],
    receptacles: {},
    sortie: { toutes: [] },
    epreuves: [{ id: 'liens', affordance: 'couper' }],
  }, chercher);
  assert.equal(verdict.resoluble, false);
  assert.match(verdict.raison, /aucun objet ne permet/);
});

test('une sortie que rien ne peut satisfaire est refusée', () => {
  const verdict = verifierSalle({
    id: 'impossible',
    objets: ['brique'],
    receptacles: { a: 'plaque_pression' },
    sortie: { toutes: ['a', { sans: ['a'] }] },
  }, chercher);
  assert.equal(verdict.resoluble, false);
  assert.match(verdict.raison, /aucune combinaison/);
});

// ─── Erreurs de conception attrapées tôt ────────────────────────────────────

test('un objet absent de la base est signalé, pas ignoré', () => {
  // Une faute de frappe dans une salle rendrait l'objet inexistant : la salle
  // deviendrait insoluble en jeu, et « prouvée » ici si on l'ignorait.
  const verdict = verifierSalle({
    id: 'faute',
    objets: ['brike'],
    receptacles: { a: 'plaque_pression' },
    sortie: 'a',
  }, chercher);
  assert.equal(verdict.resoluble, false);
  assert.match(verdict.raison, /objets absents de la base/);
});

test('un réceptacle inconnu est signalé', () => {
  const verdict = verifierSalle({
    id: 'faute',
    objets: ['brique'],
    receptacles: { a: 'plaque_de_pression' },
    sortie: 'a',
  }, chercher);
  assert.equal(verdict.resoluble, false);
  assert.match(verdict.raison, /réceptacle inconnu/);
});

test('une salle trop complexe lève plutôt que de mentir', () => {
  // Au-delà de la borne, l'énumération n'est plus exhaustive : mieux vaut
  // refuser de conclure qu'annoncer une preuve qui n'en est pas une.
  const receptacles = {};
  for (let i = 0; i <= MAX_RECEPTACLES; i++) receptacles[`r${i}`] = 'plaque_pression';
  assert.throws(() => verifierSalle({
    id: 'usine', objets: ['brique'], receptacles, sortie: { toutes: ['r0'] },
  }, chercher), /ne peut plus être prouvée/);
});

// ─── Parcours ───────────────────────────────────────────────────────────────

test('un parcours rassemble tous les échecs, pas seulement le premier', () => {
  // Un concepteur qui corrige veut la liste complète, pas cinq allers-retours.
  const { resoluble, echecs } = verifierParcours([
    { id: 'ok', objets: ['brique'], receptacles: { a: 'plaque_pression' }, sortie: 'a' },
    { id: 'ko1', objets: ['éponge'], receptacles: { a: 'plaque_pression' }, sortie: 'a' },
    { id: 'ko2', objets: ['éponge'], receptacles: { b: 'rail_magnetique' }, sortie: 'b' },
  ], chercher);
  assert.equal(resoluble, false);
  assert.deepEqual(echecs.map((e) => e.salle), ['ko1', 'ko2']);
});

test('un parcours entièrement soluble est déclaré soluble', () => {
  const { resoluble, echecs } = verifierParcours([
    { id: 'a', objets: ['brique'], receptacles: { p: 'plaque_pression' }, sortie: 'p' },
    { id: 'b', objets: ['aimant'], receptacles: { r: 'rail_magnetique' }, sortie: 'r' },
  ], chercher);
  assert.equal(resoluble, true);
  assert.deepEqual(echecs, []);
});

// ─── Progression dans l'espace ──────────────────────────────────────────────
//
// Le vérificateur ne connaissait que les objets. Il prouvait qu'une solution
// existe sans vérifier qu'on peut l'ATTEINDRE — le piège exact des chambres à
// enchaînements, et un blocage que rien ne signale au joueur.

test('une zone s\'ouvre quand son terminal est déclenché', () => {
  const verdict = verifierSalle({
    id: 'pont-ok',
    objets: ['tournevis', 'brique'],
    poses: {},
    terminaux: { boitier: { type: 'boitier_commande' } },
    passerelles: [{ id: 'pont', condition: 'boitier' }],
    zones: { plateforme: 'pont' },
    dans: { plaque: 'plateforme' },
    receptacles: { plaque: { type: 'plaque_pression' } },
    sortie: { toutes: ['plaque', 'pont'] },
  }, chercher);
  assert.equal(verdict.resoluble, true, verdict.raison);
});

test('l\'outil enfermé derrière sa propre passerelle est détecté', () => {
  // LE piège des chaînes de mini-épreuves : l'objet qui sort le pont est de
  // l'autre côté du pont. Chaque exigence a une solution, la salle n'en a pas.
  const verdict = verifierSalle({
    id: 'piege-spatial',
    objets: ['tournevis', 'brique'],
    terminaux: { boitier: { type: 'boitier_commande' } },
    passerelles: [{ id: 'pont', condition: 'boitier' }],
    zones: { plateforme: 'pont' },
    // Le tournevis, seul objet conducteur, est SUR la plate-forme.
    dans: { tournevis: 'plateforme', plaque: 'plateforme' },
    receptacles: { plaque: { type: 'plaque_pression' } },
    sortie: { toutes: ['plaque', 'pont'] },
  }, chercher);
  assert.equal(verdict.resoluble, false, 'le piège spatial est passé inaperçu');
  assert.match(verdict.raison, /hors d'atteinte|plateforme/);
});

test('un objet derrière un pont déjà sorti reste utilisable', () => {
  // Le vérificateur ne doit pas être trop strict : une passerelle reste sortie,
  // donc le joueur traverse, récupère la brique et revient la poser. Refuser
  // cette salle serait une fausse alarme — et une barrière qui crie à tort
  // finit contournée.
  const verdict = verifierSalle({
    id: 'aller-retour',
    objets: ['brique', 'éponge', 'tournevis'],
    terminaux: { boitier: { type: 'boitier_commande' } },
    passerelles: [{ id: 'pont', condition: 'boitier' }],
    zones: { plateforme: 'pont' },
    dans: { brique: 'plateforme' },
    receptacles: { plaque: { type: 'plaque_pression' } },
    sortie: { toutes: ['plaque', 'pont'] },
  }, chercher);
  assert.equal(verdict.resoluble, true, verdict.raison);
});

test('un objet enfermé derrière un pont qui ne sortira jamais est perdu', () => {
  // Rien de conducteur ici : le boîtier ne se ponte pas, le pont ne sort pas, et
  // la brique — seule chose lourde — reste inatteignable pour toujours.
  const verdict = verifierSalle({
    id: 'lest-enferme',
    objets: ['brique', 'éponge'],
    terminaux: { boitier: { type: 'boitier_commande' } },
    passerelles: [{ id: 'pont', condition: 'boitier' }],
    zones: { plateforme: 'pont' },
    dans: { brique: 'plateforme' },
    receptacles: { plaque: { type: 'plaque_pression' } },
    sortie: { toutes: ['plaque', 'pont'] },
  }, chercher);
  assert.equal(verdict.resoluble, false, 'la brique enfermée passe pour une solution');
});

test('un objet enfermé ne sert à rien, même si le mécanisme est accessible', () => {
  // Discriminant, contrairement au cas précédent : ici la plaque est au départ
  // et le SEUL objet lourd est dans un coffre qui ne s'ouvrira jamais, faute de
  // source de lumière. Sans filtrage par zone, le vérificateur compterait la
  // brique et annoncerait une salle impossible comme franchissable.
  const verdict = verifierSalle({
    id: 'coffre-scelle',
    objets: ['brique', 'éponge'],
    terminaux: { lecteur: { type: 'lecteur_optique' } },
    zones: { coffre: 'lecteur' },
    dans: { brique: 'coffre' },
    receptacles: { plaque: { type: 'plaque_pression' } },
    sortie: 'plaque',
  }, chercher);
  assert.equal(verdict.resoluble, false,
    'un objet enfermé à jamais compte comme solution');

  // Contrôle : la même salle avec une lampe devient franchissable.
  const avecLampe = verifierSalle({
    id: 'coffre-ouvrable',
    objets: ['brique', 'éponge', 'lampe torche'],
    terminaux: { lecteur: { type: 'lecteur_optique' } },
    zones: { coffre: 'lecteur' },
    dans: { brique: 'coffre' },
    receptacles: { plaque: { type: 'plaque_pression' } },
    sortie: 'plaque',
  }, chercher);
  assert.equal(avecLampe.resoluble, true, avecLampe.raison);
});

test('la progression enchaîne plusieurs zones', () => {
  // Deux verrous successifs : le premier terminal ouvre une zone qui contient
  // de quoi déclencher le second.
  const atteintes = zonesAtteintes({
    objets: ['tournevis', 'lampe torche', 'brique'],
    terminaux: {
      boitier: { type: 'boitier_commande' },
      lecteur: { type: 'lecteur_optique' },
    },
    passerelles: [
      { id: 'pont1', condition: 'boitier' },
      { id: 'pont2', condition: 'lecteur' },
    ],
    zones: { salle2: 'pont1', salle3: 'pont2' },
    dans: { 'lampe torche': 'salle2', lecteur: 'salle2' },
  }, ['tournevis', 'lampe torche', 'brique'].map(chercher));
  assert.deepEqual([...atteintes].sort(), ['depart', 'salle2', 'salle3']);
});

test('une zone dont rien n\'ouvre l\'accès reste hors d\'atteinte', () => {
  const atteintes = zonesAtteintes({
    objets: ['éponge'],
    terminaux: { boitier: { type: 'boitier_commande' } },
    passerelles: [{ id: 'pont', condition: 'boitier' }],
    zones: { plateforme: 'pont' },
  }, [chercher('éponge')]);
  assert.deepEqual([...atteintes], ['depart']);
});

test('la serre réelle est franchissable dans l\'ordre', () => {
  // Confrontation à la chambre du jeu : les plaques sont au-delà du gouffre,
  // les outils qui sortent le pont sont du bon côté.
  const serre = CHAMBRES.find((c) => c.id === 'c02_serre');
  const atteintes = zonesAtteintes(serre, serre.objets.map(chercher));
  assert.ok(atteintes.has('plateforme'),
    'la plate-forme de la serre est hors d\'atteinte');
});

// ─── Ce que le vérificateur de résolubilité ne voyait pas ───────────────────
//
// Il raisonne sur les ZONES déclarées : telle plaque est « dans » la
// plate-forme, la plate-forme exige le pont, donc le pont est nécessaire. Rien
// ne l'oblige à regarder où les choses sont RÉELLEMENT. Une salle pouvait donc
// être prouvée juste et bâtie fausse — c'est exactement le défaut qu'on avait
// supprimé pour la végétation le jour du « herbe dans le vide », et qu'on
// n'avait jamais appliqué aux mécanismes.

test('tout mécanisme repose sur du sol', () => {
  // Une console au-dessus du gouffre n'est pas une gêne de décor : elle est
  // INATTEIGNABLE, et le joueur voit un objet flotter au milieu d'un trou.
  for (const chambre of CHAMBRES) {
    for (const [nom, decl] of Object.entries(chambre.receptacles ?? {})) {
      assert.ok(solPresent(chambre, enMetres(decl.x ?? 0), enMetres(decl.z ?? 0)),
        `${chambre.id} : le réceptacle ${nom} est au-dessus du vide`);
    }
    for (const [nom, decl] of Object.entries(chambre.terminaux ?? {})) {
      assert.ok(solPresent(chambre, enMetres(decl.x ?? 0), enMetres(decl.z ?? 0)),
        `${chambre.id} : le terminal ${nom} est au-dessus du vide`);
    }
  }
});

test('un mécanisme déclaré dans une zone y est vraiment', () => {
  // La déclaration `dans` et les coordonnées disent la même chose ou le jeu
  // ment. Les deux plaques de la serre étaient déclarées derrière le gouffre —
  // donc « exigeant le pont » — et posées devant : le vérificateur prouvait une
  // salle qui n'existait pas.
  for (const chambre of CHAMBRES) {
    if (!chambre.gouffre) continue;
    const auDela = (z) => z < enMetres(chambre.gouffre.zMin);
    for (const [nom, zone] of Object.entries(chambre.dans ?? {})) {
      const decl = chambre.receptacles?.[nom] ?? chambre.terminaux?.[nom];
      if (!decl) continue;
      assert.equal(auDela(enMetres(decl.z ?? 0)), true,
        `${chambre.id} : ${nom} est déclaré dans « ${zone} », donc au-delà du `
        + 'gouffre, mais il est posé en deçà — on y accède sans le pont');
    }
  }
});

// ─── Le poids, et les chaînes ───────────────────────────────────────────────

test('les deux plaques de poids demandent des objets DIFFÉRENTS', () => {
  // Le sujet de la salle 2 : après une salle passée à chercher le plus lourd,
  // le capteur fragile punit exactement cette habitude. Si un même objet
  // activait les deux, la leçon n'existerait pas — le joueur poserait deux fois
  // la même chose et conclurait que la distinction est décorative.
  for (const chambre of CHAMBRES) {
    const cat = chambre.objets.map(chercher);
    const charges = Object.entries(chambre.receptacles ?? {})
      .filter(([, d]) => d.type === 'plaque_pression')
      .map(([nom]) => nom);
    const fragiles = Object.entries(chambre.receptacles ?? {})
      .filter(([, d]) => d.type === 'capteur_fragile')
      .map(([nom]) => nom);
    if (!charges.length || !fragiles.length) continue;

    const pourCharge = new Set(objetsActivant('plaque_pression', cat).map((e) => e.nom));
    const pourFragile = new Set(objetsActivant('capteur_fragile', cat).map((e) => e.nom));
    assert.ok(pourCharge.size > 0, `${chambre.id} : rien n'active la plaque de charge`);
    assert.ok(pourFragile.size > 0, `${chambre.id} : rien n'active le capteur fragile`);
    for (const nom of pourCharge) {
      assert.ok(!pourFragile.has(nom),
        `${chambre.id} : « ${nom} » active les deux plaques`);
    }
  }
});

test('une chaîne est vraiment une chaîne : couper un maillon bloque la salle', () => {
  // « Une chose active une chose. » La phrase ne veut rien dire tant que le
  // premier maillon peut être sauté — et il peut l'être dès qu'une seule masse
  // traîne au sol pendant que l'autre est enfermée au casier.
  //
  // On le vérifie par la NÉGATIVE, seule preuve valable : on rend le premier
  // maillon impossible, et la salle doit devenir infranchissable. Si elle reste
  // soluble, c'est qu'il existait un chemin de côté — exactement le défaut que
  // le joueur découvre en le prenant par accident, sans jamais voir l'énigme.
  for (const chambre of CHAMBRES) {
    if (!chambre.casiers?.length) continue;
    const enferme = Object.entries(chambre.dans ?? {})
      .filter(([, zone]) => chambre.casiers.some((c) => c.id === zone))
      .map(([nom]) => nom);
    assert.ok(enferme.length > 0, `${chambre.id} : le casier n'enferme rien`);

    // Salle privée de CE QUI OUVRE le casier, quel qu'il soit : la clé du
    // premier maillon. Ce test ne connaissait qu'une façon de l'ouvrir — un
    // capteur fragile — et une salle dont la cage s'ouvre sur une ÉPREUVE le
    // passait sans que rien ne soit vérifié. Un test qui ne s'applique plus
    // reste vert : c'est la pire des deux façons d'échouer.
    for (const casier of chambre.casiers) {
      const ouvreur = casier.condition;
      const ampute = {
        ...chambre,
        receptacles: Object.fromEntries(
          Object.entries(chambre.receptacles ?? {}).filter(([id]) => id !== ouvreur)),
        terminaux: Object.fromEntries(
          Object.entries(chambre.terminaux ?? {}).filter(([id]) => id !== ouvreur)),
        epreuves: (chambre.epreuves ?? []).filter((e) => e.id !== ouvreur),
      };
      assert.equal(verifierSalle(ampute, chercher).resoluble, false,
        `${chambre.id} : franchissable sans ouvrir « ${casier.id} » `
        + `— la chaîne est contournable`);
    }
  }
});

test('ce qu\'un casier enferme est POSÉ dans ce casier', () => {
  // La faute de la salle 2, sous une autre forme : `dans: { extincteur:
  // 'casier' }` déclarait l'objet enfermé, et ses coordonnées le posaient au
  // milieu du sol, à deux mètres de là. Le vérificateur prouvait une chaîne
  // qu'on pouvait sauter en se baissant — et il ne pouvait rien y voir,
  // puisqu'il ne regarde jamais les coordonnées.
  for (const chambre of CHAMBRES) {
    for (const decl of chambre.casiers ?? []) {
      const coffret = positionCasier(chambre, decl);
      const enfermes = Object.entries(chambre.dans ?? {})
        .filter(([, zone]) => zone === decl.id)
        .map(([nom]) => nom);
      for (const nom of enfermes) {
        const pose = chambre.poses?.[nom];
        assert.ok(pose, `${chambre.id} : « ${nom} » est enfermé mais n'est posé nulle part`);
        // ─── Entre le fond du coffret et sa façade, pas « à 77 cm du centre »
        //
        // La version précédente mesurait une DISTANCE au centre du coffret, ce
        // qui acceptait autant « dans la cage » que « derrière la cloison » :
        // les deux sont à la même distance, de part et d'autre. La cage du bloc
        // de confinement est passée ainsi, sa masse enfouie à 73 cm dans le mur,
        // et la seule chose qui l'ait révélé est qu'on ne pouvait pas la viser
        // une fois la cage ouverte — en jeu, pas en test.
        //
        // La bonne condition n'est pas une distance, c'est un CÔTÉ : l'objet est
        // dans le coffret, donc entre sa façade et son fond, du côté de la pièce.
        const versLaPiece = coffret.z < 0 ? 1 : -1;
        const long = (enMetres(pose.z) - coffret.z) * versLaPiece;
        const lateral = Math.abs(enMetres(pose.x) - coffret.x);
        assert.ok(long >= -0.06 && long <= PROFONDEUR_CASIER + 0.18,
          `${chambre.id} : « ${nom} » est déclaré dans « ${decl.id} » et posé `
          + `${long < 0 ? `${(-long).toFixed(2)} m DERRIÈRE la paroi` : `${long.toFixed(2)} m devant le coffret`}`
          + ' — la chaîne se saute en se baissant');
        assert.ok(lateral <= 0.5,
          `${chambre.id} : « ${nom} » est décalé de ${lateral.toFixed(2)} m sur le côté du coffret`);
      }
    }
  }
});

test('une épreuve qui garde la sortie est au niveau de la sortie', () => {
  // ─── Ce que cette règle empêche ───────────────────────────────────────────
  //
  // La halle a sa porte en mezzanine, à 2,80 m, et son capot de secours au même
  // niveau : le monte-charge t'y amène, et c'est seulement là-haut que le capot
  // se brise. Ramené au sol, il reste franchissable — la salle ne devient pas
  // infinissable — mais il cesse d'avoir un sens : on briserait au rez-de-
  // chaussée le verrou d'une porte située un étage plus haut, et l'extincteur
  // n'aurait plus besoin de monter.
  //
  // Une mutation l'a montré en survivant à toute la batterie : rien ne regardait
  // la hauteur d'une épreuve. Un défaut qui ne casse rien et qui vide un niveau
  // de sa logique est exactement ce qu'aucun test ne voit jamais venir.
  for (const chambre of CHAMBRES) {
    const hauteurPorte = chambre.porte?.y ?? 0;
    for (const epreuve of chambre.epreuves ?? []) {
      if (!nomme(chambre.sortie, epreuve.id)) continue;
      assert.equal(epreuve.hauteurPose ?? 0, hauteurPorte,
        `${chambre.id} : « ${epreuve.id} » garde la sortie depuis `
        + `${epreuve.hauteurPose ?? 0} m alors que la porte est à ${hauteurPorte} m`);
    }
  }
});

/** Cette condition nomme-t-elle ce fait, à n'importe quelle profondeur ? */
function nomme(condition, id) {
  if (typeof condition === 'string') return condition === id;
  if (!condition || typeof condition !== 'object') return false;
  for (const forme of ['toutes', 'auMoins', 'sans']) {
    if (Array.isArray(condition[forme])
      && condition[forme].some((c) => nomme(c, id))) return true;
  }
  return false;
}
