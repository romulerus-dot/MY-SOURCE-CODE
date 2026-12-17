'use strict';
// L'héritier (src/world/heir.js), ajout du 2026-11-30 : relier une nouvelle carrière à une ancienne.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { heirSummary, linkHeir, heirFacts } = require('../src/world/heir');
const { Store } = require('../src/store');

const season = (season, club, apps, goals, trophies = []) => ({ season, club, stats: { apps, goals, assists: 2, minutes: apps * 80 }, trophies });
const OLD = {
  careerId: 'old-1', profile: { handle: 'marshall_off', displayName: 'William Marshall' },
  snapshot: { player: { name: 'William Marshall', nationality: 'États-Unis' }, club: { name: 'LA Galaxy' }, season: '2034' },
  seasons: { a: season('2027', 'New York RB', 30, 10), b: season('2028', 'New York RB', 34, 15, [{ competition: 'MLS Cup' }]), c: season('2029', 'LA Galaxy', 20, 4) },
  careerScore: { tier: 'star' }, clubStatus: { status: 'legend', club: 'New York RB' },
};

test('le résumé de l’ancienne carrière : club de cœur, totaux, trophées', () => {
  const h = heirSummary(OLD);
  assert.deepStrictEqual({ name: h.name, heart: h.heartClub, clubs: h.clubs, apps: h.apps, goals: h.goals, trophies: h.trophies, tier: h.tier, legendOf: h.legendOf },
    { name: 'William Marshall', heart: 'New York RB', clubs: ['New York RB', 'LA Galaxy'], apps: 84, goals: 29, trophies: ['MLS Cup 2028'], tier: 'star', legendOf: 'New York RB' });
  assert.strictEqual(heirSummary({}), null);
});

test('le lien, puis ce que la presse en sait (club de cœur au prochain match)', () => {
  const state = { careerId: 'new-1' };
  assert.strictEqual(linkHeir(state, OLD, 'cousin'), null);                                 // relation inconnue
  assert.strictEqual(linkHeir({ careerId: 'old-1' }, OLD, 'son'), null);                    // pas soi-même
  const h = linkHeir(state, OLD, 'son', '2040-08-01');
  assert.deepStrictEqual([h.relation, h.linkedOn], ['son', '2040-08-01']);
  const facts = heirFacts(state, { club: { name: 'Toronto FC' }, next: { home: 'New York RB', away: 'Toronto FC' }, last: { home: 'Toronto FC', away: 'Montréal' } });
  assert.strictEqual(facts.relation, 'his son');
  assert.strictEqual(facts.predecessor, 'William Marshall');
  assert.strictEqual(facts.predecessor_career.career_level, 'a star');
  assert.strictEqual(facts.next_match_involves_heart_club, true);
  assert.strictEqual(facts.last_match_involved_heart_club, undefined);
  assert.strictEqual(heirFacts(state, { club: { name: 'New York RB' } }).plays_for_heart_club, true);
  assert.strictEqual(heirFacts({}, {}), undefined);
});

test('la liste des carrières, la plus récente d’abord', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'll-heir-'));
  try {
    const store = new Store(dir, null);
    store.saveCareer({ careerId: 'a', snapshot: { player: { name: 'Ancien' }, club: { name: 'Nancy' }, season: '2030-2031', gameDate: '2031-05-01' } });
    store.saveCareer({ careerId: 'b', snapshot: { player: { name: 'Récent' }, club: { name: 'Metz' }, season: '2040-2041', gameDate: '2041-01-10' } });
    store.saveCareer({ careerId: 'c' });                                                    // jamais synchronisée : absente
    assert.deepStrictEqual(store.listCareers().map((c) => [c.id, c.name, c.club]), [['b', 'Récent', 'Metz'], ['a', 'Ancien', 'Nancy']]);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
