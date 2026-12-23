// son.js — Ce que le joueur ENTEND, et quand (T-048).
//
// ─── Le constat ─────────────────────────────────────────────────────────────
//
// Le jeu des chambres n'avait pas une ligne d'audio. Pas un pas, pas une porte,
// pas un souffle de ventilation. C'était le plus gros écart de sensation qui
// restait : un laboratoire abandonné parfaitement silencieux ne se lit pas comme
// un lieu abandonné, il se lit comme une image.
//
// Le projet avait pourtant déjà tout ce qu'il faut — `audio.js`, écrit pour la
// première version du jeu : ambiance procédurale en WebAudio, effets, et une
// voix française qui lit les répliques. Rien n'était à inventer, seulement à
// rebrancher, et à compléter des sons que les nouveaux mécanismes exigent.
//
// ─── La règle qui gouverne ce module ────────────────────────────────────────
//
// Un son par ÉVÉNEMENT, jamais par image. Un jeu qui bipe à chaque pas de
// simulation produit un bourdonnement que le joueur finit par ne plus entendre
// — et le jour où quelque chose d'important sonne, il ne l'entend pas non plus.
// Chaque fonction d'ici est donc appelée sur une TRANSITION : la plaque qui
// s'enfonce, le panneau qui cède, la passerelle qui démarre.
//
// L'effort est la seule exception, et c'est délibéré : il doit s'entendre
// pendant qu'il dure, parce que c'est lui qui fait sentir qu'un mauvais outil
// est un mauvais outil. On le module donc en continu au lieu de le déclencher.

import {
  initAudio, resumeAudio, speak,
  sfxSuccess, sfxDeny, sfxPickup, sfxScan, sfxDoorOpen, sfxFootstep,
} from '../audio.js';

let actif = false;
let contexte = null;
let grincement = null;

/**
 * Démarre le son. À appeler sur un GESTE du joueur, jamais avant.
 *
 * Les navigateurs refusent de produire du son sans interaction, et ils le
 * refusent en silence : un `AudioContext` créé au chargement naît suspendu et
 * ne joue rien, sans la moindre erreur. On attend donc le premier clic — celui
 * qui capture déjà la souris — et le jeu devient sonore à ce moment précis.
 */
export function demarrerSon() {
  if (actif) return;
  try {
    initAudio();
    resumeAudio();
    contexte = new (window.AudioContext || window.webkitAudioContext)();
    actif = true;
  } catch {
    // Pas de son : ce n'est pas une raison d'interrompre une partie. Le jeu
    // reste entièrement jouable muet, et c'est le cas de tout ce module.
    actif = false;
  }
}

/** Un bruit bref, synthétisé sur place. Sert aux cas que `audio.js` ne couvre pas. */
function bruit({ frequence, duree, volume = 0.2, type = 'sine', glissade = 0 }) {
  if (!actif || !contexte) return;
  const t = contexte.currentTime;
  const osc = contexte.createOscillator();
  const gain = contexte.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequence, t);
  if (glissade) osc.frequency.exponentialRampToValueAtTime(
    Math.max(30, frequence + glissade), t + duree);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duree);
  osc.connect(gain).connect(contexte.destination);
  osc.start(t);
  osc.stop(t + duree + 0.02);
}

/** Une plaque qui s'enfonce : grave, mat, sans résonance. */
export const plaqueEnfoncee = () => bruit({
  frequence: 150, duree: 0.16, volume: 0.26, type: 'square', glissade: -60 });

/** Une plaque qu'on libère : le même geste à l'envers. */
export const plaqueRelachee = () => bruit({
  frequence: 95, duree: 0.13, volume: 0.18, type: 'square', glissade: 55 });

/** Un terminal qui s'enclenche. */
export const terminalEnclenche = () => sfxSuccess();

/** Refus : l'objet ne convient pas. */
export const refus = () => sfxDeny();

/** Prise et dépose d'un objet. */
export const prise = () => sfxPickup();

/** Un objet reconnu par la caméra. */
export const scanReussi = () => sfxScan();

/** La porte de sortie. */
export const porteOuverte = () => sfxDoorOpen();

/** Un pas. Appelé par la boucle, à cadence, jamais par image. */
export const pas = () => sfxFootstep();

/** Un panneau qui cède : bois qui craque puis chute métallique. */
export function obstacleCede() {
  bruit({ frequence: 320, duree: 0.09, volume: 0.3, type: 'sawtooth', glissade: -180 });
  setTimeout(() => bruit({
    frequence: 110, duree: 0.42, volume: 0.34, type: 'triangle', glissade: -60 }), 110);
}

/** Le gyrophare, puis le moteur : une machine de levage qui s'annonce. */
export function levageDemarre() {
  bruit({ frequence: 740, duree: 0.12, volume: 0.22, type: 'square' });
  setTimeout(() => bruit({ frequence: 740, duree: 0.12, volume: 0.22, type: 'square' }), 420);
}

/** Le rideau d'un casier qui remonte. */
export function casierOuvre() {
  bruit({ frequence: 190, duree: 0.5, volume: 0.2, type: 'sawtooth', glissade: 240 });
}

/**
 * Le grincement de l'effort, modulé en CONTINU.
 *
 * Seul son du jeu qui ne soit pas un événement, et pour une raison précise : le
 * plan B dégradé ne vaut que si l'on SENT la différence entre un bon outil et un
 * moyen de fortune. La jauge le montre à l'œil ; le grincement le dit à
 * l'oreille, et l'oreille n'a pas besoin qu'on la dirige vers le bon coin de
 * l'écran.
 *
 * Sa hauteur suit l'avancement : il monte à mesure qu'on vient à bout de la
 * chose. Un bourdonnement constant se confondrait avec l'ambiance.
 */
export function effort(avancement, enCours) {
  if (!actif || !contexte) return;
  if (!enCours) {
    if (grincement) {
      grincement.gain.gain.setTargetAtTime(0, contexte.currentTime, 0.04);
      const fini = grincement;
      setTimeout(() => { try { fini.osc.stop(); } catch { /* déjà arrêté */ } }, 220);
      grincement = null;
    }
    return;
  }
  if (!grincement) {
    const osc = contexte.createOscillator();
    const gain = contexte.createGain();
    const filtre = contexte.createBiquadFilter();
    osc.type = 'sawtooth';
    filtre.type = 'bandpass';
    filtre.frequency.value = 900;
    filtre.Q.value = 2.5;
    gain.gain.value = 0;
    osc.connect(filtre).connect(gain).connect(contexte.destination);
    osc.start();
    gain.gain.setTargetAtTime(0.1, contexte.currentTime, 0.05);
    grincement = { osc, gain, filtre };
  }
  grincement.osc.frequency.setTargetAtTime(
    70 + avancement * 90, contexte.currentTime, 0.08);
  grincement.filtre.frequency.setTargetAtTime(
    700 + avancement * 900, contexte.currentTime, 0.08);
}

/** Une réplique du Dr Lenoir. Muette si la synthèse vocale manque. */
export const dire = (texte) => { if (actif) speak(texte); };
