'use strict';
// Statut au club (src/world/clubStatus.js), ajout du 2026-11-30 : Cadre 2 saisons, Pilier 4, Légende du club 7.

const test = require('node:test');
const assert = require('node:assert');
const { clubStatusOf, clubStatusTick, clubStatusFacts } = require('../src/world/clubStatus');
const { influenceScore } = require('../src/world/influence');

// n saisons archivées au club (apps matchs chacune), la dernière en cours ; carrière suivie depuis le début.
function career(n, { apps = 30, club = 'Nancy', before = [] } = {}) {
  const seasons = {};
  for (const [i, c] of before.entries()) seasons[`20${10 + i}-20${11 + i}|${c}`] = { season: `20${10 + i}-20${11 + i}`, club: c, stats: { apps: 30 }, trophies: [] };
  const start = 10 + before.length;
  for (let i = 0; i < n; i++) seasons[`20${start + i}-20${start + i + 1}|${club}`] = { season: `20${start + i}-20${start + i + 1}`, club, stats: { apps }, trophies: i === 1 ? [{ competition: 'Coupe' }] : [] };
  const season = `20${start + n - 1}-20${start + n}`;
  const s = { season, gameDate: `20${start + n}-03-01`, club: { name: club, ref: 1 }, stats: { total: { apps } }, player: { history: { joinedClub: `20${start}-07-01`, debuts: [{ kind: 'club', date: `20${before.length ? 10 : start}-08` }] } } };
  return { state: { seasons, snapshot: s }, s };
}

test('le statut suit les saisons au club : Cadre à 2, Pilier à 4, Légende du club à 7', () => {
  assert.strictEqual(clubStatusOf(...Object.values(career(1))).status, null);
  const two = clubStatusOf(...Object.values(career(2)));
  assert.deepStrictEqual([two.status, two.seasons, two.bonus, two.next], ['core', 2, 2, { status: 'pillar', seasons: 4 }]);
  assert.strictEqual(clubStatusOf(...Object.values(career(4))).status, 'pillar');
  const seven = clubStatusOf(...Object.values(career(7)));
  assert.deepStrictEqual([seven.status, seven.bonus, seven.next, seven.apps, seven.trophies], ['legend', 6, null, 210, 1]);
  // Une saison à moins de 5 matchs ne compte pas ; les saisons dans un autre club non plus.
  assert.strictEqual(clubStatusOf(...Object.values(career(3, { apps: 4 }))).seasons, 0);
  assert.strictEqual(clubStatusOf(...Object.values(career(1, { before: ['Metz', 'Metz', 'Metz'] }))).seasons, 1);
});

test('une carrière suivie en cours de route : la date d’arrivée au club compte les saisons d’avant', () => {
  const { state, s } = career(1);
  s.player.history = { joinedClub: '2015-08-01', debuts: [{ kind: 'club', date: '2014-08' }] };   // arrivé il y a 5 ans et demi
  s.gameDate = '2021-03-01';
  const st = clubStatusOf(state, s);
  assert.deepStrictEqual([st.seasons, st.status], [6, 'pillar']);
});

test('à la synchro : un nouveau statut est une nouvelle, jamais la première fois ni après un transfert', () => {
  const a = career(1);
  assert.strictEqual(clubStatusTick(a.state, a.s, { firstSync: true }), null);
  const b = career(2);
  b.state.clubStatus = a.state.clubStatus;
  const ch = clubStatusTick(b.state, b.s);
  assert.deepStrictEqual(ch, { status: 'core', label: 'a core player of the club', club: 'Nancy', seasons_at_club: 2, appearances_for_club: 60, trophies_with_club: 1 });
  assert.strictEqual(clubStatusTick(b.state, b.s), null);                                     // déjà dit
  assert.strictEqual(b.state.clubStatus.history.length, 1);
  const moved = career(2, { club: 'Lens' });                                                 // un autre club : rien
  moved.state.clubStatus = { club: 'Nancy', status: null };
  assert.strictEqual(clubStatusTick(moved.state, moved.s), null);
});

test('Influence et faits : le bonus du statut et ce que la presse en sait', () => {
  const { state, s } = career(4);
  Object.assign(s, { fixtures: [], table: [], player: { ...s.player, profile: null } });
  const sc = influenceScore(state, s);
  assert.deepStrictEqual(sc.parts.status, { key: 'pillar', bonus: 4, seasons: 4, next: { status: 'legend', seasons: 7 } });
  const facts = clubStatusFacts(state, s);
  assert.strictEqual(facts.status, 'a pillar of the club');
  assert.strictEqual(facts.next_status, 'a club legend after 7 seasons at the club');
  assert.strictEqual(clubStatusFacts(...Object.values(career(1))), undefined);
});
