'use strict';
// Bonus d'entraînement du staff (src/world/trainingBonus.js) : LifeLegend change les points de l'écran Entraînement du
// jeu, jeu fermé, sur un bouton de Mails. Comme le tutoriel Cheat Engine qu'il a montré (« Permanen Point Training »,
// SPFL 2026, regardé le 2026-12-08) : seuls les points restants changent, jamais le total (21). Dans la vidéo, le jeu
// garde des points au-delà du total après une sauvegarde et un rechargement de la carrière ; la sauvegarde de Robek a
// 42 points placés pour 21. Un gain arrive dans les points restants ; une perte les prend d'abord, puis un point à la
// fois dans la barre la plus haute, puis dans le geste ou le poste en cours.

const { writeInSave } = require('./influenceWrite');
const { peekSave } = require('./blReader');
const { trainingAt, BARS } = require('./training');

const REMAINING = 10, TOTAL = 11, SKILL = 8, POSITION = 9;
const REMAINING_MAX = 99;

// values : les 12 premiers octets du bloc (8 barres, points geste, points poste, restants, total).
// Rend les valeurs après le changement et ce qui a bougé : [{ field, n }], field = 'remaining', une barre ('shooting'…),
// 'skill' ou 'position' ; n > 0 gagné, n < 0 perdu. done : le changement fait (moins que delta si rien à retirer).
function bonusMoves(values, delta) {
  const v = [...values];
  const moves = [];
  const add = (field, n) => { const m = moves.find((x) => x.field === field); if (m) m.n += n; else moves.push({ field, n }); };
  let done = 0;
  if (delta > 0) {
    const n = Math.min(delta, REMAINING_MAX - v[REMAINING]);
    if (n > 0) { v[REMAINING] += n; add('remaining', n); done = n; }
    return { values: v, moves, done };
  }
  let left = -delta;
  const take = (i, field, most = left) => { const n = Math.min(most, v[i]); if (n > 0) { v[i] -= n; left -= n; done -= n; add(field, -n); } };
  take(REMAINING, 'remaining');
  while (left > 0) {
    let best = -1;
    for (let i = 0; i < 8; i++) if (v[i] > 0 && (best < 0 || v[i] > v[best])) best = i;
    if (best >= 0) { take(best, BARS[best][0], 1); continue; }
    if (v[SKILL] > 0 || v[POSITION] > 0) { if (v[SKILL] >= v[POSITION]) take(SKILL, 'skill', 1); else take(POSITION, 'position', 1); continue; }
    break; // plus rien à retirer
  }
  return { values: v, moves, done };
}

// at : la place de la fiche du joueur (writePlaces, son id). Rend la copie modifiée et ce qui a bougé.
function bonusInData(source, { playerId, delta, at }) {
  const d = Buffer.from(source);
  if (at == null || at + 4 > d.length || d.readUInt32LE(at) !== playerId) throw new Error('Ce n’est pas la sauvegarde de ton joueur : rien n’a été modifié.');
  const t = trainingAt(d, at);
  if (t < 0) throw new Error('L’écran Entraînement de ton joueur est introuvable dans ta sauvegarde : rien n’a été modifié.');
  const before = [...d.subarray(t, t + 12)];
  const r = bonusMoves(before, Math.round(Number(delta) || 0));
  Buffer.from(r.values).copy(d, t);
  const changes = r.moves.map((m) => `${m.field} ${m.n > 0 ? '+' : ''}${m.n}`);
  return { data: d, at: t, before, after: r.values, moves: r.moves, done: r.done, changes: changes.length ? changes : ['rien à changer'] };
}

function applyTrainingBonus({ savePath, backupDir, playerId, delta }) {
  let at = null, after = null, total = null;
  return writeInSave({
    savePath,
    backupDir,
    tag: 'entrainement',
    enlarged: true, // sa carrière est sur le GigaPack ; l'essai en jeu se fait d'abord sur une copie (étape 3)
    playerName: peekSave(savePath).player,
    edit: (data, places) => {
      const r = bonusInData(data, { playerId, delta, at: places.player });
      at = r.at; after = r.after; total = r.before[TOTAL];
      return r;
    },
    check: (d) => d[at + TOTAL] === total && after.every((x, i) => d[at + i] === x),
  });
}

module.exports = { bonusMoves, bonusInData, applyTrainingBonus, REMAINING_MAX };
