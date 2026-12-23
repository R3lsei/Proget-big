// resolubilite.js — Preuve qu'une salle peut être terminée (T-014).
//
// Le filet de sécurité du projet. Un jeu d'énigmes a un mode d'échec qui n'en
// est pas vraiment un du point de vue du code : tout fonctionne, rien ne plante,
// et la salle est simplement impossible. Le joueur cherche des heures une
// solution qui n'existe pas, puis abandonne en se croyant en tort.
//
// Aucun test unitaire ne détecte ça. Il faut poser la question autrement :
// « avec les objets présents dans cette salle, existe-t-il un chemin jusqu'à la
// sortie ? » — et refuser de livrer si la réponse est non.
//
// ─── La difficulté réelle : un objet ne peut pas être à deux endroits ────────
// Vérifier que chaque exigence a UNE solution ne suffit pas. Deux plaques de
// pression à maintenir en même temps ont peut-être la même unique brique pour
// solution : chacune est satisfaisable, l'ensemble ne l'est pas. C'est un
// problème d'affectation, pas une suite de questions indépendantes.
//
// D'où un couplage maximal (algorithme de Kuhn) plutôt qu'une boucle de tests.

import { evaluer } from '../utils/conditions.js';
import { objetsPour } from '../perception/affordances.js';
import { RECEPTACLES, TERMINAUX, objetsActivant, declenchePar } from './mecanismes.js';

/**
 * Nombre maximal de réceptacles par salle.
 *
 * Les sous-ensembles satisfaisant la condition de sortie sont énumérés
 * exhaustivement : c'est exact, mais exponentiel. La borne garde le coût sous
 * 65 536 combinaisons et, surtout, elle documente une limite de conception —
 * une salle à plus de seize mécanismes n'est plus une énigme, c'est un tableau
 * de bord. Un test vérifie qu'aucune salle réelle n'en approche.
 */
export const MAX_RECEPTACLES = 16;

/**
 * Type d'un réceptacle déclaré.
 *
 * Une chambre déclare `{ type, x, z }` parce que le bâtisseur a besoin de la
 * position ; le vérificateur, lui, n'en a que faire. Accepter aussi la forme
 * courte `'plaque_pression'` garde les cas de test lisibles sans imposer des
 * coordonnées factices qui ne prouveraient rien.
 */
function typeDeReceptacle(declaration) {
  return typeof declaration === 'string' ? declaration : declaration?.type;
}

/**
 * Objets du catalogue capables de satisfaire un besoin.
 *
 * Un besoin est soit un outil (`{ affordance }`), soit un mécanisme
 * (`{ receptacle }`). Les deux se ramènent au même vocabulaire de propriétés,
 * ce qui permet à cette fonction de rester courte.
 */
export function objetsCapables(besoin, catalogue) {
  if (besoin.affordance) return objetsPour(besoin.affordance, catalogue).map((c) => c.entree);
  if (besoin.receptacle) return objetsActivant(besoin.receptacle, catalogue);
  if (besoin.terminal) {
    return catalogue.filter((entree) => declenchePar(besoin.terminal, entree.proprietes));
  }
  throw new Error(`Besoin mal formé : ${JSON.stringify(besoin)}`);
}

/**
 * Remplace chaque passerelle par la condition qui la sort.
 *
 * Une passerelle n'est pas un mécanisme : c'est un EFFET. Écrire « la sortie
 * exige le pont » revient à écrire « la sortie exige ce qui sort le pont ».
 * L'aplatir ici évite au reste du vérificateur de connaître un troisième type
 * de fait, et garantit qu'on ne peut pas déclarer une passerelle que rien ne
 * déploie.
 */
