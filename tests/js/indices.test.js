// Verrouille l'aide contextuelle (T-046).
//
// Un indice faux ne plante pas : il envoie le joueur chercher au mauvais
// endroit, et celui-là s'en souviendra plus longtemps que du blocage qu'il
// voulait résoudre. Ces tests portent donc sur les deux façons de se tromper —
// répéter une étape déjà franchie, et livrer la solution.

import test from 'node:test';
import assert from 'node:assert/strict';

import { indiceDe, SALLES_AIDEES } from '../../game/js/gameplay/indices.js';
import { CHAMBRES, faitsPossiblesDe } from '../../game/js/gameplay/chambres.js';

test('chaque chambre a un parcours d\'indices', () => {
  // Une salle ajoutée sans aide est une salle où le joueur n'a aucun recours —
  // exactement la situation qui a motivé ce module.
  for (const chambre of CHAMBRES) {
    assert.ok(SALLES_AIDEES.includes(chambre.id), `${chambre.id} n'a aucun indice`);
    assert.ok(indiceDe(chambre, new Set()).length > 40,
      `${chambre.id} : premier indice trop maigre`);
  }
});

test('l\'indice AVANCE quand le joueur avance', () => {
  // Le défaut d'un indice figé : il répète ce qu'on sait déjà dès qu'on a
  // franchi une étape, et le joueur apprend à ne plus le lire.
  const serre = CHAMBRES[1];
  const debut = indiceDe(serre, new Set());
  const apresPont = indiceDe(serre, new Set(['pont', 'boitier']));
  const apresTout = indiceDe(serre, new Set(['pont', 'boitier', 'plaque_charge', 'capteur']));
  assert.notEqual(debut, apresPont, 'l\'indice ne bouge pas une fois le pont sorti');
  assert.notEqual(apresPont, apresTout, 'l\'indice ne bouge pas une fois les plaques tenues');
});

test('l\'indice ne revient jamais en arrière', () => {
  // Ajouter un fait ne doit jamais ramener à une étape antérieure : le joueur
  // en conclurait qu'il a défait quelque chose.
  const halle = CHAMBRES[2];
  // La chaîne complète, maillon par maillon : déverrouiller, ouvrir le casier,
  // lester la plaque, embarquer.
  const suite = [
    new Set(),
    new Set(['boitier_levage']),
    new Set(['boitier_levage', 'capteur_casier']),
    new Set(['boitier_levage', 'capteur_casier', 'plaque_rappel']),
    new Set(['boitier_levage', 'capteur_casier', 'plaque_rappel', 'monte_charge']),
  ];
  const vus = new Set();
  for (const faits of suite) {
    const texte = indiceDe(halle, faits);
    assert.ok(!vus.has(texte), 'un indice déjà montré réapparaît plus tard');
    vus.add(texte);
  }
});

test('aucun indice ne nomme l\'objet qui résout la salle', () => {
  // La règle de conception, et elle se teste. Un indice qui dit « prends le
  // tournevis » met fin à la recherche ; il doit décrire la PROPRIÉTÉ cherchée
  // — métallique, allongé, lourd — et laisser le joueur faire le lien.
  const interdits = ['tournevis', 'brique', 'pot de fleurs', 'extincteur',
    'caillou', 'couteau', 'arrosoir', 'téléphone'];
  for (const chambre of CHAMBRES) {
    for (const faits of [new Set(), new Set(['pont']), new Set(['boitier_levage'])]) {
      const texte = indiceDe(chambre, faits).toLowerCase();
      for (const mot of interdits) {
        assert.ok(!texte.includes(mot),
          `${chambre.id} : l'indice livre la solution (« ${mot} »)`);
      }
    }
  }
});

test('les indices parlent des mécanismes qui existent vraiment', () => {
  // Un parcours écrit à la main peut citer un fait qu'on a renommé ou supprimé,
  // et l'aide devient alors un mensonge silencieux. On vérifie que chaque étape
  // se déclenche bien sur des faits que la salle produit réellement.
  for (const chambre of CHAMBRES) {
    // Liste lue à la source, et non recopiée ici : les épreuves manquaient à
    // cette énumération, et l'aide s'arrêtait à l'avant-dernière étape sans que
    // rien ne le signale. C'est le quatrième endroit du projet à avoir recopié
    // cette liste, et le quatrième à en oublier un morceau.
    const reels = faitsPossiblesDe(chambre);
    // On avance l'aide fait par fait ; si un fait inconnu était exigé, l'indice
    // final ne serait jamais atteint.
    const dernier = indiceDe(chambre, reels);
    const premier = indiceDe(chambre, new Set());
    assert.notEqual(dernier, premier,
      `${chambre.id} : l'aide n'avance pas même avec TOUS les faits de la salle`);
  }
});

test('une chambre inconnue le dit au lieu de se taire', () => {
  assert.ok(indiceDe({ id: 'inexistante' }, new Set()).length > 10);
  assert.ok(indiceDe(undefined, new Set()).length > 10);
});
