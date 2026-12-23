import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PALIERS, PALIER_INITIAL, BUDGET_CONFORT, BUDGET_LIMITE, ECHANTILLONS, REPOS,
  MARGE_BRIDAGE, PART_RAPIDE,
  mediane, percentile, palierSuivant, nouvelleFinesse,
} from '../../game/js/rendering/finesse.js';

const lot = (ms, n = ECHANTILLONS) => Array.from({ length: n }, () => ms);

test('les paliers vont du plus économe au plus fin, sans dépasser 1', () => {
  assert.ok(PALIERS.length >= 3);
  for (let i = 1; i < PALIERS.length; i++) {
    assert.ok(PALIERS[i] > PALIERS[i - 1], `palier ${i} doit monter`);
  }
  assert.equal(PALIERS.at(-1), 1.0);
  assert.ok(PALIERS[0] >= 0.4, 'trop bas deviendrait illisible');
});

test('on ne décide rien tant qu\'on n\'a pas assez observé', () => {
  const etat = { palier: 2, mesures: lot(100, ECHANTILLONS - 1), repos: 0 };
  assert.equal(palierSuivant(etat), 2,
    'une poignée d\'images lentes ne prouve rien');
});

test('on ne décide rien pendant le repos qui suit un changement', () => {
  const etat = { palier: 2, mesures: lot(100), repos: 0.4 };
  assert.equal(palierSuivant(etat), 2,
    'ces images sont lentes à cause de la réallocation, pas de la scène');
  assert.ok(REPOS > 0);
});

test('des images trop lentes font descendre d\'UN palier', () => {
  const etat = { palier: 3, mesures: lot(BUDGET_LIMITE + 1), repos: 0 };
  assert.equal(palierSuivant(etat), 2);
});

test('des images confortables font monter d\'UN palier', () => {
  const etat = { palier: 1, mesures: lot(BUDGET_CONFORT - 1), repos: 0 };
  assert.equal(palierSuivant(etat), 2);
});

test('entre les deux budgets, une machine ESSOUFFLÉE ne monte pas', () => {
  // Médiane à 15 ms, mais les bonnes images descendent à 6 : la machine n'est
  // pas bridée, elle peine par moments. On ne lui en demande pas plus.
  const mesures = [...lot(6, 10), ...lot(15, 10), ...lot(19, 10)];
  const etat = { palier: 2, mesures, repos: 0 };
  assert.ok(mediane(mesures) > BUDGET_CONFORT && mediane(mesures) < BUDGET_LIMITE);
  assert.equal(palierSuivant(etat), 2, 'osciller serait pire que stagner');
});

test('on ne descend pas sous le palier le plus bas', () => {
  const etat = { palier: 0, mesures: lot(500), repos: 0 };
  assert.equal(palierSuivant(etat), 0);
});

test('on ne monte pas au-dessus du palier le plus fin', () => {
  const etat = { palier: PALIERS.length - 1, mesures: lot(1), repos: 0 };
  assert.equal(palierSuivant(etat), PALIERS.length - 1);
});

test('UNE image accidentelle ne dégrade pas la qualité', () => {
  // Vingt-neuf images rapides, une catastrophique : c'est un hoquet, pas une
  // machine lente. La moyenne vaudrait (29×5 + 2000)/30 = 71 ms et ferait
  // chuter la finesse pour rien.
  const mesures = [...lot(5, ECHANTILLONS - 1), 2000];
  const moyenne = mesures.reduce((a, b) => a + b, 0) / mesures.length;
  assert.ok(moyenne > BUDGET_LIMITE, 'la moyenne, elle, se ferait piéger');
  assert.equal(palierSuivant({ palier: 2, mesures, repos: 0 }), 3,
    'la médiane doit voir une machine rapide');
});

test('une MINORITÉ d\'images lentes ne dégrade rien', () => {
  // Quatorze images lentes sur trente : la machine tient la cadence plus d'une
  // image sur deux, la médiane tombe donc côté rapide et la qualité reste.
  const minorite = [...lot(4, 16), ...lot(40, 14)];
  assert.equal(palierSuivant({ palier: 2, mesures: minorite, repos: 0 }), 3,
    'la moitié rapide doit l\'emporter');

  // Seize sur trente : c'est la machine qui ne suit pas, on descend.
  const majorite = [...lot(4, 14), ...lot(40, 16)];
  assert.equal(palierSuivant({ palier: 2, mesures: majorite, repos: 0 }), 1);
});

test('la médiane se calcule juste, pair comme impair', () => {
  assert.equal(mediane([3, 1, 2]), 2);
  assert.equal(mediane([4, 1, 3, 2]), 2.5);
  assert.equal(mediane([]), 0);
  const source = [5, 1, 3];
  mediane(source);
  assert.deepEqual(source, [5, 1, 3], 'mediane ne doit pas trier sur place');
});