function aplatirPasserelles(condition, passerelles) {
  // `passerelles` porte ici TOUS les mécanismes dérivés — ponts horizontaux et
  // élévateurs verticaux — parce qu'ils produisent des faits de la même façon.
  // Ne pas y verser les élévateurs laissait `sortie: 'monte_charge'` non résolu :
  // le nom était traité comme une instance de réceptacle, aucune combinaison ne
  // le satisfaisait, et la salle était déclarée infinissable alors que sa zone
  // d'arrivée était parfaitement atteignable — un message d'échec exact sur les
  // symptômes et muet sur la cause.
  if (typeof condition === 'string') {
    const passerelle = passerelles.find((p) => p.id === condition);
    return passerelle
      ? aplatirPasserelles(passerelle.condition, passerelles)
      : condition;
  }
  for (const forme of ['toutes', 'auMoins', 'sans']) {
    if (condition[forme]) {
      return {
        [forme]: condition[forme].map((c) => aplatirPasserelles(c, passerelles)),
      };
    }
  }
  return condition;
}

/**
 * Couplage maximal entre exigences et objets distincts (algorithme de Kuhn).
 *
 * Chaque exigence reçoit un objet que nulle autre ne peut plus prendre. Quand
 * un objet est déjà pris, on tente de reloger son occupant ailleurs — c'est le
 * chemin augmentant, et c'est ce qui distingue une vraie preuve d'une heuristique
 * gloutonne qui échouerait sur des salles pourtant solubles.
 *
 * @param {Array<{id:string, candidats:string[]}>} exigences
 * @returns {Map<string,string>} exigence → objet, incomplète si insoluble
 */
export function coupler(exigences) {
  const prisPar = new Map();

  const reloger = (exigence, visites) => {
    for (const objet of exigence.candidats) {
      if (visites.has(objet)) continue;
      visites.add(objet);
      const occupant = prisPar.get(objet);
      if (occupant === undefined || reloger(occupant, visites)) {
        prisPar.set(objet, exigence);
        return true;
      }
    }
    return false;
  };

  for (const exigence of exigences) reloger(exigence, new Set());

  const affectation = new Map();
  for (const [objet, exigence] of prisPar) affectation.set(exigence.id, objet);
  return affectation;
}

/** Sous-ensembles d'instances satisfaisant la condition, du plus petit au plus grand. */
function combinaisonsSatisfaisantes(condition, instances) {
  if (instances.length > MAX_RECEPTACLES) {
    throw new Error(
      `Salle à ${instances.length} réceptacles : au-delà de ${MAX_RECEPTACLES}, `
      + 'la résolubilité ne peut plus être prouvée exhaustivement.');
  }
  const trouvees = [];
  for (let masque = 0; masque < (1 << instances.length); masque++) {
    const sousEnsemble = instances.filter((_, i) => masque & (1 << i));
    if (evaluer(condition, new Set(sousEnsemble))) trouvees.push(sousEnsemble);
  }
  // Le plus petit d'abord : c'est la solution que le joueur trouvera, et celle
  // qui laisse le plus d'objets libres pour les épreuves.
  return trouvees.sort((a, b) => a.length - b.length);
}

/** Zone toujours atteignable : celle où le joueur commence. */
export const ZONE_DEPART = 'depart';

/** Zone d'un élément déclaré. Tout ce qui n'est pas situé est au départ. */
const zoneDe = (salle, nom) => salle.dans?.[nom] ?? ZONE_DEPART;

/**
 * Progression : quelles zones le joueur finit-il par atteindre ?
 *
 * Le vérificateur ne connaissait que les objets, pas l'ESPACE. Il prouvait
 * qu'une solution existait sans jamais vérifier qu'on pouvait l'atteindre — or
 * une chambre à enchaînements se casse exactement là :
 *
 *     l'outil qui sort la passerelle est de l'autre côté de la passerelle
 *
 * La salle est alors annoncée franchissable et ne l'est pas. Ce genre de blocage
 * ne plante pas, ne lève rien, et coûte au joueur des heures avant l'abandon.
 *
 * On calcule donc un point fixe : avec ce qu'on atteint, qu'active-t-on ; avec ce
 * qu'on active, qu'atteint-on de plus. La croissance est monotone, donc le calcul
 * termine — au pire en autant de tours qu'il y a de zones.
 */
