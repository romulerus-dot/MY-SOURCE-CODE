'use strict';
// Prolongation et tirs au but (rapport d'un joueur, vérifié le 2026-11-30 sur 57 334 matchs d'une vraie sauvegarde) :
// m.score est le score final, prolongation comprise ; m.aet dit qu'il y a eu des buts en prolongation ; m.pens est la
// séance de tirs au but [domicile, extérieur]. Une séance ne change pas le score : le match reste un nul dans les
// statistiques (comme dans le football réel), mais il a un vainqueur.

// 'home', 'away' ou null (nul sans séance). Le match retour d'une double confrontation peut avoir une séance alors que
// son score n'est pas nul (le cumul l'était) : le score du match l'emporte ici, la séance décide de la qualification.
function winnerOf(m) {
  if (!m?.score) return null;
  if (m.score[0] !== m.score[1]) return m.score[0] > m.score[1] ? 'home' : 'away';
  if (m.pens && m.pens[0] !== m.pens[1]) return m.pens[0] > m.pens[1] ? 'home' : 'away';
  return null;
}
// Qui a gagné la séance de tirs au but (même au match retour d'une double confrontation).
const shootoutWinner = (m) => (m?.pens && m.pens[0] !== m.pens[1] ? (m.pens[0] > m.pens[1] ? 'home' : 'away') : null);

// Les abréviations de chaque langue : après prolongation, tirs au but.
const MARKS = {
  fr: ['a.p.', 't.a.b.'], en: ['a.e.t.', 'pens'], es: ['pr.', 'pen.'], it: ['d.t.s.', 'rig.'],
  pt: ['a.p.', 'g.p.'], de: ['n.V.', 'i.E.'], ru: ['д.в.', 'пен.'], vi: ['sau hiệp phụ', 'luân lưu'],
};
// « 2-2 (t.a.b. 4-3) », « 2-1 a.p. », « 1-0 ».
function scoreLabel(m, language = 'fr') {
  if (!m?.score) return '';
  const [aet, pens] = MARKS[language] || MARKS.fr;
  return `${m.score[0]}-${m.score[1]}${m.pens ? ` (${pens} ${m.pens[0]}-${m.pens[1]})` : m.aet ? ` ${aet}` : ''}`;
}

module.exports = { winnerOf, shootoutWinner, scoreLabel, MARKS };
