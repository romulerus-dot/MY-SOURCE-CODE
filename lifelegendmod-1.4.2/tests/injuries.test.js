'use strict';
// Ses blessures gardées d'une synchro à l'autre (retour d'un joueur, 2026-12-15 : « les médias ne savaient pas que
// j'étais blessé, et disaient que j'étais sur le banc sans raison »).

const test = require('node:test');
const assert = require('node:assert');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const { trackInjuries, markInjuredFixtures, injuryFacts } = require(path.join(ROOT, 'src/world/injuries.js'));
const { playingTime } = require(path.join(ROOT, 'src/world/tribunePlan.js'));
const { whyPlaying, battleTick } = require(path.join(ROOT, 'src/world/positionBattle.js'));

const fx = (date, minutes, extra = {}) => ({ id: date, date, home: 'CS Sedan Ardennes', away: `Adversaire ${date}`, venue: 'domicile', competition: 'National', played: true, me: minutes ? { minutes, starter: minutes >= 60 } : null, ...extra });
const snap = (gameDate, days, fixtures) => ({ gameDate, player: { profile: { unavailableDays: days }, history: { joinedClub: '2026-07-01' } }, fixtures });

test('une blessure : début au dernier match joué, matchs manqués marqués, puis guérison', () => {
  const state = {};
  const base = [fx('2026-09-01', 90), fx('2026-09-08', 90), fx('2026-09-15', 30)];
  const s1 = snap('2026-09-10', 0, base.slice(0, 2));
  trackInjuries(state, null, s1);
  assert.deepStrictEqual(state.injuries, [], 'pas blessé');
  // Blessé au match du 15, vu à la synchro du 17 : 20 jours.
  const s2 = snap('2026-09-17', 20, [...base, { ...fx('2026-09-22', 0), played: false }]);
  trackInjuries(state, s1, s2);
  assert.deepStrictEqual(state.injuries, [{ from: '2026-09-15', seen: '2026-09-17', until: '2026-10-07', days: 22 }]);
  markInjuredFixtures(state, s2);
  assert.ok(s2.fixtures.at(-1).injured, 'le prochain match, il le manquera');
  assert.ok(!s2.fixtures[2].injured, 'le match où il s’est blessé, il l’a joué');
  const now = injuryFacts(state, s2);
  assert.strictEqual(now.injured_now, true);
  assert.deepStrictEqual(now.club_matches_he_will_likely_miss, ['CS Sedan Ardennes – Adversaire 2026-09-22 (2026-09-22)']);
  // Guéri à la synchro du 10 octobre : deux matchs manqués, il n'a pas rejoué.
  const s3 = snap('2026-10-10', 0, [...base, fx('2026-09-22', 0), fx('2026-09-29', 0), fx('2026-10-09', 0)]);
  trackInjuries(state, s2, s3);
  markInjuredFixtures(state, s3);
  assert.deepStrictEqual([state.injuries[0].healed, state.injuries[0].until], [true, '2026-10-07']);
  assert.deepStrictEqual(s3.fixtures.map((f) => Boolean(f.injured)), [false, false, false, true, true, false], 'le match du 9 octobre, il était guéri : pas « blessé »');
  const back = injuryFacts(state, s3);
  assert.strictEqual(back.injured_now, false);
  assert.strictEqual(back.recently_back_from_injury.club_matches_missed.length, 2);
  // Kop et les faits de l'IA : « blessé », pas « n'a pas joué ».
  const pt = playingTime(s3);
  assert.deepStrictEqual(pt.last_5_club_matches.slice(-3), ['did not play (injured)', 'did not play (injured)', 'did not play']);
  assert.strictEqual(pt.of_which_missed_through_injury, 2);
  // Sa place : les matchs manqués sur blessure ne comptent pas.
  const why = whyPlaying(state, s3);
  assert.strictEqual(why.matches, 4, 'les 2 matchs manqués sur blessure ne sont pas comptés');
  assert.ok(why.factors.some((f) => f.k === 'back_injury' && f.matches === 2));
  // Longtemps après, la blessure n'est plus une nouvelle.
  assert.strictEqual(injuryFacts(state, snap('2026-12-20', 0, s3.fixtures)), null);
});

test('une blessure sans match joué entre deux synchros : au plus une semaine en arrière', () => {
  const state = {};
  const s1 = snap('2026-09-01', 0, []);
  const s2 = snap('2026-09-30', 10, [fx('2026-09-05', 0), fx('2026-09-26', 0)]);
  trackInjuries(state, s1, s2);
  assert.strictEqual(state.injuries[0].from, '2026-09-23');
  markInjuredFixtures(state, s2);
  assert.deepStrictEqual(s2.fixtures.map((f) => Boolean(f.injured)), [false, true], 'pas le match d’il y a trois semaines');
  // Prolongée : le retour est repoussé.
  const s3 = snap('2026-10-05', 9, s2.fixtures);
  trackInjuries(state, s2, s3);
  assert.deepStrictEqual([state.injuries.length, state.injuries[0].until], [1, '2026-10-14']);
});

test('une mise à l’écart écrite par LifeLegend n’est pas une blessure', () => {
  const state = {};
  trackInjuries(state, snap('2026-09-01', 0, []), snap('2026-09-05', 7, []), { sanction: true });
  assert.deepStrictEqual(state.injuries, []);
});

test('son concurrent titulaire pendant sa blessure : pas « il a perdu sa place »', () => {
  const rival = { id: 9, name: 'Romain Marbeuhan', starts: 6 };
  const b = (status) => ({ group: 'mid', status, matches: 8, places: 1, me: { starts: 2 }, rival, depth: [] });
  const fixtures = [fx('2026-09-22', 0, { injured: true }), fx('2026-09-29', 0, { injured: true })];
  const state = { battle: { rival: { id: 9, name: 'Romain Marbeuhan' }, status: 'ahead', roster: ['Romain Marbeuhan'], toldOn: null, history: [] } };
  assert.strictEqual(battleTick(state, { gameDate: '2026-10-01', positionBattle: b('behind'), rosters: { mine: ['Romain Marbeuhan'] }, fixtures }), null);
  const fit = { battle: { ...state.battle, status: 'ahead' } };
  assert.strictEqual(battleTick(fit, { gameDate: '2026-10-01', positionBattle: b('behind'), rosters: { mine: ['Romain Marbeuhan'] }, fixtures: fixtures.map((f) => ({ ...f, injured: false })) }).kind, 'lost_place');
});