export function zonesAtteintes(salle, catalogue) {
  const atteintes = new Set([ZONE_DEPART]);
  const passerelles = salle.passerelles ?? [];
  let progresse = true;

  while (progresse) {
    progresse = false;
    const disponibles = catalogue.filter(
      (entree) => atteintes.has(zoneDe(salle, entree.nom)));

    // Faits obtenables ici et maintenant. Les réceptacles doivent être tenus
    // SIMULTANÉMENT — d'où le couplage ; les terminaux ne sont qu'empruntés.
    const exigences = Object.keys(salle.receptacles ?? {})
      .filter((i) => atteintes.has(zoneDe(salle, i)))
      .map((instance) => ({
        id: instance,
        candidats: objetsCapables(
          { receptacle: typeDeReceptacle(salle.receptacles[instance]) }, disponibles)
          .map((e) => e.nom),
      }));
    const faits = new Set(coupler(exigences).keys());

    for (const instance of Object.keys(salle.terminaux ?? {})) {
      if (!atteintes.has(zoneDe(salle, instance))) continue;
      const type = typeDeReceptacle(salle.terminaux[instance]);
      if (objetsCapables({ terminal: type }, disponibles).length > 0) faits.add(instance);
    }
    for (const passerelle of passerelles) {
      if (evaluer(passerelle.condition, faits)) faits.add(passerelle.id);
    }
    // Un élévateur est une passerelle qui voyage vers le haut. Il produit donc
    // un fait de la même façon, et le vérificateur n'a rien de nouveau à
    // apprendre — c'était le but. Ce qui change est ailleurs, dans la physique :
    // celui-là PORTE quelqu'un pendant qu'il bouge.
    //
    // L'oublier ici serait la faute de la salle 2 recommencée : une zone que le
    // vérificateur déclare inatteignable alors qu'un mécanisme y mène, ou
    // l'inverse. Les deux sens sont graves ; le second l'est davantage, parce
    // qu'il annonce franchissable une salle qui ne l'est pas.
    for (const lift of salle.elevateurs ?? []) {
      if (evaluer(lift.condition, faits)) faits.add(lift.id);
    }
    // Une épreuve à recours est acquise d'office : la salle offre de quoi la
    // vaincre sans rien exiger du joueur. Sans cette ligne, une zone qu'elle
    // ouvre serait déclarée hors d'atteinte alors qu'on y accède toujours.
    //
    // Et une épreuve SANS recours est acquise dès qu'un objet atteignable sait
    // faire son verbe. C'est la même règle que pour un terminal, à ceci près
    // qu'on demande une affordance au lieu d'un type de prise — et l'oublier
    // avait un effet qu'aucun message ne laissait deviner : la cage du bloc de
    // confinement, qui s'ouvre sur un cadenas crocheté, était déclarée hors
    // d'atteinte, donc la masse qu'elle contient inaccessible, donc la salle
    // infinissable. Le diagnostic affiché nommait la plaque, trois maillons
    // plus loin que la cause.
    for (const epreuve of salle.epreuves ?? []) {
      if (epreuve.recours) { faits.add(epreuve.id); continue; }
      if (objetsCapables({ affordance: epreuve.affordance }, disponibles).length > 0) {
        faits.add(epreuve.id);
      }
    }

    for (const [zone, condition] of Object.entries(salle.zones ?? {})) {
      if (atteintes.has(zone)) continue;
      if (evaluer(condition, faits)) { atteintes.add(zone); progresse = true; }
    }
  }
  return atteintes;
}

/**
 * Une salle peut-elle être terminée avec les objets qu'elle contient ?
 *
 * @param {object} salle
 *   objets       noms d'objets présents (entrées de la base curatée)
 *   receptacles  instance → type de réceptacle
 *   sortie       condition sur les instances de réceptacles
 *   epreuves     [{ id, affordance }] outils nécessaires, utilisés brièvement
 * @param {Function} chercher  résolution d'un nom vers son entrée de base
 */
