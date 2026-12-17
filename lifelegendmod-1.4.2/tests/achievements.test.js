'use strict';
// Succès de carrière (src/world/achievements.js, src/world/achievementTexts.js), ajout du 2026-11-30.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { ACHIEVEMENTS, IDS, earned, achievementsTick, toAnnounce, achievementsFacts } = require('../src/world/achievements');
const { LABELS, achievementPost, LANGS } = require('../src/world/achievementTexts');

// Une saison archivée : ses matchs (log) avec ses buts, passes et notes.
const game = (i, x = {}) => ({ date: `2027-03-${String(i + 1).padStart(2, '0')}`, home: 'Nancy', away: `Adversaire ${i + 1}`, minutes: 90, goals: 0, assists: 0, rating: 6.5, ...x });
function career(log, extra = {}) {
  const stats = { apps: log.length, goals: log.reduce((n, m) => n + m.goals, 0), assists: log.reduce((n, m) => n + m.assists, 0), minutes: 90 * log.length };
  const state = { seasons: { 'x|1': { season: '2026-2027', club: 'Nancy', stats, trophies: [], log, lastGameDate: log.at(-1)?.date } }, ...extra };
  const s = { gameDate: '2027-04-01', season: '2026-2027', club: { ref: 1, name: 'Nancy' }, player: { name: 'William Marshall' }, fixtures: [] };
  return { state, s };
}

test('les succès sortent des matchs archivés : le premier match qui les donne, avec l’adversaire', () => {
  const log = Array.from({ length: 52 }, (_, i) => game(i % 28, { date: `2027-${String(3 + Math.floor(i / 28)).padStart(2, '0')}-${String((i % 28) + 1).padStart(2, '0')}` }));
  log[4].goals = 1; log[10].goals = 3; log[10].rating = 9; log[20].assists = 1;
  const got = earned(...Object.values(career(log)));
  assert.deepStrictEqual(got.get('first_goal').detail, { date: '2027-03-05', opponent: 'Adversaire 5' });
  assert.strictEqual(got.get('brace').on, '2027-03-11');                     // le triplé vaut aussi un doublé
  assert.strictEqual(got.get('hat_trick').on, '2027-03-11');
  assert.strictEqual(got.has('poker'), false);
  assert.strictEqual(got.get('rating_9').on, '2027-03-11');
  assert.strictEqual(got.get('rating_8').on, '2027-03-11');
  assert.strictEqual(got.get('first_assist').on, '2027-03-21');
  assert.strictEqual(got.get('apps_50').on, '2027-04-22');                   // le 50e match
  assert.strictEqual(got.has('apps_100'), false);
});

test('les autres sources : trophées, titre acquis d’avance, montée, sélection, statut, récompenses', () => {
  const { state, s } = career([game(0)], {
    awards: { rounds: [{ inTeam: true }], seasons: { '2026-2027': { won: ['topScorer'] } } }, fanAwards: [{ month: '2027-03' }],
    clinched: { title: 1, promoted: [1] }, clubStatus: { status: 'legend', since: '2027-01-01' },
  });
  s.nationalTeam = { stats: { apps: 1, goals: 1 }, fixtures: [{ played: true, date: '2027-03-25', venue: 'domicile', home: 'France', away: 'Brésil', me: { minutes: 30, goals: 1 } }] };
  const got = earned(state, s);
  for (const id of ['team_of_round', 'season_award', 'fans_player', 'league_title', 'first_trophy', 'promotion', 'first_cap', 'nt_goal', 'club_legend']) assert.ok(got.has(id), id);
  assert.deepStrictEqual(got.get('nt_goal').detail, { date: '2027-03-25', opponent: 'Brésil' });
});

test('à la synchro : rien d’annoncé la première fois, puis chaque nouveau succès une fois', () => {
  const log = [game(0, { goals: 1 }), game(1)];
  const { state, s } = career(log);
  assert.deepStrictEqual(achievementsTick(state, s), []);                    // déjà acquis : rangé sans bruit
  assert.strictEqual(state.achievements.unlocked.first_goal.quiet, true);
  log.push(game(2, { goals: 3 }));
  state.seasons['x|1'].stats.goals = 4;
  s.fixtures = [{ id: 'm3', played: true, date: '2027-03-03', venue: 'domicile', home: 'Nancy', away: 'Adversaire 3', motm: { name: 'William Marshall' } }];
  const fresh = achievementsTick(state, s);
  assert.deepStrictEqual(fresh.map((x) => x.id), ['brace', 'hat_trick', 'motm']);
  assert.deepStrictEqual(fresh[1].detail, { date: '2027-03-03', opponent: 'Adversaire 3' });
  assert.deepStrictEqual(achievementsTick(state, s), []);                    // pas deux fois
  assert.strictEqual(state.achievements.motm.length, 1);
  assert.deepStrictEqual(toAnnounce([{ id: 'first_goal' }, { id: 'brace' }, { id: 'poker' }, { id: 'motm_10' }]).map((x) => x.id), ['poker', 'motm_10', 'first_goal']);
  assert.deepStrictEqual(achievementsFacts(fresh.slice(1, 2)), [{ achievement: 'first hat-trick', date: '2027-03-03', opponent: 'Adversaire 3' }]);
});

test('les noms : 8 langues pour chaque succès, et le même catalogue que Panthéon', () => {
  assert.strictEqual(ACHIEVEMENTS.length, 26);
  for (const id of IDS) for (const l of LANGS) assert.ok(LABELS[id]?.[l], `${id} ${l}`);
  assert.strictEqual(achievementPost('fr', 'William Marshall (@wm9)', 'hat_trick', { opponent: 'Toronto FC', date: '18 avril 2027' }), '🏅 Succès débloqué pour William Marshall (@wm9) : « Triplé » (contre Toronto FC, 18 avril 2027).');
  assert.strictEqual(achievementPost('en', 'William Marshall', 'apps_100'), '🏅 Achievement unlocked for William Marshall: “100 matches”.');
  const app = fs.readFileSync(path.join(__dirname, '../lifelegend/app.js'), 'utf8');
  const list = app.match(/const ACH_LIST = \[([\s\S]*?)\];/)[1];
  assert.deepStrictEqual([...list.matchAll(/\['(\w+)', '(\w+)'\]/g)].map((m) => [m[1], m[2]]), ACHIEVEMENTS.map(([id, , tier]) => [id, tier]));
});
