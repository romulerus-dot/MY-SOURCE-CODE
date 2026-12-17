'use strict';
// La retraite racontée (src/world/retirement.js) : l'annonce, l'hommage du club de cœur, les posts écrits par
// LifeLegend, l'édition d'adieu puis la carrière close, et le retour.

const test = require('node:test');
const assert = require('node:assert');
const R = require('../src/world/retirement');
const { retirementTexts, LANGS } = require('../src/world/retirementTexts');
const { heirSummary } = require('../src/world/heir');
const prompts = require('../src/ai/prompts');

const season = (s, club, apps, goals, trophies = []) => ({ season: s, club, league: 'MLS', stats: { apps, goals, assists: 2, minutes: apps * 80 }, trophies: trophies.map((competition) => ({ competition })) });
function career({ seasons, club = 'New York RB', shirt = 18, gameDate = '2031-05-20' }) {
  const state = { seasons: {}, profile: { handle: 'wmarshall', displayName: 'William Marshall' }, clubStatus: { club, status: 'pillar' }, careerScore: { score: 412, tier: 'established' }, achievements: { unlocked: { first_goal: {}, hat_trick: {} } } };
  for (const x of seasons) state.seasons[`${x.season}|${x.club}`] = x;
  const last = seasons.at(-1);
  state.snapshot = { gameDate, season: last.season, club: { name: club, ref: 7 }, stats: { total: { apps: last.club === club ? last.stats.apps : 0 } },
    player: { name: 'William Marshall', shirt, profile: { age: 34 }, history: { debuts: [{ kind: 'club', date: '2026-08-10' }] } } };
  return state;
}
const clubAuthor = (club) => ({ handle: club.name.replace(/\s/g, ''), name: club.name, type: 'club' });
const me = { handle: 'wmarshall', name: 'William Marshall', type: 'me', isMe: true };
const STATEMENT = 'Après cinq saisons, le moment est venu pour moi de mettre fin à ma carrière de joueur. Merci à tous.';

test('hommage : statue, maillot retiré, plaque ou rien selon les saisons au club et les titres', () => {
  assert.strictEqual(R.honourKind(7, 2), 'statue');
  assert.strictEqual(R.honourKind(10, 0), 'statue');
  assert.strictEqual(R.honourKind(7, 1), 'shirt');
  assert.strictEqual(R.honourKind(5, 0), 'shirt');
  assert.strictEqual(R.honourKind(3, 2), 'shirt');
  assert.strictEqual(R.honourKind(2, 0), 'plaque');
  assert.strictEqual(R.honourKind(1, 1), 'plaque');
  assert.strictEqual(R.honourKind(1, 0), null);
});

test('annoncer, revenir dessus, réannoncer ; un communiqué trop court est refusé', () => {
  const state = career({ seasons: [season('2026-2027', 'New York RB', 30, 9)] });
  assert.throws(() => R.announceRetirement(state, 'Merci.'), /trop court/);
  R.announceRetirement(state, `  ${STATEMENT}  `);
  assert.deepStrictEqual([state.retirement.status, state.retirement.statement, state.retirement.announcedOn], ['announced', STATEMENT, '2031-05-20']);
  assert.throws(() => R.announceRetirement(state, STATEMENT), /déjà annoncée/);
  R.cancelRetirement(state);
  assert.strictEqual(state.retirement, undefined);
  assert.ok(R.canAnnounce(state));
  assert.throws(() => R.comeBack(state), /pas terminée/);
});

test('édition d’adieu : son communiqué et le merci de son club avec l’hommage (club de cœur = club actuel), une seule fois', () => {
  const seasons = ['2026-2027', '2027-2028', '2028-2029', '2029-2030', '2030-2031'].map((s, i) => season(s, 'New York RB', 30, 8, i === 2 ? ['MLS Cup'] : []));
  const state = career({ seasons });
  R.announceRetirement(state, STATEMENT);
  const f = R.farewellTick(state, state.snapshot, { language: 'fr', clubAuthor, me });
  assert.deepStrictEqual(f.honour, { kind: 'shirt', club: 'New York RB', shirt: 18, seasons: 5, trophies: 1 });
  assert.strictEqual(f.posts.length, 2);
  assert.strictEqual(f.posts[0].text, STATEMENT);
  assert.ok(f.posts[0].author.isMe);
  assert.match(f.posts[1].text, /^Merci pour tout, William Marshall\.\n\n150 matchs, 40 buts et 5 saisons sous nos couleurs\./);
  assert.match(f.posts[1].text, /Le numéro 18 ne sera plus jamais porté au club/);
  assert.strictEqual(f.news.statement, STATEMENT);
  assert.strictEqual(f.news.honour.number, 18);
  assert.strictEqual(f.news.epilogue_year, 2036);
  assert.deepStrictEqual(f.news.career.totals, { apps: 150, goals: 40, assists: 10, trophies: 1 });
  assert.strictEqual(f.chapter.kind, 'retirement');
  // L'IA a échoué (synchro de secours) : la synchro suivante recommence sans republier, et on ne peut plus annuler.
  assert.strictEqual(R.farewellTick(state, state.snapshot, { language: 'fr', clubAuthor, me }).posts.length, 0);
  assert.throws(() => R.cancelRetirement(state), /ne peut plus être annulée/);
  R.farewellDone(state, { gameDate: '2031-05-22', epilogue: { headline: 'Cinq ans plus tard, Marshall entraîne les U17', body: 'Texte.\n\nSuite.' } });
  assert.ok(R.isRetired(state));
  assert.deepStrictEqual([state.retirement.farewellOn, state.retirement.epilogue.headline], ['2031-05-22', 'Cinq ans plus tard, Marshall entraîne les U17']);
  assert.strictEqual(R.farewellTick(state, state.snapshot, { language: 'fr', clubAuthor, me }), null);
});

