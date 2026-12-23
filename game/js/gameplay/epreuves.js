// epreuves.js — Les obstacles qui demandent un VERBE (T-047).
//
// ─── Le défaut que ce module répare ─────────────────────────────────────────
//
// Le moteur connaît vingt-cinq verbes — couper, faire levier, crocheter,
// éteindre, éclairer, chronométrer… — et les salles n'en utilisaient que deux :
// lourd et léger. Aucun obstacle ne demandait jamais autre chose qu'un poids.
//
// C'est précisément ce qui rendait la caméra inutile. Montrer un objet réel ne
// pouvait produire qu'un doublon de ce que la salle contenait déjà, puisque la
// seule question posée était « est-ce lourd ? ». Le mécanisme central du jeu
// n'avait rien à mordre.
//
// Le champ `epreuves` existait depuis le début dans les déclarations de
// chambre, et le vérificateur de résolubilité le lisait — mais rien ne le
// bâtissait. On l'avait retiré des salles plutôt que de le construire, en
// écrivant que c'était le seul choix à exclure. Le voici construit.
//
// ─── Le plan B dégradé, et pourquoi il était déjà écrit ─────────────────────
//
// `affordances.js` dit, en tête de son catalogue :
//
//     « La qualité règle la DURÉE et le BRUIT de l'action, pas son résultat :
//       aucune solution n'est un piège. »
//
// La règle était posée et jamais appliquée. Elle l'est ici, et c'est elle qui
// résout la tension du projet : une salle doit rester franchissable sans
// caméra, mais la caméra doit servir à quelque chose.
//
// Réponse : les DEUX marchent, et l'une est franchement meilleure. Un couteau
// tranche un lien en une seconde ; une arête de tôle le scie en six. Le joueur
// sans webcam finit la salle ; celui qui montre le bon outil la finit mieux, et
// il le SENT, parce qu'il a vu la jauge se remplir d'un coup.
//
// ─── Ce que ce module ne fait pas ────────────────────────────────────────────
//
// Il ne dessine rien et ne connaît pas le joueur. Il répond à trois questions —
// cet objet peut-il ? combien de temps ? où en est-on ? — et ce sont des
// fonctions pures. Une épreuve mal réglée ne plante pas : elle rend une salle
// pénible, ce qui ne se voit qu'en jouant, et seulement si l'on joue jusque-là.

import { permet, AFFORDANCES, QUALITE_MINIMALE } from '../perception/affordances.js';

/**
 * Durée d'une épreuve menée avec le MEILLEUR outil possible, en secondes.
 *
 * Courte à dessein. Ce n'est pas l'attente qui récompense le bon outil, c'est le
 * contraste : si l'outil juste prenait déjà trois secondes, le moyen de fortune
 * en prendrait dix et l'on aurait fabriqué deux corvées au lieu d'un choix.
 */
export const DUREE_OPTIMALE = 1.1;

/**
 * Multiplicateur de durée pour un moyen de fortune.
 *
 * À qualité minimale (0,5), l'action prend un peu plus de cinq secondes contre
 * une. Assez pour qu'on préfère franchement le bon outil, pas assez pour qu'on
 * abandonne : le but est de rendre la caméra DÉSIRABLE, jamais obligatoire.
 */
const PENALITE_FORTUNE = 9;

/**
 * Durée d'un RECOURS : le moyen que la salle offre à qui n'a rien, en secondes.
 *
 * ─── Pourquoi un recours doit exister, et sans les mains ───────────────────
 *
 * Les liens du Sujet 23 empêchent de rien ramasser. Un obstacle qui bloque les
 * mains ne peut donc pas se résoudre avec un objet tenu : si la salle n'offrait
 * rien d'autre, elle serait close pour qui n'a pas de webcam, et le
 * vérificateur de résolubilité jurerait pourtant qu'elle est franchissable
 * puisqu'un couteau traîne au sol — un couteau que ces liens interdisent
 * justement de prendre.
 *
 * Le recours est donc une FIXTURE : une arête de tôle, un coin de machine, quoi
 * que ce soit de la salle elle-même contre quoi on peut frotter. Long, pénible,
 * et il marche toujours. C'est le plan B dégradé dans sa forme la plus pure.
 */
export const DUREE_RECOURS = 7.5;

/** Qualité d'un objet pour une action, entre 0,5 et 1. Zéro s'il ne peut pas. */
export function qualitePour(affordance, proprietes) {
  if (!permet(affordance, proprietes)) return 0;
  const favorise = AFFORDANCES[affordance]?.favorise ?? [];
  if (favorise.length === 0) return 1;
  const ensemble = proprietes instanceof Set ? proprietes : new Set(proprietes ?? []);
  const acquises = favorise.filter((p) => ensemble.has(p)).length;
  return QUALITE_MINIMALE + QUALITE_MINIMALE * (acquises / favorise.length);
}

/**
 * Combien de temps cet objet met-il à venir à bout de cette épreuve ?
 *
 * `Infinity` s'il ne le peut pas du tout — une valeur qu'aucune boucle de jeu ne
 * peut confondre avec « bientôt ». Rendre une grande durée finie inviterait à
 * tenir la touche pour voir, et le joueur conclurait que le jeu l'ignore.
 */
