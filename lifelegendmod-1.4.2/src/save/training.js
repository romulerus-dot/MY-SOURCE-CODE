'use strict';
// Réglages de l'écran « Entraînement » de Become a Legend, tels que le jeu les garde dans la sauvegarde.
// Trouvés en comparant des sauvegardes avant / après un changement (Bozok, 28/10/2026) ; même endroit chez Abline.
// Les jours restants affichés par le jeu (« 67 jour(s) restant(s) ») ne sont pas dans la sauvegarde.

const TRAINING = 0xC7DCEC;      // 8 barres (0-6), points compétence, points poste, points restants, total, puis codes u8 à +0xC et +0x10
const NONE = 108;               // « Aucun(e) » pour le geste comme pour le poste
const BAR_MAX = 6;
// Le code du geste est aussi le numéro de son bit « acquis » compté depuis l'octet 28 de la fiche du joueur :
// Abline entraînait le geste 94, puis le bit 94 s'est allumé et l'entraînement est passé au geste suivant (20/10/2026).
const SKILL_BITS_FROM = 28;
const SKILL_CODES = [67, NONE]; // les 41 gestes du jeu, 67 à 107

// Libellés français de l'écran du jeu.
const BARS = [['shooting', 'Tirs'], ['passing', 'Passes'], ['dribbling', 'Dribble'], ['defending', 'Défense'],
  ['speed', 'Vitesse'], ['strength', 'Force'], ['stamina', 'Endurance'], ['goalkeeping', 'Talent de GB']];
// Gestes du jeu : [nom français, nom anglais] tels que le jeu les affiche (textes du jeu, fra/eng string/all.str).
// Numéros d'après la fiche du joueur du « PES21 BAL Ultimate Editor » d'AlexDelPiero23 (lu sans l'exécuter) ;
// 106 = Frappes de loin vérifié sur l'écran du jeu. Les autres langues sont dans les dictionnaires de l'interface.
const SKILLS = {
  67: ['Feinte de ciseaux', 'Scissors Feint'], 68: ['Virgule', 'Flip Flap'], 69: ['Roulette', 'Marseille Turn'],
  70: ['Coup du sombrero', 'Sombrero'], 71: ['Crochet arrière demi-tour', 'Cut Behind & Turn'],
  72: ['Rebond intérieur', 'Scotch Move'], 73: ['Tête', 'Heading'], 74: ['Tir lointain', 'Long Range Drive'],
  75: ['Frappe du cou-de-pied', 'Knuckle Shot'], 76: ['Tirs acrobatiques', 'Acrobatic Finishing'],
  77: ['Talonnade', 'Heel Trick'], 78: ['Tirs 1re intention', 'First-time Shot'],
  79: ['Passes en une touche', 'One-touch Pass'], 80: ['Passes dosées', 'Weighted Pass'],
  81: ['Centres millimétrés', 'Pinpoint Crossing'], 82: ['Effet extérieur', 'Outside Curler'],
  83: ['Coup du foulard', 'Rabona'], 84: ['Passe lobée basse', 'Low Lofted Pass'],
  85: ['GB Dégagement bas', 'GK Low Punt'], 86: ['Touche longue', 'Long Throw'],
  87: ['Long dégagement', 'GK Long Throw'], 88: ['Roublardise', 'Gamesmanship'], 89: ['Marquage', 'Man Marking'],
  90: ['Poursuivant', 'Track Back'], 91: ['Dégagement acrobatique', 'Acrobatic Clear'], 92: ['Capitaine', 'Captaincy'],
  93: ['Joker', 'Super-sub'], 94: ['Combativité', 'Fighting Spirit'], 95: ['Passe aveugle', 'No Look Pass'],
  96: ['Spécialiste penalties', 'Penalty Specialist'], 97: ['GB Arrêt penalties', 'GK Penalty Saver'],
  98: ['Contrôle des tirs lobés', 'Chip Shot Control'], 99: ['Blocages de balle', 'Step On Ball Control'],
  100: ['Tirs plongeants', 'Dipping Shot'], 101: ['Tirs montants', 'Rising Shots'],
  102: ['GB Dégagement haut', 'GK High Punt'], 103: ['Interception', 'Interception'],
  104: ['Double contact', 'Double Touch'], 105: ['Changement d’aile', 'Cross Over Turn'],
  106: ['Frappes de loin', 'Long Range Shooting'], 107: ['Passe en profondeur', 'Through Passing'],
};
const SKILL_NAMES = Object.fromEntries(Object.entries(SKILLS).map(([code, [fr]]) => [code, fr]));
// Postes : le code est le rang du poste (à partir de 1) dans l'ordre où la fiche du joueur range ses niveaux de poste
// (octets 31 à 34, 2 bits par poste, table du « PES21 BAL Ultimate Editor ») : 1 Avant-centre … 13 Gardien.
// Vérifié en jeu : 2 = Second attaquant (Bozok, 28/10/2026), 5 = Milieu offensif (Morel, Football Life 2027, 01/11/2026).
const POSITION_NAMES = {
  1: 'Avant-centre', 2: 'Second attaquant', 3: 'Ailier gauche', 4: 'Ailier droit', 5: 'Milieu offensif',
  6: 'Milieu défensif', 7: 'Milieu central', 8: 'Milieu gauche', 9: 'Milieu droit', 10: 'Défenseur central',
  11: 'Arrière gauche', 12: 'Arrière droit', 13: 'Gardien',
};

