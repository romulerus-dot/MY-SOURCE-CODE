'use strict';
// La communauté des supporters sur Kop (sa demande du 2026-12-14 : le blog des supporters devient une communauté comme
// sur X). Ses choix : quelques posts de supporters à chaque synchro, un post long de l'administrateur après un match ou
// une grosse nouvelle, le nom et le rédacteur du blog gardés, il peut y poster, seule celle de son club est active.
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const { longPostDue, adminAuthor, billetPosts, migrateCommunity, capFeed, insertByTime } = require(path.join(ROOT, 'src/world/community.js'));
const { tribunePlan } = require(path.join(ROOT, 'src/world/tribunePlan.js'));
const { addEditionPosts } = require(path.join(ROOT, 'src/world/world.js'));
const prompts = require(path.join(ROOT, 'src/ai/prompts.js'));

let n = 0;
const opts = { newId: () => `id${++n}`, likesFor: () => 100, now: 5000 };
const body = (w) => Array.from({ length: w }, (_, i) => `mot${i}`).join(' ');

test('post long : après un match ou une grosse nouvelle, pas les jours calmes', () => {
  assert.ok(longPostDue({ kind: 'POST-MATCH: cover the new results' }));
  assert.ok(longPostDue({ kind: 'TRANSFER: the player has moved' }));
  assert.ok(longPostDue({ kind: 'INJURY: the player is now unavailable' }));
  assert.ok(longPostDue({ kind: 'MERCATO CLOSED: the summer window closed' }), 'le bilan du mercato compte');
  assert.ok(!longPostDue({ kind: 'MATCH DAY PREVIEW: today is the day of next_match' }));
  assert.ok(!longPostDue({ kind: 'INTERNATIONAL MATCH DAY PREVIEW: today his national team plays' }));
  assert.ok(!longPostDue({ kind: 'MERCATO: transfer news.' }));
  assert.ok(!longPostDue({ kind: 'CALL-UP: he has been called up', changes: { callUp: { first: false } } }));
  assert.ok(longPostDue({ kind: 'CALL-UP: he has been called up', changes: { callUp: { first: true } } }), 'sa première sélection');
  assert.ok(longPostDue({ kind: 'MATCH DAY PREVIEW: …', chant: true }), 'le chant est présenté par l’administrateur');
  assert.ok(longPostDue({ kind: 'MATCH DAY PREVIEW: …', clubStatus: true }));
});

test('administrateur : son compte Kop quand il en a un, sinon un pseudo tiré de son nom', () => {
  const state = { accounts: { JeromeFaure: { name: 'Jérôme Faure', type: 'journalist' } } };
  assert.deepStrictEqual(adminAuthor(state, 'Jérôme Faure'), { handle: 'JeromeFaure', name: 'Jérôme Faure', type: 'journalist' });
  assert.deepStrictEqual(adminAuthor(state, 'Édouard Lefèvre'), { handle: 'EdouardLefevre', name: 'Édouard Lefèvre', type: 'journalist' });
  assert.strictEqual(adminAuthor(state, ''), null);
});

test('migration : chaque billet devient un post long de sa communauté, à sa date, une seule fois', () => {
  const state = {
    localPaper: { name: 'L’Écho des Sangliers' }, writers: { local_beat_writer: 'Jérôme Faure' }, accounts: {},
    editions: [
      { id: 'e1', gameDate: '2026-08-01', createdAt: 1000, paper: { name: 'L’Écho des Sangliers' }, local: [{ headline: 'Premier', author: 'Jérôme Faure', body: body(40) }] },
      { id: 'e2', gameDate: '2026-08-05', createdAt: 3000, paper: { name: 'L’Écho des Sangliers' }, local: [{ headline: 'Vide', author: 'Jérôme Faure', body: '' }] },
    ],
    feed: [{ id: 'a', createdAt: 500, author: { handle: 'x' } }, { id: 'b', createdAt: 2000, author: { handle: 'y' } }],
  };
  assert.ok(migrateCommunity(state, opts));
  assert.deepStrictEqual(state.feed.map((p) => p.id), ['a', state.feed[1].id, 'b'], 'rangé entre les posts de son moment');
  const p = state.feed[1];
  assert.deepStrictEqual([p.headline, p.community, p.billet, p.author.handle, p.gameDate], ['Premier', 'L’Écho des Sangliers', { edition: 'e1', i: 0 }, 'JeromeFaure', '2026-08-01']);
  assert.strictEqual(p.text, body(40));
  assert.ok(!migrateCommunity(state, opts), 'une seule fois');
  delete state.communityRev;
  migrateCommunity(state, opts);
  assert.strictEqual(state.feed.filter((x) => x.billet).length, 1, 'jamais deux fois le même billet');
});