test('club de cœur ailleurs : son dernier club le remercie, l’ancien lui rend hommage', () => {
  const seasons = [...['2026-2027', '2027-2028', '2028-2029', '2029-2030', '2030-2031', '2031-2032', '2032-2033'].map((s, i) => season(s, 'Nancy', 34, 10, i < 2 ? ['Ligue 2'] : [])), season('2033-2034', 'New York RB', 12, 2)];
  const state = career({ seasons, gameDate: '2034-04-02' });
  R.announceRetirement(state, STATEMENT);
  const f = R.farewellTick(state, state.snapshot, { language: 'en', clubAuthor, me });
  assert.deepStrictEqual(f.honour, { kind: 'statue', club: 'Nancy', shirt: null, seasons: 7, trophies: 2 });
  assert.deepStrictEqual(f.posts.map((p) => p.author.name), ['William Marshall', 'New York RB', 'Nancy']);
  assert.match(f.posts[1].text, /^Thank you for everything, William Marshall\.\n\n12 appearances, 2 goals in our colours\./);
  assert.strictEqual(f.posts[2].text, 'A statue of William Marshall will stand outside our stadium. 7 seasons and 2 trophies with us. Thank you.');
});

test('le retour : la carrière close se rouvre, la synchro suivante le raconte, puis il peut repartir', () => {
  const state = career({ seasons: [season('2026-2027', 'New York RB', 30, 9)] });
  R.announceRetirement(state, STATEMENT);
  const f = R.farewellTick(state, state.snapshot, { language: 'fr', clubAuthor, me });
  assert.strictEqual(f.honour, null);
  assert.strictEqual(f.posts.length, 2);
  R.farewellDone(state, { gameDate: '2031-05-22', epilogue: null });
  assert.strictEqual(state.retirement.epilogue, null);
  R.comeBack(state);
  state.snapshot.gameDate = '2031-08-01';
  assert.deepStrictEqual(R.comebackFacts(state, state.snapshot), { retired_on: '2031-05-22', back_on: '2031-08-01', club: 'New York RB' });
  R.comebackDone(state, { gameDate: '2031-08-01' });
  assert.ok(!R.isRetired(state));
  assert.ok(R.canAnnounce(state));
  assert.strictEqual(R.comebackFacts(state, state.snapshot), null);
});

test('les posts du club existent dans les 8 langues, avec et sans numéro de maillot', () => {
  assert.strictEqual(LANGS.length, 8);
  for (const l of LANGS) {
    const L = retirementTexts(l);
    for (const t of [L.thanks({ player: 'W', apps: 1, goals: 0, seasons: 1 }), L.thanks({ player: 'W', apps: 0, goals: 0, seasons: 1 }), L.statue({ player: 'W' }), L.shirt({ player: 'W', shirt: 9 }), L.shirt({ player: 'W' }), L.plaque({ player: 'W' }), L.tail({ seasons: 3, trophies: 0 })]) {
      assert.ok(t && !/undefined|NaN/.test(t), `${l} : ${t}`);
    }
  }
});

test('l’héritier sait comment la carrière de son aîné s’est finie ; la consigne de l’adieu n’est envoyée qu’à l’édition d’adieu', () => {
  const old = career({ seasons: [season('2026-2027', 'New York RB', 30, 9)] });
  old.careerId = 'old';
  old.retirement = { status: 'done', announcedOn: '2031-05-20', farewellOn: '2031-05-22', honour: { kind: 'plaque', club: 'New York RB' } };
  assert.deepStrictEqual(heirSummary(old).retired, { on: '2031-05-22', honour: { kind: 'plaque', club: 'New York RB' } });
  old.retirement.status = 'back';
  assert.strictEqual(heirSummary(old).retired, null);
  assert.ok(prompts.editionSystem({ language: 'fr' }, { transversale: true, farewell: true }).includes('"farewell_epilogue"'));
  assert.ok(!prompts.editionSystem({ language: 'fr' }, { transversale: true }).includes('farewell_epilogue'));
});