export function verifierSalle(salle, chercher) {
  const catalogue = [];
  const introuvables = [];
  for (const nom of salle.objets ?? []) {
    const entree = chercher(nom);
    if (entree) catalogue.push(entree);
    else introuvables.push(nom);
  }
  if (introuvables.length) {
    return echec(salle, `objets absents de la base : ${introuvables.join(', ')}`);
  }

  for (const [instance, declaration] of Object.entries(salle.receptacles ?? {})) {
    const type = typeDeReceptacle(declaration);
    if (!RECEPTACLES[type]) return echec(salle, `réceptacle inconnu : ${instance} → ${type}`);
  }
  for (const [instance, declaration] of Object.entries(salle.terminaux ?? {})) {
    const type = typeDeReceptacle(declaration);
    if (!TERMINAUX[type]) return echec(salle, `terminal inconnu : ${instance} → ${type}`);
  }

  // Seul ce que le joueur peut atteindre compte. Un objet posé derrière une
  // passerelle qu'il faut d'abord sortir n'est pas une solution.
  const atteintes = zonesAtteintes(salle, catalogue);
  const horsAtteinte = Object.keys(salle.zones ?? {}).filter((z) => !atteintes.has(z));

  const instances = [
    ...Object.keys(salle.receptacles ?? {}),
    ...Object.keys(salle.terminaux ?? {}),
    // Les épreuves SANS recours en font partie : une sortie qui en nomme une
    // n'avait aucune combinaison capable de la satisfaire, et la salle était
    // déclarée infinissable alors qu'un tournevis posé par terre en venait à
    // bout. Celles À recours sont déjà aplaties en condition toujours vraie —
    // les compter ici en ferait des mécanismes dont il faudrait prouver qu'un
    // objet les active, ce qu'elles n'exigent justement pas.
    ...(salle.epreuves ?? []).filter((e) => !e.recours).map((e) => e.id),
  ].filter((i) => atteintes.has(zoneDe(salle, i)));

  // Seuls les objets des zones atteintes servent de solution. Un objet enfermé
  // derrière une passerelle qu'il faut d'abord sortir n'en est pas une.
  // Une zone hors d'atteinte n'est pas fatale en soi — ce peut être du décor.
  // C'est seulement si la sortie en dépend que la salle est perdue, et la suite
  // le dira avec un message qui nomme la zone.
  const accessible = catalogue.filter((e) => atteintes.has(zoneDe(salle, e.nom)));
  // Une épreuve qui offre un recours est TOUJOURS surmontable : la salle
  // fournit elle-même de quoi en venir à bout. On l'aplatit donc en une
  // condition vide, que la grammaire tient pour vraie — plutôt que d'en faire
  // un mécanisme dont il faudrait prouver qu'un objet l'active, alors que son
  // propre blocage interdit parfois de ramasser cet objet.
  const toujoursVraies = (salle.epreuves ?? [])
    .filter((e) => e.recours)
    .map((e) => ({ id: e.id, condition: { toutes: [] } }));
  const sortie = aplatirPasserelles(
    salle.sortie ?? { toutes: [] },
    [...(salle.passerelles ?? []), ...(salle.elevateurs ?? []), ...toujoursVraies]);
  const combinaisons = combinaisonsSatisfaisantes(sortie, instances);
  if (combinaisons.length === 0) {
    return echec(salle, horsAtteinte.length
      ? `aucune combinaison atteignable n'ouvre la sortie — zone(s) hors d'atteinte : `
        + `${horsAtteinte.join(', ')}`
      : 'aucune combinaison de mécanismes n\'ouvre la sortie');
  }

  const raisons = [];
  for (const combinaison of combinaisons) {
    const verdict = tenter(salle, combinaison, accessible);
    if (verdict.resoluble) return verdict;
    raisons.push(verdict.raison);
  }
  // La raison de la combinaison minimale est la plus parlante : c'est celle que
  // le concepteur avait en tête.
  return echec(salle, raisons[0]);
}

