// credits.js — Les attributions, dans le jeu (T-050).
//
// ─── Ce n'est pas du confort, c'est une obligation ──────────────────────────
//
// `plante-pot.glb` est sous licence CC-BY 4.0, et une licence CC-BY exige que
// l'attribution accompagne l'ŒUVRE — pas le dépôt de code. Un joueur qui
// télécharge le jeu doit pouvoir lire qui a fait le modèle qu'il regarde.
//
// Le fichier `models/vegetation/CREDITS.md` le disait déjà, en toutes lettres :
// « Tant qu'il n'existe pas, ce modèle ne doit pas partir dans une version
// publique. » L'écran existe maintenant, et le jeu peut sortir.
//
// Le projet embarque aussi three.js (MIT) et un modèle de reconnaissance
// d'objets en Apache 2.0 : deux licences qui exigent elles aussi la mention
// dans toute redistribution. Elles sont ici pour la même raison.
//
// ─── Pourquoi les données vivent dans un module, et pas dans la page ────────
//
// Parce qu'un test peut alors comparer cet écran aux fichiers CREDITS.md du
// dépôt et refuser le jour où un modèle à attribution obligatoire n'y figure
// pas. Une obligation légale qui ne tient qu'à la vigilance de celui qui ajoute
// un fichier est une obligation qu'on finira par manquer — et cela se découvre
// toujours après la publication.

/** Les attributions, par lot. Chaque entrée nomme l'œuvre, l'auteur, la licence. */
export const CREDITS = Object.freeze([
  {
    titre: 'Modèles 3D — attribution obligatoire',
    entrees: [
      {
        oeuvre: 'Diffuse Transmission Plant',
        auteur: 'Khronos Group — glTF Sample Assets',
        licence: 'CC-BY 4.0',
        note: 'recompressé et simplifié pour le jeu ; la version dérivée porte '
          + 'la même licence et la même obligation',
      },
    ],
  },
  {
    titre: 'Modèles 3D — domaine public',
    entrees: [
      {
        oeuvre: 'Stylized Nature MegaKit',
        auteur: 'Quaternius — quaternius.com',
        licence: 'CC0 1.0',
        note: 'dix-neuf plantes. CC0 n\'exige rien ; cités par correction',
      },
      {
        oeuvre: 'Modular SciFi MegaKit',
        auteur: 'Quaternius — quaternius.com',
        licence: 'CC0 1.0',
        note: 'vingt meubles de laboratoire',
      },
      {
        oeuvre: 'Glass Vase with Flowers',
        auteur: 'Khronos Group — glTF Sample Assets',
        licence: 'CC0 1.0',
      },
    ],
  },
  {
    titre: 'Logiciels embarqués',
    entrees: [
      {
        oeuvre: 'three.js r160',
        auteur: 'three.js authors, 2010-2023',
        licence: 'MIT',
        note: 'moteur de rendu, chargeurs et chaîne de post-traitement',
      },
      {
        oeuvre: 'SSDLite MobileNet V2 (COCO 2017)',
        auteur: 'TensorFlow.js models — Google',
        licence: 'Apache 2.0',
        note: 'la reconnaissance d\'objets par la webcam ; poids embarqués pour '
          + 'que le jeu marche sans réseau',
      },
      {
        oeuvre: 'Draco',
        auteur: 'Google',
        licence: 'Apache 2.0',
        note: 'décompression de la géométrie',
      },
    ],
  },
]);

/**
 * Les œuvres dont l'attribution est juridiquement EXIGÉE.
 *
 * CC0 est une renonciation : rien n'est dû. CC-BY, MIT et Apache 2.0 exigent
 * tous la mention. La liste est déduite de la licence et non déclarée à part,
 * pour qu'on ne puisse pas ajouter une œuvre en oubliant de cocher la case.
 */
export const LICENCES_EXIGEANTES = Object.freeze(['CC-BY 4.0', 'MIT', 'Apache 2.0']);

export function attributionsObligatoires() {
  return CREDITS.flatMap((lot) => lot.entrees)
    .filter((e) => LICENCES_EXIGEANTES.includes(e.licence));
}

/** L'écran, en texte brut. Sert à la page, et rend le contenu testable tel quel. */
export function texteDesCredits() {
  const lignes = ['NOVA-7', '', 'Ce jeu embarque des œuvres de tiers.', ''];
  for (const lot of CREDITS) {
    lignes.push(lot.titre.toUpperCase(), '');
    for (const e of lot.entrees) {
      lignes.push(`  ${e.oeuvre} — ${e.auteur}`);
      lignes.push(`  ${e.licence}${e.note ? ` · ${e.note}` : ''}`);
      lignes.push('');
    }
  }
  return lignes.join('\n');
}
