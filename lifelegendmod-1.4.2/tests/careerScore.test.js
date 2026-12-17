'use strict';
// Score de carrière (src/world/careerScore.js), ajout du 2026-11-30.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { careerScore, TIERS, tierAt } = require('../src/world/careerScore');

const season = (apps, goals, assists, avgRating, trophies = []) => ({ season: 's', club: 'Nancy', stats: { apps, goals, assists, minutes: apps * 80, avgRating }, trophies });

test('chaque part a son plafond, le total est sur 1000', () => {
  const zero = careerScore({}, {});
  assert.deepStrictEqual([zero.score, zero.max, zero.tier, zero.next], [0, 1000, 'prospect', { tier: 'pro', at: 100 }]);
  const st = { seasons: { a: season(40, 9, 3, 6.08) }, awards: { rounds: [{ inTeam: true }] }, fanAwards: [{}, {}], achievements: { motm: [{}, {}, {}], unlocked: { first_goal: {}, brace: {}, hat_trick: {} } } };
  const r = careerScore(st, {});
  assert.deepStrictEqual(Object.fromEntries(r.parts.map((p) => [p.k, p.points])), { matches: 20, goals: 17, rating: 58, trophies: 0, honours: 33, national: 0, achievements: 12 });
  assert.strictEqual(r.score, 140);
  assert.strictEqual(r.tier, 'pro');
  // Une carrière immense : chaque part s'arrête à son maximum.
  const big = careerScore({ seasons: { a: season(600, 400, 200, 7.6, [{ kind: 'league' }, { kind: 'league' }, { kind: 'league' }, { kind: 'league' }]) } }, { nationalTeam: { stats: { apps: 50, goals: 30 } } });
  assert.deepStrictEqual(big.parts.map((p) => p.points === p.max), [true, true, true, true, false, true, false]);
});

test('la note ne compte qu’après 10 matchs notés ; les paliers', () => {
  assert.strictEqual(careerScore({ seasons: { a: season(9, 0, 0, 8) } }, {}).parts.find((p) => p.k === 'rating').points, 0);
  assert.strictEqual(careerScore({ seasons: { a: season(10, 0, 0, 8) } }, {}).parts.find((p) => p.k === 'rating').points, 150);
  assert.deepStrictEqual([0, 99, 100, 249, 250, 400, 600, 799, 800, 1000].map((n) => TIERS[tierAt(n)][1]), ['prospect', 'prospect', 'pro', 'pro', 'established', 'star', 'superstar', 'superstar', 'legend', 'legend']);
  const app = fs.readFileSync(path.join(__dirname, '../lifelegend/app.js'), 'utf8');
  assert.strictEqual(app.match(/const CAREER_TIERS = (\[.*\]);/)[1], JSON.stringify(TIERS).replace(/,/g, ', ').replace(/"/g, "'"));
});
