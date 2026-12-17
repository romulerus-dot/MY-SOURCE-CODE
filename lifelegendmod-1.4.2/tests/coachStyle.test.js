'use strict';
// Caractère de l'entraîneur (src/world/coachStyle.js), ajout du 2026-11-30.

const test = require('node:test');
const assert = require('node:assert');
const { coachStyleOf, triggerFor, youngBonus, coachFacts, STYLES } = require('../src/world/coachStyle');
const { recordConduct, conductAtSync } = require('../src/world/conduct');
const { assess, influenceScore } = require('../src/world/influence');

// Un nom d'entraîneur de chaque caractère (le tirage dépend du nom seul).
const nameOf = (style) => { for (let i = 0; ; i++) if (coachStyleOf(`Coach ${i}`) === style) return `Coach ${i}`; };

test('le caractère dépend du nom seul, toujours le même, réparti entre les quatre', () => {
  assert.strictEqual(coachStyleOf('Michael Bradley'), 'developer');
  assert.strictEqual(coachStyleOf('  michael   BRADLEY '), 'developer');      // casse et espaces n'y changent rien
  assert.strictEqual(coachStyleOf('Michaël Bradley'), 'developer');           // ni les accents
  assert.strictEqual(coachStyleOf(''), null);
  const n = Object.fromEntries(STYLES.map((s) => [s, 0]));
  for (let i = 0; i < 2000; i++) n[coachStyleOf(`Entraîneur ${i}`)]++;
  for (const s of STYLES) assert.ok(n[s] > 400, `${s} : ${n[s]}`);
  assert.match(coachFacts('Michael Bradley').character, /young players/);
});

test('discipline : l’exigeant réagit à 2 points, le protecteur à 4, les autres à 3', () => {
  assert.deepStrictEqual(STYLES.map((s) => triggerFor(nameOf(s))), [3, 2, 3, 4]);
  // Des écarts sur Kop (niveau 1 = 1 point, niveau 2 = 3 points), puis la synchro.
  const run = (coach, levels) => {
    const state = {};
    levels.forEach((level, i) => recordConduct(state, { level, target: 'coach', quote: 'n’importe quoi' }, { source: 'kop', text: 'n’importe quoi ce coach', gameDate: `2027-03-0${i + 1}` }));
    const snapshot = { gameDate: '2027-03-03', club: { name: 'Nancy', coach }, fixtures: [] };
    return conductAtSync(state, snapshot, { newId: () => 'x' }).change?.kind || null;
  };
  assert.strictEqual(run(nameOf('demanding'), [1, 1]), 'warning');            // 2 points : assez pour l’exigeant
  assert.strictEqual(run(nameOf('developer'), [1, 1]), null);                 // 2 < 3
  assert.strictEqual(run(nameOf('developer'), [2]), 'warning');               // 3 points
  assert.strictEqual(run(nameOf('protective'), [2]), null);                   // 3 < 4 : pas encore pour lui
  assert.strictEqual(run(nameOf('protective'), [2, 1]), 'warning');
});

test('Influence : le formateur +3 jusqu’à 21 ans, le tacticien rend système et consignes plus durs', () => {
  assert.strictEqual(youngBonus(nameOf('developer'), 21), 3);
  assert.strictEqual(youngBonus(nameOf('developer'), 22), 0);
  assert.strictEqual(youngBonus(nameOf('tactician'), 18), 0);
  const s = (coach) => ({ gameDate: '2027-03-01', season: '2026-2027', club: { ref: 1, name: 'Nancy', coach }, stats: { total: { apps: 10, goals: 2, assists: 1, minutes: 800, avgRating: 6.5 } }, fixtures: [], table: [], player: { id: 9, profile: { age: 19, formArrowLevel: 2 }, history: {} } });
  const young = influenceScore({}, s(nameOf('developer')));
  assert.deepStrictEqual(young.parts.coach, { style: 'developer', bonus: 3 });
  assert.strictEqual(young.score - influenceScore({}, s(nameOf('protective'))).score, 3);
  const aux = { formations: [{ key: 'f1', name: '4-3-3', gameName: '4-3-3' }] };
  const easy = assess('formation', { key: 'f1' }, { state: {}, s: s(nameOf('protective')), aux });
  const hard = assess('formation', { key: 'f1' }, { state: {}, s: s(nameOf('tactician')), aux });
  assert.ok(hard.reasons.includes('tactician'));
  assert.ok(!easy.reasons.includes('tactician'));
  assert.ok(hard.chance < easy.chance);
});
