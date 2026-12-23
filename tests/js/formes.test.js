// Verrouille les silhouettes des objets (T-045).
//
// Tout objet ramassable était un cube. Le joueur devait donc s'approcher de
// chacun et lire son étiquette pour savoir ce qu'il avait sous les yeux, alors
// que les énigmes demandent « quelque chose de lourd » ou « de métallique et
// d'allongé ». L'énigme n'était pas dure, elle était ILLISIBLE — et c'est ce
// qui a conduit le joueur à demander la solution de deux salles.

import test from 'node:test';
import assert from 'node:assert/strict';

import { formeDe, encombrement, SILHOUETTES, TEINTES } from '../../game/js/rendering/formes.js';
import { CHAMBRES } from '../../game/js/gameplay/chambres.js';
import { chercher, NOMS } from '../../game/js/perception/base/index.js';

test('tout objet posé dans une salle a une silhouette écrite à la main', () => {
  // Ce sont eux qui portent les énigmes. Une brique doit ressembler à une
  // brique, pas à « un bloc lourd générique » — sinon on retombe sur le cube,
  // en mieux colorié.
  for (const chambre of CHAMBRES) {
    for (const nom of chambre.objets ?? []) {
      assert.ok(SILHOUETTES[nom], `${chambre.id} : « ${nom} » n'a pas de silhouette`);
    }
  }
});

test('aucun objet ne dépasse ce qu\'une main peut tenir', () => {
  // Un objet plus large que le joueur le fait se coincer dans les portes, et
  // son gabarit de collision est dérivé de sa silhouette : trop gros ici, il
  // devient trop gros partout.
  for (const nom of Object.keys(SILHOUETTES)) {
    const { largeur, hauteur, profondeur } = encombrement(formeDe(nom));
    for (const [axe, valeur] of [['largeur', largeur], ['hauteur', hauteur], ['profondeur', profondeur]]) {
      assert.ok(valeur <= 0.42, `${nom} : ${axe} de ${valeur.toFixed(2)} m`);
    }
    // Six millimètres et non un centimètre : un téléphone posé à plat en fait
    // neuf, et c'est la bonne épaisseur. Le seuil interdit la feuille d'épaisseur
    // nulle, qui disparaît vue par la tranche ; il ne doit pas interdire les
    // objets réellement minces.
    assert.ok(hauteur > 0.006, `${nom} est plat comme une feuille`);
  }
});

test('les silhouettes reposent AU SOL, jamais enterrées ni flottantes', () => {
  // L'origine d'une silhouette est son point de pose. Une pièce dont le bas
  // descend sous zéro s'enfonce dans le carrelage ; une pièce qui commence
  // au-dessus laisse l'objet léviter.
  for (const [nom, pieces] of Object.entries(SILHOUETTES)) {
    let basLePlusBas = Infinity;
    for (const piece of pieces) {
      const hauteurPiece = piece.couche ? piece.taille[0] : piece.taille[1];
      basLePlusBas = Math.min(basLePlusBas, piece.position[1] - hauteurPiece / 2);
    }
    assert.ok(basLePlusBas > -0.02, `${nom} : enterré de ${(-basLePlusBas).toFixed(3)} m`);
    assert.ok(basLePlusBas < 0.05, `${nom} : lévite de ${basLePlusBas.toFixed(3)} m`);
  }
});

test('toutes les teintes citées existent', () => {
  // Une teinte inconnue tombe sur le repli et l'objet change de couleur sans
  // que rien ne le signale — deux objets censés se distinguer deviennent alors
  // identiques.
  for (const [nom, pieces] of Object.entries(SILHOUETTES)) {
    for (const piece of pieces) {
      assert.ok(TEINTES[piece.teinte], `${nom} : teinte inconnue « ${piece.teinte} »`);
    }
  }
});

test('la forme dérivée suit la propriété, pas le hasard', () => {
  // C'est le cœur de l'idée : le vocabulaire des énigmes EST un vocabulaire de
  // formes. Ce que le joueur voit doit être ce sur quoi le jeu raisonne.
  const tige = formeDe('x', ['allonge', 'mince', 'conducteur'])[0];
  assert.equal(tige.forme, 'cylindre');
  assert.ok(tige.couche, 'une tige doit être couchée, pas plantée');
  assert.equal(tige.teinte, 'metal', 'un objet conducteur doit avoir l\'air métallique');

  const plaque = formeDe('x', ['plat', 'rigide'])[0];
  assert.equal(plaque.forme, 'boite');
  assert.ok(plaque.taille[1] < plaque.taille[0] / 4, 'une chose plate doit être plate');

  const pot = formeDe('x', ['creux', 'contient_liquide'])[0];
  assert.equal(pot.forme, 'cylindre');
});

test('un objet lourd a l\'air plus massif qu\'un objet léger', () => {
  // La plaque de pression demande du LOURD. Si rien ne distingue à l'œil une
  // masse d'un objet léger, le joueur essaie au hasard — ce qui n'est pas
  // résoudre une énigme.
  const lourd = encombrement(formeDe('x', ['lourd', 'rigide']));
  const leger = encombrement(formeDe('x', ['leger', 'rigide']));
  assert.ok(lourd.largeur > leger.largeur, 'le lourd n\'est pas plus gros que le léger');
});

test('toute la base a une silhouette, sans exception', () => {
  // La caméra permet d'invoquer n'importe lequel des quatre cents objets. Un
  // seul sans forme réapparaîtrait comme un cube au milieu du reste.
  for (const nom of NOMS) {
    const pieces = formeDe(nom, chercher(nom).proprietes);
    assert.ok(pieces.length > 0, `${nom} : aucune pièce`);
    const { hauteur } = encombrement(pieces);
    assert.ok(hauteur > 0.005 && hauteur < 0.42, `${nom} : hauteur ${hauteur}`);
  }
});

test('l\'encombrement décrit la forme RÉELLE, pièce par pièce', () => {
  // C'est lui qui donne au corps physique son gabarit de collision. S'il se
  // trompe, on obtient un objet qu'on voit long et qu'on traverse, ou qu'on
  // voit fin et qui se coince dans une porte — et rien ne le signale.
  //
  // Deux façons précises de se tromper, et les tests précédents laissaient
  // passer les deux.

  // 1 · Ignorer la POSITION des pièces. Le couteau est une lame décalée en
  //     avant et un manche décalé en arrière : mesurer chaque pièce depuis le
  //     centre rendrait un couteau deux fois trop court.
  assert.ok(encombrement(formeDe('couteau')).largeur > 0.28,
    'la position des pièces n\'entre pas dans l\'encombrement');

  // 2 · Ignorer la ROTATION. La tige du tournevis est COUCHÉE : sa longueur
  //     part sur X, pas sur Y. La mesurer debout donnerait un objet de deux
  //     centimètres de large — il traverserait les murs par sa longueur.
  assert.ok(encombrement(formeDe('tournevis')).largeur > 0.30,
    'une pièce couchée est mesurée comme si elle était debout');
});
