'use strict';
// Contrôle de la sauvegarde : des joueurs d'autres équipes portent le numéro interne de son joueur (blReader.numberClash).
// Signalé le 2026-12-07 : dans la carrière d'un joueur de Lecce, 400 joueurs de 190 équipes portaient le numéro 0 de son
// joueur créé, et le jeu l'alignait alors chez l'adversaire. Dans une sauvegarde saine, un numéro ne désigne qu'un joueur.

const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { numberClash, readTeams } = require(path.join(__dirname, '..', 'src/save/blReader.js'));
const { buildReport } = require(path.join(__dirname, '..', 'src/report.js'));

const ME = 0x800000BA;
const team = (ref, name, entries) => ({ ref, name, roster: entries.map(([, id]) => id), numbers: entries.map(([n]) => n) });
function world() {
  const teams = new Map([
    team(1, 'US Lecce', [[0, ME], [0xFFFF, 501], [0xFFFF, 502]]),
    team(2, 'SSC Napoli', [[0xFFFF, 601], [0, 187493], [0, 187736], [0xFFFF, 602]]),
    team(3, 'Torino FC', [[0, 186263], [0xFFFF, 701]]),
    team(4, 'AC Monza', [[0xFFFF, 801], [0xFFFF, 802]]),
    team(9, 'Polska', [[0, ME], [0xFFFF, 901]]),
  ].map((t) => [t.ref, t]));
  const m = (date, home, away, played = false) => ({ date, played, competition: 'Serie A TIM', home: teams.get(home), away: teams.get(away) });
  const matches = [
    m('2027-01-16', 1, 3, true),
    m('2027-02-21', 4, 1),
    m('2027-02-28', 1, 2),
    m('2027-03-14', 1, 3),
    m('2027-03-20', 2, 3), // sans son équipe
  ];
  return { teams, matches };
}

test('les joueurs au numéro de son joueur, leurs équipes et les prochains matchs contre elles', () => {
  const { teams, matches } = world();
  const c = numberClash(teams, matches, ME, { ownRefs: [1, 9], from: '2027-02-21' });
  assert.deepStrictEqual(c, {
    number: 0, players: 3, teams: 2, nextCount: 2,
    next: [
      { date: '2027-02-28', competition: 'Serie A TIM', opponent: 'SSC Napoli', players: 2 },
      { date: '2027-03-14', competition: 'Serie A TIM', opponent: 'Torino FC', players: 1 },
    ],
  });
});

test('sauvegarde saine, joueur sans numéro ou absent des effectifs : rien à signaler', () => {
  const { teams, matches } = world();
  teams.get(2).numbers = [0xFFFF, 0xFFFF, 0xFFFF, 0xFFFF];
  teams.get(3).numbers = [0x2412, 0xFFFF];
  assert.strictEqual(numberClash(teams, matches, ME, { ownRefs: [1], from: '2027-02-21' }), null);
  // « Sans numéro » (0xFFFF) n'est pas un numéro : des dizaines de milliers de joueurs le partagent dans le GigaPack.
  const { teams: t2 } = world();
  t2.get(1).numbers[0] = 0xFFFF; t2.get(9).numbers[0] = 0xFFFF;
  t2.get(2).numbers = [0xFFFF, 0xFFFF, 0xFFFF, 0xFFFF];
  assert.strictEqual(numberClash(t2, matches, ME, { ownRefs: [1] }), null);
  assert.strictEqual(numberClash(world().teams, matches, 12345, { ownRefs: [1] }), null);
});

test('au plus 5 prochains matchs, et leur nombre ; la sélection compte aussi', () => {
  const { teams, matches } = world();
  for (let k = 1; k <= 7; k++) matches.push({ date: `2027-04-0${k}`, played: false, competition: 'Amical', home: teams.get(9), away: teams.get(k % 2 ? 2 : 3) });
  const c = numberClash(teams, matches, ME, { ownRefs: [1, 9], from: '2027-04-01' });
  assert.strictEqual(c.nextCount, 7);
  assert.strictEqual(c.next.length, 5);
  assert.deepStrictEqual(c.next.map((x) => x.opponent), ['SSC Napoli', 'Torino FC', 'SSC Napoli', 'Torino FC', 'SSC Napoli']);
});

test('readTeams garde le numéro interne de chaque place (16 bits bas), dans l’ordre de l’effectif', () => {
  const d = Buffer.alloc(0x690 * 2 + 0x100);
  d.writeUInt32LE(123 << 14 | 7, 0x50);
  d.write('Lecce', 0x54, 'utf8');
  [[0x8f0000, ME], [0x8fffff, 148024], [0x69be2412, 83001]].forEach(([n, id], r) => { d.writeUInt32LE(n >>> 0, 0x19C + 8 * r); d.writeUInt32LE(id >>> 0, 0x19C + 8 * r + 4); });
  const t = [...readTeams(d, { coach: null }).values()][0];
  assert.deepStrictEqual(t.roster, [ME, 148024, 83001]);
  assert.deepStrictEqual(t.numbers, [0, 0xFFFF, 0x2412]);
});

test('le rapport contient le contrôle', () => {
  const state = { snapshot: { gameDate: '2027-02-21' }, saveCheck: { numberClash: { number: 0, players: 400, teams: 190, next: [], nextCount: 9 }, ghostLines: 1, gameDate: '2027-02-21' } };
  assert.match(buildReport({ version: '1.4.0', state }), /Contrôle de la sauvegarde : numéro interne du joueur \(0\) porté aussi par 400 joueurs de 190 équipes, 9 prochains matchs concernés, lignes adverses écartées : 1/);
  assert.match(buildReport({ version: '1.4.0', state: { snapshot: {} } }), /Contrôle de la sauvegarde : rien à signaler/);
});