test('le fil garde ses 400 derniers posts, et tous les posts longs de la communauté', () => {
  const feed = [{ id: 'long', billet: { edition: 'e', i: 0 } }, ...Array.from({ length: 402 }, (_, i) => ({ id: `p${i}` }))];
  const kept = capFeed(feed);
  assert.strictEqual(kept.length, 400);
  assert.strictEqual(kept[0].id, 'long');
  assert.strictEqual(kept[1].id, 'p3');
  assert.strictEqual(capFeed(feed.slice(0, 10)).length, 10);
  assert.deepStrictEqual(insertByTime([{ id: 'a', createdAt: 1 }], [{ id: 'z', createdAt: 9 }]).map((x) => x.id), ['a', 'z']);
});

test('synchro : le post long de l’édition, par l’administrateur, dans la communauté de l’édition', () => {
  const state = { localPaper: { name: 'Allez Brest !' }, writers: { local_beat_writer: 'Léa Morvan' }, accounts: {},
    editions: [{ id: 'e9', gameDate: '2026-09-01', createdAt: 9000, paper: { name: 'Allez Brest !' }, local: [{ headline: 'Brest y croit', author: '', body: body(200) }] }] };
  const [p] = billetPosts(state, 0, opts);
  assert.deepStrictEqual([p.author.name, p.community, p.headline, p.likes], ['Léa Morvan', 'Allez Brest !', 'Brest y croit', 100]);
});

const snapshot = { gameDate: '2026-12-02', league: { name: 'Ligue 2 BKT' }, club: { name: 'AS Nancy Lorraine', coach: 'Oswald Tanchot' }, player: { history: {}, contractUntil: '2028-06-30' }, fixtures: [],
  next: { date: '2026-12-05', home: 'AS Nancy Lorraine', away: 'Pau FC', venue: 'domicile', competition: 'Ligue 2 BKT' },
  table: [{ team: 'AS Nancy Lorraine', mine: true, pos: 9 }, { team: 'Pau FC', pos: 18 }] };
const kopState = () => ({ careerId: 'essai', editions: [], clubPages: {}, accounts: {}, feed: [], localPaper: { name: 'Allez Nancy !' } });

test('plan de Kop : deux à quatre posts de supporters de son club dans la communauté', () => {
  const plan = tribunePlan({ state: kopState(), snapshot, changes: { newResults: [] }, handle: 'ilan' });
  const comm = plan.filter((p) => p.community);
  assert.ok(comm.length >= 2 && comm.length <= 4, `${comm.length} posts dans la communauté`);
  assert.ok(comm.every((p) => p.type === 'fan'), 'seulement des supporters');
  assert.ok(comm.some((p) => /supporters' community asks the others/.test(p.angle)));
});

test('édition : un post d’un créneau de la communauté y paraît ; les autres restent sur le fil', () => {
  const state = kopState();
  state.profile = { handle: 'ilan' };
  const plan = [{ handle: 'Nina54', name: 'Nina', type: 'fan', community: true }, { handle: 'Marc', name: 'Marc', type: 'fan' }];
  const out = { posts: [{ handle: 'Nina54', name: 'Nina', type: 'fan', text: 'On en parle de la défense ?' }, { handle: 'Marc', name: 'Marc', type: 'fan', text: 'Allez Nancy' }] };
  const added = addEditionPosts(state, out, { people: [], gameDate: snapshot.gameDate, now: 1, plan });
  assert.deepStrictEqual(added.map((p) => p.community || null), ['Allez Nancy !', null]);
});

test('consigne : le post long n’est demandé que quand il est dû, les membres répondent dans la communauté', () => {
  const due = prompts.editionSystem({ language: 'fr' }, { transversale: true, longPost: true });
  const calm = prompts.editionSystem({ language: 'fr' }, { transversale: true, longPost: false });
  assert.match(due, /"local": \[ \{"headline": string, "author": string, "body": string\} \],\s+\/\/ exactly ONE long post/);
  assert.match(calm, /"local": \[\],\s+\/\/ no long post/);
  assert.match(due, /supporters' community of his current club on Kop/);
  assert.match(due, /community: true is posted inside the supporters' community/);
  const replies = prompts.repliesUser({ facts: {}, memory: { handle: 'ilan' }, post: 'Qui joue samedi ?', settings: { tone: {} }, community: { name: 'Allez Nancy !', admin: 'Léa', club: 'AS Nancy Lorraine' } });
  assert.match(replies, /COMMUNITY: \{"name":"Allez Nancy !"/);
  assert.match(prompts.repliesSystem({ language: 'fr' }), /COMMUNITY: when it is not null, he posted inside the supporters' community/);
});
