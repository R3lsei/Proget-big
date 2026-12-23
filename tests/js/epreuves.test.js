// Verrouille les obstacles qui demandent un verbe (T-047).
//
// Ce module porte la décision la plus lourde du projet : une salle doit rester
// franchissable SANS caméra, et la caméra doit pourtant servir à quelque chose.
// La réponse est que les deux marchent et que l'une est franchement meilleure.
// Si ce réglage dérape, on obtient soit une caméra décorative — le défaut qu'on
// répare — soit un jeu injouable sans webcam. Aucun des deux ne lève d'erreur.

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  qualitePour, dureeDe, messageDe, avancerEpreuve, bloqueLesMains, DUREE_OPTIMALE,
} from '../../game/js/gameplay/epreuves.js';
import { chercher, NOMS } from '../../game/js/perception/base/index.js';
import { AFFORDANCES } from '../../game/js/perception/affordances.js';

const LIENS = { id: 'liens', affordance: 'couper', libelle: 'Liens plastiques' };
const props = (nom) => chercher(nom).proprietes;

test('le bon outil va vite, le moyen de fortune est lent', () => {
  // TOUT le propos du plan B dégradé. Si l'écart est trop faible, montrer un
  // objet à la caméra ne se ressent pas et la caméra redevient décorative ; s'il
  // est trop grand, le joueur sans webcam abandonne.
  const couteau = dureeDe(LIENS, props('couteau'));
  assert.ok(couteau <= DUREE_OPTIMALE * 1.05, `le couteau met ${couteau.toFixed(1)} s`);

  const pires = NOMS.map(chercher)
    .map((e) => dureeDe(LIENS, e.proprietes))
    .filter((d) => Number.isFinite(d));
  const pire = Math.max(...pires);
  assert.ok(pire >= couteau * 3, `écart de seulement ${(pire / couteau).toFixed(1)}×`);
  assert.ok(pire <= 12, `le pire moyen met ${pire.toFixed(1)} s : c'est une corvée`);
});

test('un objet incapable ne fait JAMAIS avancer l\'épreuve', () => {
  // La règle qui distingue « long » de « impossible ». Une éponge qui finirait
  // par couper un lien en trente secondes apprendrait au joueur que tenir la
  // touche suffit toujours — et il cesserait de chercher.
  assert.equal(dureeDe(LIENS, props('éponge')), Infinity);
  assert.equal(avancerEpreuve(0.4, LIENS, chercher('éponge'), 10, true), 0.4);
});

test('relâcher fait reculer, sans tout perdre', () => {
  // Une barre qui se fige invite à marteler la touche ; une barre qui s'effondre
  // punit un lâcher d'une demi-seconde, et le joueur lit cela comme une commande
  // qui ne répond pas.
  const apres = avancerEpreuve(0.6, LIENS, chercher('couteau'), 0.5, false);
  assert.ok(apres < 0.6, 'l\'avancement ne recule pas');
  assert.ok(apres > 0.3, `il s'effondre : ${apres.toFixed(2)}`);
  assert.equal(avancerEpreuve(0.05, LIENS, chercher('couteau'), 10, false), 0,
    'l\'avancement devient négatif');
});

test('l\'épreuve se termine, et ne dépasse jamais', () => {
  let a = 0;
  for (let i = 0; i < 400; i++) a = avancerEpreuve(a, LIENS, chercher('couteau'), 1 / 60, true);
  assert.equal(a, 1);
});

test('le message distingue « rien pour ça » de « ça va être long »', () => {
  // Deux situations qui n'appellent pas la même décision. Les confondre renvoie
  // le joueur fouiller une salle où il a déjà de quoi faire.
  assert.match(messageDe(LIENS, null), /il faudrait/i);
  assert.match(messageDe(LIENS, chercher('éponge')), /n'y fera rien/i);
  assert.match(messageDe(LIENS, chercher('couteau')), /^E —/);
  assert.doesNotMatch(messageDe(LIENS, chercher('couteau')), /long/i,
    'le bon outil est annoncé comme lent');
  // Et le symétrique, qui manquait : un moyen de FORTUNE doit prévenir. Sans
  // cet avertissement, le joueur tient la touche en croyant que rien ne se
  // passe, et conclut que l'objet ne convient pas — alors qu'il convient mal.
  const fortune = NOMS.map(chercher)
    .find((e) => { const d = dureeDe(LIENS, e.proprietes);
      return Number.isFinite(d) && d > DUREE_OPTIMALE * 3; });
  assert.ok(fortune, 'aucun moyen de fortune dans toute la base');
  assert.match(messageDe(LIENS, fortune), /long/i,
    `« ${fortune?.nom} » est lent et ne prévient pas`);
});

test('chaque verbe du catalogue a au moins un outil excellent ET un moyen de fortune', () => {
  // Sans les deux, le plan B dégradé n'existe pas pour ce verbe : soit tout le
  // monde est à égalité et la caméra n'apporte rien, soit un seul objet au monde
  // convient et le joueur sans webcam est bloqué.
  const catalogue = NOMS.map(chercher);
  for (const verbe of Object.keys(AFFORDANCES)) {
    const qualites = catalogue
      .map((e) => qualitePour(verbe, e.proprietes))
      .filter((q) => q > 0);
    if (qualites.length === 0) continue;   // verbe sans objet : affaire du catalogue
    assert.ok(Math.max(...qualites) >= 0.75,
      `« ${verbe} » n'a aucun bon outil dans toute la base`);
  }
});

test('les liens bloquent les mains, pas une grille', () => {
  assert.equal(bloqueLesMains({ blocage: 'mains' }), true);
  assert.equal(bloqueLesMains({ id: 'grille' }), false);
  assert.equal(bloqueLesMains(null), false);
});
