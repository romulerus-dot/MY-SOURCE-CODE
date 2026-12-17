'use strict';
// Prolongation et tirs au but (src/world/matchResult.js), d'après le rapport d'un joueur : la sauvegarde garde les buts de
// la prolongation (+0x15 / +0x18) et la séance (+0x16 / +0x19) ; vérifié le 2026-11-30 sur 57 334 matchs.

const test = require('node:test');
const assert = require('node:assert');
const { winnerOf, shootoutWinner, scoreLabel, MARKS } = require('../src/world/matchResult');
const { clubPosts } = require('../src/world/clubPosts');

test('le vainqueur : le score d’abord (prolongation comprise), puis la séance', () => {
  assert.strictEqual(winnerOf({ score: [2, 1] }), 'home');
  assert.strictEqual(winnerOf({ score: [2, 3], aet: true }), 'away');
  assert.strictEqual(winnerOf({ score: [2, 2] }), null);
  assert.strictEqual(winnerOf({ score: [2, 2], pens: [3, 1] }), 'home');                  // Community Shield du rapport
  assert.strictEqual(winnerOf({ score: [0, 3], pens: [4, 3] }), 'away');                  // match retour : le match, pas le cumul
  assert.strictEqual(shootoutWinner({ score: [0, 3], pens: [4, 3] }), 'home');            // … qualifié aux tirs au but
  assert.strictEqual(winnerOf(null), null);
});

test('le score écrit, dans chaque langue', () => {
  assert.strictEqual(scoreLabel({ score: [2, 2], pens: [3, 1] }, 'fr'), '2-2 (t.a.b. 3-1)');
  assert.strictEqual(scoreLabel({ score: [2, 2], pens: [3, 1] }, 'en'), '2-2 (pens 3-1)');
  assert.strictEqual(scoreLabel({ score: [2, 1], aet: true }, 'de'), '2-1 n.V.');
  assert.strictEqual(scoreLabel({ score: [1, 0] }, 'it'), '1-0');
  assert.strictEqual(Object.keys(MARKS).length, 8);
});

test('le post du club : une séance gagnée est une victoire, avec le score de la séance', () => {
  const s = { club: { name: 'Arsenal', short: 'ARS' }, player: { name: 'William Marshall' }, stats: {} };
  const r = { id: 'm1', date: '2026-08-16', venue: 'domicile', home: 'Arsenal', away: 'Manchester City', score: [2, 2], pens: [3, 1], competition: 'FA Community Shield', events: { home: { scorers: [] } } };
  const [won] = clubPosts({ snapshot: s, changes: { newResults: [r] }, language: 'fr' });
  assert.match(won.text, /VICTOIRE/);
  assert.match(won.text, /Arsenal 2-2 \(t\.a\.b\. 3-1\) Manchester City/);
  const [lost] = clubPosts({ snapshot: s, changes: { newResults: [{ ...r, pens: [1, 3] }] }, language: 'en' });
  assert.match(lost.text, /Defeat/);
  assert.match(lost.text, /\(pens 1-3\)/);
});
