// Verrouille le récit du Sujet 23 (T-049).
//
// Un scénario ne plante pas : il se décale. Une réplique qui arrive trop tôt
// vend la solution, une qui n'arrive jamais laisse le joueur sans explication,
// et une qui se répète transforme un personnage en distributeur. Aucun de ces
// trois défauts ne lève d'erreur — d'où ces tests.

import test from 'node:test';
import assert from 'node:assert/strict';

import { REPLIQUES, repliqueDe, SALLES_NARREES } from '../../game/js/gameplay/scenario.js';
import { CHAMBRES } from '../../game/js/gameplay/chambres.js';

const rien = (extra = {}) => ({
  secondes: 0, faits: new Set(), actifs: new Set(), vaincues: new Set(),
  enclenches: new Set(), ouverte: false, ...extra,
});

test('chaque salle du jeu a une voix', () => {
  // Une salle muette au milieu d'un jeu narré se remarque plus qu'un jeu
  // entièrement muet : le joueur croit avoir raté quelque chose.
  for (const chambre of CHAMBRES) {
    assert.ok(SALLES_NARREES.includes(chambre.id),
      `« ${chambre.id} » n'a aucune réplique`);
  }
});

test('la première réplique part immédiatement, sans rien exiger', () => {
  for (const id of SALLES_NARREES) {
    const premiere = repliqueDe(id, rien(), new Set());
    assert.ok(premiere, `« ${id} » reste muette à l'entrée`);
  }
});

test('une réplique dite ne se redit jamais', () => {
  const dites = new Set();
  const premiere = repliqueDe('c01_reveil', rien(), dites);
  dites.add(premiere.id);
  const suivante = repliqueDe('c01_reveil', rien(), dites);
  assert.notEqual(suivante?.id, premiere.id);
});

test('une condition fausse ne bloque pas les répliques suivantes', () => {
  // LE défaut qui guette un récit conditionnel. La réplique 4 de la salle 1 ne
  // se déclenche que si le joueur traîne sans rien poser ; un joueur efficace ne
  // la verra jamais — et ne doit pas pour autant perdre la réplique 5, qui
  // commente l'ouverture de la porte.
  const dites = new Set(['reveil_1', 'reveil_2', 'reveil_3']);
  const faits = rien({ vaincues: new Set(['liens']), actifs: new Set(['plaque']), ouverte: true });
  const suite = repliqueDe('c01_reveil', faits, dites);
  assert.equal(suite?.id, 'reveil_5',
    'une condition non remplie en amont a avalé la suite du récit');
});

test('aucune réplique ne nomme l\'objet qui résout sa salle', () => {
  // Même règle que pour les indices : la voix oriente, elle ne joue pas à la
  // place du joueur. « Pose quelque chose de lourd » est une consigne ;
  // « pose la brique » est la solution, et elle annule l'épreuve.
  for (const chambre of CHAMBRES) {
    for (const replique of REPLIQUES[chambre.id] ?? []) {
      for (const objet of chambre.objets ?? []) {
        assert.doesNotMatch(replique.texte, new RegExp(objet, 'i'),
          `« ${replique.id} » nomme « ${objet} », qui est dans la salle`);
      }
    }
  }
});

test('le récit de la salle 1 enseigne la caméra avant de parler d\'autre chose', () => {
  // L'ouverture a une seule leçon à faire passer. Si elle parle de la plaque
  // avant d'avoir expliqué la caméra, le joueur apprend le mauvais mécanisme en
  // premier — et c'est précisément le défaut que tout ce travail répare.
  const ordre = REPLIQUES.c01_reveil.map((r) => r.texte.toLowerCase());
  const indexCamera = ordre.findIndex((t) => t.includes('caméra'));
  const indexPlaque = ordre.findIndex((t) => t.includes('plaque'));
  assert.ok(indexCamera >= 0, 'l\'ouverture ne mentionne jamais la caméra');
  assert.ok(indexCamera < indexPlaque,
    'la plaque est expliquée avant la caméra');
});

test('toute réplique a un identifiant unique', () => {
  const vus = new Set();
  for (const id of SALLES_NARREES) {
    for (const r of REPLIQUES[id]) {
      assert.ok(!vus.has(r.id), `identifiant « ${r.id} » en double`);
      vus.add(r.id);
    }
  }
});