/** Tente de résoudre la salle en activant exactement cette combinaison. */
function tenter(salle, combinaison, catalogue) {
  // Deux natures dans la même combinaison : un réceptacle IMMOBILISE son objet,
  // un terminal ne fait que l'emprunter le temps du geste. Les mélanger dans le
  // couplage exigerait un objet dédié par console, et refuserait des salles
  // parfaitement jouables.
  const surReceptacle = combinaison.filter((i) => salle.receptacles?.[i]);
  const surTerminal = combinaison.filter((i) => salle.terminaux?.[i]);

  const mobilisees = surReceptacle.map((instance) => ({
    id: instance,
    candidats: objetsCapables(
      { receptacle: typeDeReceptacle(salle.receptacles[instance]) }, catalogue)
      .map((entree) => entree.nom),
  }));

  for (const instance of surTerminal) {
    const type = typeDeReceptacle(salle.terminaux[instance]);
    if (objetsCapables({ terminal: type }, catalogue).length === 0) {
      return {
        resoluble: false, salle: salle.id,
        raison: `rien dans la salle ne déclenche « ${instance} » (${type})`,
      };
    }
  }

  for (const exigence of mobilisees) {
    if (exigence.candidats.length === 0) {
      return { resoluble: false, salle: salle.id, raison: `rien n'active « ${exigence.id} »` };
    }
  }

  // Les objets posés sur les mécanismes y restent : il en faut autant que de
  // mécanismes à maintenir, tous différents.
  const affectation = coupler(mobilisees);
  if (affectation.size < mobilisees.length) {
    const orphelines = mobilisees.filter((e) => !affectation.has(e.id)).map((e) => e.id);
    return {
      resoluble: false,
      salle: salle.id,
      raison: `pas assez d'objets distincts : ${orphelines.join(', ')} sans solution `
            + 'une fois les autres mécanismes servis',
    };
  }

  // Chaque outil est utilisé brièvement, jamais en même temps qu'un autre : on
  // le teste donc seul, ajouté aux mécanismes déjà occupés. Le couplage peut
  // alors relaisser un objet à l'outil en déplaçant un autre sur un mécanisme.
  // Terminaux et épreuves se traitent pareil : un geste bref, jamais simultané
  // avec un autre, mais qui a besoin d'un objet non immobilisé à cet instant.
  const gestes = [
    ...surTerminal.map((instance) => ({
      id: instance,
      besoin: { terminal: typeDeReceptacle(salle.terminaux[instance]) },
    })),
    // Une épreuve qui offre un RECOURS n'exige aucun objet : la salle fournit
    // elle-même de quoi en venir à bout, lentement. L'inscrire comme un besoin
    // ferait réclamer au vérificateur un outil que le joueur n'a parfois même
    // pas le droit de ramasser — les liens du Sujet 23 bloquent les mains, et
    // la salle serait déclarée franchissable grâce à un couteau intouchable.
    ...(salle.epreuves ?? [])
      .filter((e) => !e.recours)
      .map((e) => ({ id: e.id, besoin: { affordance: e.affordance } })),
  ];

  for (const epreuve of gestes) {
    const candidats = objetsCapables(epreuve.besoin, catalogue)
      .map((entree) => entree.nom);
    if (candidats.length === 0) {
      return {
        resoluble: false,
        salle: salle.id,
        raison: `aucun objet ne permet « ${epreuve.id} »`,
      };
    }
    const avecOutil = coupler([...mobilisees, { id: `outil:${epreuve.id}`, candidats }]);
    if (avecOutil.size < mobilisees.length + 1) {
      return {
        resoluble: false,
        salle: salle.id,
        raison: `« ${epreuve.id} » n'a plus d'objet disponible une fois les `
              + 'mécanismes maintenus',
      };
    }
  }

  return { resoluble: true, salle: salle.id, combinaison, affectation };
}

function echec(salle, raison) {
  return { resoluble: false, salle: salle.id, raison };
}

/**
 * Vérifie une suite de salles et rassemble tous les échecs.
 *
 * On ne s'arrête pas au premier : un concepteur qui corrige une salle veut
 * connaître les autres dans la foulée, pas relancer la vérification cinq fois.
 */
export function verifierParcours(salles, chercher) {
  const echecs = [];
  for (const salle of salles) {
    const verdict = verifierSalle(salle, chercher);
    if (!verdict.resoluble) echecs.push(verdict);
  }
  return { resoluble: echecs.length === 0, echecs };
}
