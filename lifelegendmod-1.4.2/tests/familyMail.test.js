'use strict';
// Le mail d'un proche (retour d'un joueur, 2026-12-15 : « on m'a listé plein de proches, mais aucun ne me contacte »).

const test = require('node:test');
const assert = require('node:assert');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const { familyMailDue, takeFamilyMail } = require(path.join(ROOT, 'src/world/familyMail.js'));
const prompts = require(path.join(ROOT, 'src/ai/prompts.js'));

const relatives = [
  { id: 'mother', role: 'mother', gender: 'f', name: 'Nadia Dutitre', relation: 80 },
  { id: 'father', role: 'father', gender: 'm', name: 'Marc Dutitre', relation: 35 },
  { id: 'sister', role: 'sister', gender: 'f', name: 'Inès Dutitre', relation: 70, older: true },
  { id: 'friend', role: 'friend', gender: 'm', name: 'Yanis Morel', relation: 72 },
  { id: 'partner', role: 'partner', gender: 'f', name: 'Léa', relation: 60 },
];
const snapshot = (gameDate) => ({ gameDate, club: { ref: 1, name: 'CS Sedan Ardennes' }, player: { name: 'Tom Dutitre', nationality: 'France' }, league: { name: 'National' }, fixtures: [] });
const quiet = { newResults: [] };

test('qui écrit et pourquoi : sa blessure, une rumeur, un grand match, sinon un repas de famille', () => {
  const state = { lifestyle: { relatives } };
  const hurt = familyMailDue(state, snapshot('2026-10-01'), { ...quiet, injury: { days: 20 } });
  assert.deepStrictEqual([hurt.reason, hurt.role, hurt.name, hurt.closeness_out_of_100], ['injury', 'mother', 'Nadia Dutitre', 80]);
  assert.match(hurt.about, /about 20 days/);
  const rumour = familyMailDue(state, snapshot('2026-10-01'), quiet, { rumor: { club: 'Stade de Reims' } });
  assert.deepStrictEqual([rumour.reason, rumour.role, rumour.who], ['rumour', 'sister', 'his sister (older)']);
  const goal = familyMailDue(state, snapshot('2026-10-01'), { newResults: [{ home: 'CS Sedan Ardennes', away: 'FC Rouen', homeRef: 1, me: { goals: 1 } }] });
  assert.strictEqual(goal.reason, 'big_match');
  assert.strictEqual(familyMailDue(state, snapshot('2026-10-01'), quiet).reason, 'family_meal');
  assert.strictEqual(familyMailDue(state, snapshot('2026-10-01'), quiet, { lifestyleOn: false }).reason, 'money', 'sans LifeStyle : un coup de main d’argent');
  assert.ok(!Object.values({ hurt, rumour, goal }).some((b) => b.role === 'partner'));
});

test('au plus un mail tous les 28 jours (sa blessure : 7), jamais à la première édition, chacun son tour', () => {
  const state = { lifestyle: { relatives }, familyMail: [{ on: '2026-09-20', relative: 'mother', reason: 'family_meal' }] };
  assert.strictEqual(familyMailDue(state, snapshot('2026-10-01'), quiet), null);
  assert.ok(familyMailDue(state, snapshot('2026-10-01'), { ...quiet, injury: { days: 9 } }), 'sa blessure n’attend pas');
  assert.strictEqual(familyMailDue({ lifestyle: { relatives } }, snapshot('2026-10-01'), { ...quiet, firstSync: true }), null);
  // Sa mère a écrit la dernière fois : c'est au tour de son père.
  assert.strictEqual(familyMailDue(state, snapshot('2026-10-30'), { ...quiet, injury: { days: 9 } }).role, 'father');
});

test('sans LifeStyle : les mêmes proches, tirés comme LifeStyle le ferait', () => {
  const b = familyMailDue({ careerId: 'x' }, snapshot('2026-10-01'), { ...quiet, injury: { days: 9 } });
  assert.ok(b && ['mother', 'father'].includes(b.role) && / Dutitre$/.test(b.name));
});

test('le mail écrit par l’IA garde son proche ; l’IA reçoit la consigne', () => {
  const state = {};
  const brief = { relative: 'sister', name: 'Inès Dutitre', role: 'sister', reason: 'rumour' };
  const emails = [{ from: 'Coach', role: 'coach', subject: 'a', body: 'b' }, { from: 'Ines Dutitre', role: 'family', subject: 'Reims ?', body: 'C’est vrai ?' }];
  const got = takeFamilyMail(state, brief, emails, '2026-10-01');
  assert.strictEqual(got.source, emails[1]);
  assert.deepStrictEqual([got.mail.from, got.mail.role, got.mail.relative], ['Inès Dutitre', 'family', 'sister']);
  assert.deepStrictEqual(state.familyMail, [{ on: '2026-10-01', relative: 'sister', reason: 'rumour' }]);
  assert.strictEqual(takeFamilyMail({}, brief, [emails[0]], '2026-10-01'), null, 'pas écrit : rien n’est noté');
  assert.match(prompts.editionSystem({ language: 'fr' }, { family: true }), /FAMILY MAIL: MEMORY\.family_mail/);
  assert.doesNotMatch(prompts.editionSystem({ language: 'fr' }, {}), /FAMILY MAIL/);
});

test('un nom en cyrillique : le bon proche, jamais le premier mail venu', () => {
  const brief = { relative: 'mother', name: 'Ольга Иванова', role: 'mother', reason: 'injury' };
  const emails = [{ from: 'Сергей Иванов', role: 'family', subject: 'a', body: 'b' }, { from: 'Ольга Иванова', role: 'family', subject: 'Как ты?', body: 'c' }];
  assert.strictEqual(takeFamilyMail({}, brief, emails, '2026-10-01').source, emails[1]);
  assert.strictEqual(takeFamilyMail({}, brief, [emails[0]], '2026-10-01'), null, 'un autre proche : pas pris pour elle');
  assert.strictEqual(takeFamilyMail({}, { ...brief, name: 'Ines Dutitre' }, [emails[0]], '2026-10-01'), null);
});
