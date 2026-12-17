'use strict';
// Journal des buts du dernier match (src/save/blReader.js readLastMatchEvents). En Football Life 2027 il n'était jamais
// lu : le filtre attendait les numéros internes du jeu sans patch (0x900 à 0x2FFF). Relevé le 2026-12-07 sur un 8-0 :
// 8 enregistrements, minutes comptées depuis le début de la période (3, 26, 37, puis 5, 18, 23, 29, 37).

const test = require('node:test');
const assert = require('node:assert');
const { readLastMatchEvents, PLAYER_REC, LAST_MATCH } = require('../src/save/blReader');

const P = 0x100, LAST = P + (LAST_MATCH - PLAYER_REC), KEY = 7;
const ME = 0x800000BA, MATE = 130533, MATE2 = 114439, OPP = 90001;
const L = { player: P, matchCount: 100 };

// Un compte rendu : en-tête (match, date) puis des enregistrements de 40 octets, après quelques octets quelconques.
function save(records, { key = KEY } = {}) {
  const d = Buffer.alloc(LAST + 0x2000 + 64, 0x11);
  d.writeUInt32LE(key, LAST); d.writeUInt16LE(2027, LAST + 4); d[LAST + 6] = 2; d[LAST + 7] = 14;
  let o = LAST + 8 + 0x40;
  for (const r of records) {
    const [first, minute, period, scorer, sNum, assist, aNum] = r;
    [first, minute, period, 0, sNum, scorer, assist ? aNum : 0xFFFF, assist || 0].forEach((v, k) => d.writeUInt32LE(v >>> 0, o + 4 * k));
    d.writeFloatLE(12.5, o + 32); d.writeUInt32LE(0, o + 36);
    o += 40;
  }
  return d;
}
const line = (playerId) => ({ playerId, starter: true, minutes: 90, goals: 0, assists: 0, ratingRaw: 70 });
const matches = [{ key: KEY, played: true, homeLineup: [line(ME), line(MATE), line(MATE2)], awayLineup: [line(OPP)] }];

test('Football Life 2027 : le joueur créé (numéro 0, id au bit haut) et les numéros du pack sont lus', () => {
  const d = save([[0, 3, 0, MATE, 0x50b, ME, 0xda4e0000], [0, 26, 0, ME, 0xda4e0000, MATE, 0x50b], [0, 5, 1, ME, 0xda4e0000], [1, 29, 1, MATE2, 0x507, ME, 0xda4e0000], [0, 48, 1, OPP, 0x2a0]]);
  const ev = readLastMatchEvents(d, L, matches);
  assert.deepStrictEqual(ev.goals.map((g) => [g.minute, g.scorerId, g.assistId]), [
    [3, MATE, ME], [26, ME, MATE], [50, ME, null], [74, MATE2, ME], [93, OPP, null], // 48 en période 1 : 90+3
  ]);
});

test('un buteur ou un passeur absent de la feuille de ce match : pas un but', () => {
  const d = save([[0, 10, 0, 555555, 0x50b], [0, 20, 0, ME, 0, 444444, 0x50b], [0, 30, 0, ME, 0]]);
  assert.deepStrictEqual(readLastMatchEvents(d, L, matches).goals.map((g) => g.minute), [30]);
});

test('écrit en minutes du match (aucune minute plus petite que le début de sa période) : inchangé', () => {
  const d = save([[0, 12, 0, ME, 0], [0, 67, 1, MATE, 0x50b]]);
  assert.deepStrictEqual(readLastMatchEvents(d, L, matches).goals.map((g) => g.minute), [12, 67]);
});

test('match inconnu ou pas joué : aucun but ; pas de compte rendu : null', () => {
  assert.deepStrictEqual(readLastMatchEvents(save([[0, 3, 0, ME, 0]], { key: 9 }), L, matches), { matchKey: 9, goals: [] });
  const empty = save([]); empty.writeUInt32LE(0xFFFF, LAST); empty.writeUInt16LE(0xFFFF, LAST + 4);
  assert.strictEqual(readLastMatchEvents(empty, L, matches), null);
});
