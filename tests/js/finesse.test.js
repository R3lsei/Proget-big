import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PALIERS, PALIER_INITIAL, BUDGET_CONFORT, BUDGET_LIMITE, ECHANTILLONS, REPOS,
  mediane, palierSuivant, nouvelleFinesse,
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

test('entre les deux budgets, on ne touche à rien', () => {
  const entre = (BUDGET_CONFORT + BUDGET_LIMITE) / 2;
  const etat = { palier: 2, mesures: lot(entre), repos: 0 };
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
