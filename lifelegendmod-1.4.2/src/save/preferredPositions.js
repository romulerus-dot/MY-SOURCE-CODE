'use strict';
// « Poste préféré » de son joueur (écran du jeu, Become a Legend de FL 2027) : pour chacun des 13 postes, aucune
// préférence (0, « - » dans le jeu), poste souhaité (1) ou poste non souhaité (2). Trouvé le 2026-12-09 grâce à sa piste :
// avec les 13 postes sur « non souhaité », le jeu le met sur le banc. 13 u32 à id + 0xFDC, dans un bloc où l'id du joueur
// est répété à id + 0xF78 ; ordre des postes du jeu (playerProfile.js : GB, DC … AC), confirmé par un essai en jeu sur
// « Milieu offensif » (9e case). Ses essais du même jour (GigaPack, New York RB) : le jeu décide un match à l'avance, dans
// les deux sens. Tout « non souhaité » le 23/05 (jour de match) : titulaire ce jour-là, banc le 26/05 et le 01/06 ;
// tout remis sur « - » le 01/06 : banc ce jour-là, titulaire 90 minutes le 10/06. Toutes ses anciennes sauvegardes
// (deux carrières) et celle des tests ont 0 partout.

const ID_AGAIN = 0xF78, PREFS = 0xFDC, COUNT = 13;
const NONE = 0, WANTED = 1, NOT_WANTED = 2;
const BENCH = Array(COUNT).fill(NOT_WANTED);
const POSITION_KEYS = ['GB', 'DC', 'DG', 'DD', 'MDC', 'MC', 'MG', 'MD', 'MOC', 'AG', 'AD', 'SA', 'AC'];

const valid = (v) => Array.isArray(v) && v.length === COUNT && v.every((x) => Number.isInteger(x) && x >= NONE && x <= NOT_WANTED);

// at : la place de l'id du joueur. null si le bloc n'y est pas (autre version du jeu, sauvegarde abîmée).
function readPreferredPositions(d, at) {
  if (at == null || at < 0 || at + PREFS + 4 * COUNT > d.length) return null;
  if (d.readUInt32LE(at + ID_AGAIN) !== d.readUInt32LE(at)) return null;
  const v = [];
  for (let k = 0; k < COUNT; k++) v.push(d.readUInt32LE(at + PREFS + 4 * k));
  return valid(v) ? v : null;
}

const isBench = (v) => valid(v) && v.every((x) => x === NOT_WANTED);

// Rend la copie modifiée, avant / après.
function prefsInData(source, { playerId, at, values }) {
  if (!valid(values)) throw new Error('Postes préférés invalides : rien n’a été modifié.');
  const d = Buffer.from(source);
  if (at == null || at + 4 > d.length || d.readUInt32LE(at) !== playerId) throw new Error('Ce n’est pas la sauvegarde de ton joueur : rien n’a été modifié.');
  const before = readPreferredPositions(d, at);
  if (!before) throw new Error('L’écran « Poste préféré » de ton joueur est introuvable dans ta sauvegarde : rien n’a été modifié.');
  values.forEach((x, k) => d.writeUInt32LE(x, at + PREFS + 4 * k));
  const changed = values.filter((x, k) => x !== before[k]).length;
  return { data: d, before, after: [...values], changes: changed ? [`postes préférés : ${changed} changé(s)`] : ['rien à changer'] };
}

// tag : 'repos' (le banc) ou 'postes' (ses vrais réglages remis).
function applyPreferredPositions({ savePath, backupDir, playerId, values, tag = 'postes' }) {
  // Chargés ici : blReader lit ce module, et influenceWrite mène à blReader (offerRedirect).
  const { writeInSave } = require('./influenceWrite');
  const { peekSave } = require('./blReader');
  let at = null;
  return writeInSave({
    savePath,
    backupDir,
    tag,
    enlarged: true, // sa carrière est sur le GigaPack ; la fiche y est retrouvée par le nom du joueur
    playerName: peekSave(savePath).player,
    edit: (data, places) => { at = places.player; return prefsInData(data, { playerId, at, values }); },
    check: (d) => d.readUInt32LE(at) === playerId && (readPreferredPositions(d, at) || []).every((x, k) => x === values[k]),
  });
}

module.exports = { readPreferredPositions, prefsInData, applyPreferredPositions, isBench, BENCH, NONE, WANTED, NOT_WANTED, COUNT, POSITION_KEYS };