export function dureeDe(epreuve, proprietes) {
  const qualite = qualitePour(epreuve.affordance, proprietes);
  // Les mains vides devant un obstacle qui offre un recours : c'est lui qui
  // travaille, lentement. Ailleurs, les mains vides ne font rien.
  if (qualite === 0) return epreuve.recours && estVide(proprietes) ? DUREE_RECOURS : Infinity;
  // Linéaire entre la qualité pleine et la qualité minimale. Une courbe serait
  // plus jolie sur le papier et illisible en jeu : le joueur doit pouvoir
  // constater « celui-là va deux fois plus vite », pas déduire une exponentielle.
  const manque = (1 - qualite) / (1 - QUALITE_MINIMALE);
  return DUREE_OPTIMALE * (1 + manque * (PENALITE_FORTUNE - 1));
}

/**
 * Ce que le joueur doit lire quand il fait face à une épreuve.
 *
 * Trois situations, trois phrases, et la distinction compte. « Vous n'avez rien
 * pour ça » et « ça va être long » ne demandent pas la même décision : la
 * première envoie chercher, la seconde laisse choisir entre patienter et mieux
 * s'équiper. Les confondre, c'est renvoyer le joueur fouiller une salle où il a
 * déjà tout ce qu'il faut.
 */
const estVide = (proprietes) => !proprietes
  || (proprietes instanceof Set ? proprietes.size : proprietes.length) === 0;

export function messageDe(epreuve, porte) {
  const verbe = AFFORDANCES[epreuve.affordance]?.libelle ?? epreuve.affordance;
  if (!porte) {
    return epreuve.recours
      ? `E — ${epreuve.recours} (ça va être très long)`
      : `${epreuve.libelle} — il faudrait de quoi ${verbe.toLowerCase()}.`;
  }
  // ─── Le refus qui ENSEIGNE ────────────────────────────────────────────────
  //
  // Jusqu'ici, un objet inutile ne faisait rien, et le message disait seulement
  // « n'y fera rien ». C'est suffisant tant qu'il s'agit d'un objet qui ne sert
  // à rien ; ça ne l'est plus pour un objet qui serait NUISIBLE.
  //
  // Le catalogue des affordances l'avait écrit en toutes lettres pour ce verbe :
  // l'huile et l'alcool sont exclus parce qu'ils aggravent un incendie, et les
  // accepter donnerait « une solution qui a l'air juste et qui échoue — le pire
  // des retours ». Les refuser en silence est à peine mieux : le joueur
  // apporte un bidon devant un feu, rien ne se passe, et il en conclut que le
  // jeu n'a pas compris. L'épreuve dit donc POURQUOI, et le joueur apprend
  // quelque chose de vrai en échange de son erreur.
  if (epreuve.aggrave && porte.proprietes?.includes(epreuve.aggrave)) {
    return `${epreuve.libelle} — ${porte.nom} est ${epreuve.aggrave}. Ça le nourrirait.`;
  }
  const duree = dureeDe(epreuve, porte.proprietes);
  if (duree === Infinity) {
    return `${epreuve.libelle} — ${porte.nom} n'y fera rien. Il faut de quoi ${verbe.toLowerCase()}.`;
  }
  if (duree > DUREE_OPTIMALE * 2.5) {
    return `E — ${verbe.toLowerCase()} avec ${porte.nom} (ça va être long)`;
  }
  return `E — ${verbe.toLowerCase()} avec ${porte.nom}`;
}

/**
 * Avance une épreuve d'un pas de simulation.
 *
 * Renvoie l'avancement entre 0 et 1. L'épreuve RECULE quand on relâche, au lieu
 * de se figer : une barre qui garde ses acquis invite à marteler la touche, et
 * l'on perd l'idée même d'un effort continu. Elle recule moins vite qu'elle
 * n'avance, pour qu'un lâcher d'une demi-seconde ne ruine pas quatre secondes
 * d'effort — une punition que le joueur lit comme un bogue de commande.
 */
export function avancerEpreuve(avancement, epreuve, porte, dt, enCours) {
  if (!enCours) return Math.max(0, avancement - dt / (DUREE_OPTIMALE * 3));
  // Pas de garde contre l'incapacité : `dureeDe` rend `Infinity`, et `dt` divisé
  // par l'infini vaut zéro. L'avancement reste donc exactement où il est, sans
  // qu'on ait à le dire deux fois. Une garde explicite existait ici ; elle ne
  // changeait rien, et un test l'a montrée en y survivant.
  return Math.min(1, avancement + dt / dureeDe(epreuve, porte?.proprietes ?? []));
}

/**
 * Une épreuve bloque-t-elle les mains du joueur ?
 *
 * Les liens du Sujet 23 sont le seul obstacle qui ne soit pas DANS la salle mais
 * SUR le joueur, et c'est ce qui en fait la première leçon du jeu : tant qu'ils
 * tiennent, on ne ramasse rien, et il faut donc trouver une solution qui ne
 * passe pas par les mains. Montrer un objet à la caméra en est une.
 */
export const bloqueLesMains = (epreuve) => epreuve?.blocage === 'mains';
