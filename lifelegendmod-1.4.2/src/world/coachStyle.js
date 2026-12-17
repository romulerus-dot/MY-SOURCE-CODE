'use strict';
// Le caractère de son entraîneur (ajout choisi le 2026-11-30) : formateur, exigeant, tacticien ou protecteur. Tiré du nom
// de l'entraîneur (toujours le même pour le même homme, sans IA). Il colore ce que l'IA lui fait dire (facts.coach_personality)
// et pèse sur trois choses du code : Influence (le formateur +3 tant que le joueur a 21 ans ou moins), les demandes de
// système et de consignes (plus dures avec un tacticien) et la discipline (l'exigeant réagit à 2 points d'écarts, le
// protecteur à 4, les autres à 3 : src/world/conduct.js).

const crypto = require('crypto');

const STYLES = ['developer', 'demanding', 'tactician', 'protective'];
const DESCRIPTION_EN = {
  developer: 'a developer of players: patient, likes to give young players minutes, explains his choices and talks a lot about progress',
  demanding: 'demanding and strict: very high standards, little patience with excuses or indiscipline, rare and short praise',
  tactician: 'a tactician: thinks in systems and details, prepares every match, hates improvisation and rarely changes his plan because a player asks',
  protective: 'protective of his players: defends them in public, settles problems behind closed doors, patient with mistakes',
};
const TRIGGER = { demanding: 2, protective: 4 };
const YOUNG_AGE = 21, YOUNG_BONUS = 3, TACTICIAN_DIFFICULTY = 10;

const plain = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
function coachStyleOf(name) {
  const key = plain(name);
  if (!key) return null;
  return STYLES[crypto.createHash('sha1').update(`coach|${key}`).digest().readUInt32BE(0) % STYLES.length];
}

// Points d'écarts qui déclenchent une réaction de cet entraîneur (3 par défaut).
const triggerFor = (name, fallback = 3) => TRIGGER[coachStyleOf(name)] ?? fallback;
// Bonus d'Influence : le formateur fait confiance aux jeunes.
const youngBonus = (name, age) => (coachStyleOf(name) === 'developer' && Number.isInteger(age) && age <= YOUNG_AGE ? YOUNG_BONUS : 0);

function coachFacts(name) {
  const style = coachStyleOf(name);
  return style ? { coach: name, character: DESCRIPTION_EN[style] } : undefined;
}

module.exports = { coachStyleOf, triggerFor, youngBonus, coachFacts, STYLES, DESCRIPTION_EN, YOUNG_AGE, YOUNG_BONUS, TACTICIAN_DIFFICULTY };
