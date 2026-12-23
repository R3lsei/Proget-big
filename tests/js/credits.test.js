// Verrouille les attributions affichées dans le jeu (T-050).
//
// ─── Pourquoi ce fichier est le plus important du lot ──────────────────────
//
// `plante-pot.glb` est en CC-BY 4.0. Cette licence exige que l'attribution
// accompagne l'ŒUVRE, pas le dépôt : un joueur qui télécharge le jeu doit
// pouvoir lire qui a fait le modèle. `models/vegetation/CREDITS.md` l'écrivait
// déjà — « tant qu'il n'existe pas, ce modèle ne doit pas partir dans une
// version publique ».
//
// Un écran de crédits écrit une fois et jamais revérifié suffit le jour où on
// l'écrit, et seulement ce jour-là. Le prochain modèle importé ne s'y ajoutera
// pas tout seul, et personne ne s'en apercevra — jusqu'à ce que quelqu'un
// d'autre s'en aperçoive. Ces tests comparent donc l'écran aux fichiers de
// licences du dépôt, et refusent l'écart.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  CREDITS, attributionsObligatoires, texteDesCredits, LICENCES_EXIGEANTES,
} from '../../game/js/app/credits.js';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const lire = (chemin) => readFileSync(join(RACINE, chemin), 'utf8');

test('tout modèle à attribution obligatoire est nommé dans le jeu', () => {
  // On lit le tableau des licences du dépôt et l'on exige que chaque ligne
  // marquée « oui » se retrouve à l'écran. C'est la seule façon de ne pas
  // dépendre de la vigilance de celui qui ajoutera le prochain fichier.
  const tableau = lire('game/models/vegetation/CREDITS.md');
  const ecran = texteDesCredits();

  const lignesObligatoires = tableau.split('\n')
    .filter((l) => l.startsWith('|') && /\*\*oui\*\*/.test(l));
  assert.ok(lignesObligatoires.length > 0,
    'plus aucune ligne à attribution obligatoire : le tableau a-t-il changé de forme ?');

  for (const ligne of lignesObligatoires) {
    const origine = ligne.split('|')[2]?.trim() ?? '';
    // On ne compare pas la phrase entière — elle est rédigée, pas normalisée.
    // On exige que l'ŒUVRE soit nommée, ce qui est précisément l'obligation.
    const oeuvre = origine.split(',')[0].trim();
    assert.ok(ecran.includes(oeuvre),
      `« ${oeuvre} » est en attribution obligatoire et n'apparaît pas à l'écran`);
  }
});

test('three.js et le modèle de reconnaissance sont crédités', () => {
  // MIT et Apache 2.0 exigent la mention dans toute redistribution. Le jeu les
  // embarque tous les deux pour fonctionner sans réseau — ce qui en fait une
  // redistribution, et pas un simple usage.
  const ecran = texteDesCredits();
  assert.match(ecran, /three\.js/i);
  assert.match(ecran, /MIT/);
  assert.match(ecran, /MobileNet/i);
  assert.match(ecran, /Apache 2\.0/);
});

test('chaque entrée nomme une œuvre, un auteur et une licence', () => {
  // Une attribution sans auteur n'attribue rien. C'est le genre d'oubli qui
  // passe inaperçu parce que l'écran a l'air plein.
  for (const lot of CREDITS) {
    assert.ok(lot.titre, 'un lot sans titre');
    assert.ok(lot.entrees.length > 0, `le lot « ${lot.titre} » est vide`);
    for (const e of lot.entrees) {
      assert.ok(e.oeuvre, `œuvre sans nom dans « ${lot.titre} »`);
      assert.ok(e.auteur, `« ${e.oeuvre} » n'a pas d'auteur`);
      assert.ok(e.licence, `« ${e.oeuvre} » n'a pas de licence`);
    }
  }
});

test('les licences exigeantes sont reconnues comme telles', () => {
  // La liste est DÉDUITE de la licence, jamais déclarée à part : on ne peut pas
  // ajouter une œuvre en oubliant de cocher une case qui n'existe pas.
  const obligatoires = attributionsObligatoires().map((e) => e.oeuvre);
  assert.ok(obligatoires.includes('Diffuse Transmission Plant'),
    'le modèle CC-BY du jeu n\'est pas compté comme obligatoire');
  const cc0 = CREDITS.flatMap((l) => l.entrees).filter((e) => e.licence === 'CC0 1.0');
  for (const e of cc0) {
    assert.ok(!obligatoires.includes(e.oeuvre),
      `« ${e.oeuvre} » est en CC0 et compté comme obligatoire`);
  }
  assert.ok(!LICENCES_EXIGEANTES.includes('CC0 1.0'));
});

test('aucun fichier de licence du dépôt n\'est resté sans écran', () => {
  // Trois dossiers portent un CREDITS.md. Si un quatrième apparaît, c'est qu'un
  // lot d'assets est entré sans passer par ici, et l'écran ment par omission.
  const trouves = [];
  const explorer = (dossier) => {
    for (const entree of readdirSync(join(RACINE, dossier), { withFileTypes: true })) {
      if (entree.name === 'node_modules' || entree.name.startsWith('.')) continue;
      const chemin = `${dossier}/${entree.name}`;
      if (entree.isDirectory()) explorer(chemin);
      else if (entree.name === 'CREDITS.md') trouves.push(chemin);
    }
  };
  explorer('game');
  assert.deepEqual(trouves.sort(), [
    'game/lib/CREDITS.md',
    'game/lib/model/CREDITS.md',
    'game/models/vegetation/CREDITS.md',
  ], 'un lot d\'assets est entré sans être ajouté à l\'écran de crédits');
});