test('un état neuf part d\'un palier existant et sans mesure', () => {
  const etat = nouvelleFinesse();
  assert.equal(etat.palier, PALIER_INITIAL);
  assert.ok(PALIERS[etat.palier] !== undefined);
  assert.ok(PALIERS[PALIER_INITIAL] < 1.0,
    'partir au maximum ferait ramer la première seconde sur une machine modeste');
  assert.deepEqual(etat.mesures, []);
  assert.equal(etat.repos, 0);
});

test('les deux budgets laissent une zone morte', () => {
  assert.ok(BUDGET_LIMITE > BUDGET_CONFORT * 1.5,
    'sans marge, le jeu monterait et descendrait sans fin');
});

test('une machine BRIDÉE par l\'écran peut encore monter en qualité', () => {
  // 60 Hz : 16,7 ms par image, toujours. C'est le plafond de l'écran, pas la
  // limite de la carte. Sans cette règle, la finesse resterait à son palier de
  // départ même sur une machine capable de trois cents images par seconde.
  const vsync = lot(16.7);
  assert.ok(mediane(vsync) > BUDGET_CONFORT,
    'le seuil en millisecondes, seul, ne verrait jamais cette machine comme rapide');
  assert.equal(palierSuivant({ palier: 2, mesures: vsync, repos: 0 }), 3);
});

test('on reconnaît le bridage à la RÉGULARITÉ, pas à la durée', () => {
  // Même médiane dans les deux cas. Seul l'étalement change.
  const regulier = [...lot(16.6, 15), ...lot(16.8, 15)];
  const irregulier = [...lot(7, 15), ...lot(26, 15)];
  assert.ok(Math.abs(mediane(regulier) - mediane(irregulier)) < 4,
    'les deux doivent avoir une médiane voisine, sinon le test ne prouve rien');
  assert.equal(palierSuivant({ palier: 2, mesures: regulier, repos: 0 }), 3,
    'régulier = bridé = il reste de la marge');
  assert.equal(palierSuivant({ palier: 2, mesures: irregulier, repos: 0 }), 2,
    'irrégulier = la machine force déjà');
});

test('une machine bridée mais TROP LENTE descend quand même', () => {
  // Parfaitement régulière à 33 ms : un écran à 30 Hz, ou une carte saturée
  // qui rate une image sur deux. Régulier ne veut pas dire acceptable.
  const etat = { palier: 3, mesures: lot(33.3), repos: 0 };
  assert.equal(palierSuivant(etat), 2,
    'la limite absolue doit passer AVANT la détection de bridage');
});

test('un palier qui a échoué ne se reprend plus', () => {
  // Sans cette mémoire, une machine pile à la limite monterait, s'effondrerait,
  // redescendrait, remonterait : la netteté battrait sans fin sous les yeux du
  // joueur, ce qui est bien pire que de rester un cran trop bas.
  const etat = { palier: 2, mesures: lot(16.7), repos: 0, plafond: 2 };
  assert.equal(palierSuivant(etat), 2);
  assert.equal(palierSuivant({ ...etat, plafond: 3 }), 3,
    'sans plafond atteint, la même machine doit pouvoir monter');
});

test('le plafond n\'empêche jamais de DESCENDRE', () => {
  const etat = { palier: 3, mesures: lot(80), repos: 0, plafond: 3 };
  assert.equal(palierSuivant(etat), 2, 'un plafond est une limite haute, pas un plancher');
});

test('un état neuf n\'est bridé par aucun plafond', () => {
  assert.equal(nouvelleFinesse().plafond, PALIERS.length - 1);
});

test('la marge de bridage laisse passer un écran réel, pas une machine qui peine', () => {
  assert.ok(MARGE_BRIDAGE > 1.0 && MARGE_BRIDAGE < 1.35,
    'trop serré : aucune machine réelle ne passe ; trop large : tout passe');
  assert.ok(PART_RAPIDE > 0 && PART_RAPIDE < 0.5,
    'la référence « au mieux » doit rester dans le bas de la distribution');
});

test('le percentile prend bien le bas de la distribution', () => {
  const valeurs = Array.from({ length: 11 }, (_, i) => (i + 1) * 10);
  assert.equal(percentile(valeurs, 0), 10);
  assert.equal(percentile(valeurs, 1), 110);
  assert.equal(percentile(valeurs, 0.5), 60);
  assert.equal(percentile([], 0.1), 0);
  const source = [30, 10, 20];
  percentile(source, 0.5);
  assert.deepEqual(source, [30, 10, 20], 'percentile ne doit pas trier sur place');
});
