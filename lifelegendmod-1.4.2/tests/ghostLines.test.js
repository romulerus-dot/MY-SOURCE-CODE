'use strict';
// Son joueur aligné aussi par l'adversaire (src/save/blReader.js dropGhostLines), d'après le rapport d'un joueur du
// 2026-12-07 : dans sa sauvegarde Football Life 2027, 400 joueurs des effectifs portent le numéro interne 0, celui du
// joueur créé, et Como 2-3 Lecce l'a fait jouer pour les deux équipes. Sa fiche (ligne trouvée de n'importe quel côté)
// et l'effectif du club (côté du club) ne donnaient plus les mêmes buts ni les mêmes minutes.

const test = require('node:test');
const assert = require('node:assert');
const { dropGhostLines, scorers } = require('../src/save/blReader');
const { buildSnapshot } = require('../src/world/snapshot');

const ME = 0x800000BA, LECCE = 101, COMO = 202, FIO = 303, ITALY = 909, SPAIN = 808;
const team = (ref, name) => ({ ref, name, id: ref >>> 14, slot: ref & 0x3FFF, roster: [] });
const T = { [LECCE]: team(LECCE, 'US Lecce'), [COMO]: team(COMO, 'Como 1907'), [FIO]: team(FIO, 'ACF Fiorentina'), [ITALY]: team(ITALY, 'Italie'), [SPAIN]: team(SPAIN, 'Espagne') };
const line = (playerId, minutes, goals = 0, assists = 0, starter = true) => ({ playerId, starter, pos: 9, minutes, ratingRaw: 70, goals, assists });
const eleven = (base) => Array.from({ length: 10 }, (_, k) => line(base + k, 90));
let key = 0;
const match = (date, home, away, homeExtra, awayExtra, score) => ({
  key: key++, date, hour: 15, competitionId: 1, competition: 'Serie A TIM', round: key, home: T[home], away: T[away], played: true, score,
  homeLineup: [...eleven(home * 100), ...homeExtra], awayLineup: [...eleven(away * 100), ...awayExtra],
});

test('le match où il joue pour les deux équipes : seule sa ligne avec son club compte', () => {
  const ms = [match('2027-01-16', COMO, LECCE, [line(ME, 45, 0, 1, false)], [line(ME, 90, 3)], [2, 3])];
  assert.strictEqual(dropGhostLines(ms, ME, { clubRef: LECCE, joinedClub: '2026-07-01' }), 1);
  const ghost = ms[0].homeLineup.at(-1);
  assert.notStrictEqual(ghost.playerId, ME);
  assert.ok(ghost.ghost && ghost.minutes === 45 && ghost.assists === 1);       // la ligne reste, anonyme
  assert.strictEqual(ms[0].awayLineup.at(-1).playerId, ME);
  assert.deepStrictEqual(scorers(ms, 1).find((s) => s.playerId === ME), { playerId: ME, team: 'US Lecce', goals: 3 });
});

test('aligné par l’adversaire seulement : pas lui après son arrivée au club, lui avant', () => {
  const after = [match('2027-04-18', FIO, LECCE, [line(ME, 30, 1)], [], [1, 1])];
  assert.strictEqual(dropGhostLines(after, ME, { clubRef: LECCE, joinedClub: '2026-07-01' }), 1);
  const before = [match('2026-05-10', FIO, LECCE, [line(ME, 90, 1)], [], [1, 0])];     // il jouait à la Fiorentina
  assert.strictEqual(dropGhostLines(before, ME, { clubRef: LECCE, joinedClub: '2026-07-01' }), 0);
  const unknown = [match('2027-04-18', FIO, LECCE, [line(ME, 30, 1)], [], [1, 1])];    // date d'arrivée inconnue : on ne sait pas
  assert.strictEqual(dropGhostLines(unknown, ME, { clubRef: LECCE }), 0);
});

test('les autres matchs ne bougent pas ; en sélection, seulement s’il est des deux côtés', () => {
  const other = [match('2027-01-20', COMO, FIO, [line(ME, 90, 1)], [], [1, 0])];       // son ancien club, sans Lecce
  assert.strictEqual(dropGhostLines(other, ME, { clubRef: LECCE, joinedClub: '2026-07-01' }), 0);
  const nt = [match('2027-03-25', SPAIN, ITALY, [line(ME, 20)], [line(ME, 90, 2)], [0, 2])];
  assert.strictEqual(dropGhostLines(nt, ME, { clubRef: LECCE, nationalRef: ITALY, joinedClub: '2026-07-01' }), 1);
  assert.strictEqual(nt[0].awayLineup.at(-1).playerId, ME);
  const ntAlone = [match('2027-03-28', SPAIN, ITALY, [line(ME, 20)], [], [1, 0])];
  assert.strictEqual(dropGhostLines(ntAlone, ME, { clubRef: LECCE, nationalRef: ITALY, joinedClub: '2026-07-01' }), 0);
});

test('sa fiche et l’effectif du club donnent les mêmes chiffres', () => {
  key = 0;
  const ms = [
    match('2026-12-23', LECCE, COMO, [line(ME, 90, 1)], [], [1, 0]),
    match('2027-01-16', COMO, LECCE, [line(ME, 45, 0, 1, false)], [line(ME, 90, 3)], [2, 3]),
  ];
  dropGhostLines(ms, ME, { clubRef: LECCE, joinedClub: '2026-07-01' });
  const career = {
    game: 'SP Football Life 2027', save: { slot: 1 }, matches: ms, teams: new Map(Object.values(T).map((t) => [t.ref, t])),
    competitions: new Map([[1, 'Serie A TIM']]), club: T[LECCE], player: { id: ME, name: 'Marian Duda' }, nationalTeam: null, lastMatchEvents: null,
  };
  const s = buildSnapshot(career, null);
  const squad = s.squad.find((x) => x.me);
  assert.deepStrictEqual([s.stats.total.apps, s.stats.total.minutes, s.stats.total.goals, s.stats.total.assists], [2, 180, 4, 0]);
  assert.deepStrictEqual([squad.apps, squad.minutes, squad.goals, squad.assists], [2, 180, 4, 0]);
  assert.strictEqual(s.scorerRace.myGoals, 4);
});