const owns = (d, profileAt, code) => Boolean(d[profileAt + SKILL_BITS_FROM + (code >> 3)] & (1 << (code & 7)));

// Le bloc a-t-il sa forme à cette place ? Barres et points de 0 à 6, un total, un vrai code de geste (67 à 108),
// un vrai poste (1 à 13, ou 108) et le reste de leurs champs de 4 octets à zéro.
// Les points ne font pas toujours le total : 21 points répartis pour 21 dans la sauvegarde des tests comme dans la
// sienne, mais 42 pour 21 dans celle de Robek (barres à 6, 2026-12-08). Ce n'est donc pas une condition.
function shapeAt(d, at) {
  if (at < 0 || at + 0x14 > d.length) return false;
  for (let i = 0; i < 10; i++) if (d[at + i] > BAR_MAX) return false;
  const total = d[at + 11], skill = d[at + 12], position = d[at + 16];
  return total > 0 && total <= 99 && skill >= SKILL_CODES[0] && skill <= NONE && ((position >= 1 && position <= 13) || position === NONE)
    && !d[at + 13] && !d[at + 14] && !d[at + 15] && !d[at + 17] && !d[at + 18] && !d[at + 19];
}
// À la place habituelle, un code que l'on ne connaît pas est accepté si les points font le total (lecture d'avant).
function sumsAt(d, at) {
  if (at < 0 || at + 0x14 > d.length) return false;
  let sum = 0;
  for (let i = 0; i < 10; i++) { if (d[at + i] > BAR_MAX) return false; sum += d[at + i]; }
  const total = d[at + 11];
  return total > 0 && total <= 99 && sum + d[at + 10] === total && d[at + 12] <= NONE && d[at + 16] <= NONE;
}

// Sans modules, le bloc est à 0xFFA28 de l'id du joueur. Le GigaPack de Football Life 2027 le met à 0x11BF48 (sa
// sauvegarde et celle de Robek, 2026-12-08). Sinon il est cherché par sa forme dans les 16 Mo qui suivent la fiche, et
// retenu seulement s'il n'y en a qu'un (une seule place dans les trois sauvegardes essayées, en 20 à 40 ms).
const STANDARD_GAP = TRAINING - 0xB7E2C4;
const KNOWN_GAPS = [0x11BF48];
const SCAN_SPAN = 0x1000000;
function trainingAt(d, playerAt) {
  const standard = playerAt + STANDARD_GAP;
  if (shapeAt(d, standard) || sumsAt(d, standard)) return standard;
  for (const gap of KNOWN_GAPS) if (shapeAt(d, playerAt + gap)) return playerAt + gap;
  let found = -1;
  for (let at = Math.max(0, playerAt), end = Math.min(d.length - 0x14, playerAt + SCAN_SPAN); at < end; at++) {
    const s = d[at + 12];
    if (s < SKILL_CODES[0] || s > NONE || !shapeAt(d, at)) continue;
    if (found >= 0) return -1; // deux places possibles : on ne devine pas
    found = at;
  }
  return found;
}

// profileAt : début de la fiche du joueur (48 octets avant son id). Renvoie null si le bloc n'est pas trouvé.
function readTraining(d, profileAt) {
  const at = trainingAt(d, profileAt + 48);
  if (at < 0) return null;
  const v = [...d.subarray(at, at + 0x11)];
  const [skillPoints, positionPoints, remaining, total] = v.slice(8, 12);
  const skillCode = v[12], positionCode = v[16];
  const bars = v.slice(0, 8);
  const skillsOwned = [];
  if (profileAt >= 0) for (let c = SKILL_CODES[0]; c < SKILL_CODES[1]; c++) if (owns(d, profileAt, c)) skillsOwned.push(c);
  return {
    focus: Object.fromEntries(BARS.map(([key], i) => [key, bars[i]])),
    skill: skillCode === NONE ? null : { code: skillCode, name: SKILL_NAMES[skillCode] || null, points: skillPoints },
    position: positionCode === NONE ? null : { code: positionCode, name: POSITION_NAMES[positionCode] || null, points: positionPoints },
    remaining,
    total,
    skillsOwned,
  };
}

const barLabel = (key) => BARS.find(([k]) => k === key)?.[1] || key;
const skillName = (code) => SKILL_NAMES[code] || null;
// Pour l'IA : le nom français du jeu suivi du nom anglais du jeu, pour qu'elle sache de quel geste il s'agit.
const skillForAi = (code) => (SKILLS[code] ? `${SKILLS[code][0]} (${SKILLS[code][1]})` : null);

module.exports = { readTraining, trainingAt, KNOWN_GAPS, barLabel, skillName, skillForAi, BARS, SKILLS, SKILL_NAMES, POSITION_NAMES, BAR_MAX };
