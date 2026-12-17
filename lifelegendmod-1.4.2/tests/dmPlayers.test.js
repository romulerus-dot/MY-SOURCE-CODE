'use strict';
// Messages privés à n'importe quel joueur du jeu (src/world/dms.js) et rival choisi par lui (src/world/rival.js).
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');

const providers = require(path.join(__dirname, '..', 'src/ai/providers.js'));
let asked = 0;
providers.complete = async () => { asked++; return JSON.stringify({ messages: ['Merci pour le message, bonne saison à toi.'], final: false }); };
const world = require(path.join(__dirname, '..', 'src/world/world.js'));
const { dmSearch, playerAnswers, dmThread } = require('../src/world/dms');
const { updateRival, leagueRoster } = require('../src/world/rival');

// Scores du monde : deux clubs de son championnat, un club étranger, une sélection nationale (hors championnat).
const scores = () => ({
  comps: [
    { name: 'National 1 FFF', kind: 'league', main: true, table: [[1], [2]], players: [['Tom Dutitre', 1, 3, 3, 6.8, 1, 0, 'att'], ['Paul Rival', 2, 3, 3, 6.9, 1, 1, 'att']] },
    { name: 'MLS', kind: 'league', table: [[3]] },
  ],
  teams: {
    1: ['CS Sedan Ardennes', 'CSS', '', '', ['Tom Dutitre', 'Marc Coéquipier']],
    2: ['Nîmes Olympique', 'NIM', '', '', ['Paul Rival', 'Hugo Nîmois']],
    3: ['Inter Miami CF', 'MIA', '', '', ['Lionel Messi', 'Luis Suárez']],
    9: ['France', 'FRA', '', '', ['Kylian Mbappé']],
  },
  matches: [],
});
const baseState = (followers = 4200) => ({
  careerId: 'essai', editions: [], feed: [], accounts: {}, dms: [],
  profile: { handle: 'tom_off', displayName: 'Tom Dutitre', followers },
  stars: [{ name: 'Lionel Messi', handle: 'LeoMessiKOP', tier: 3, club: 'Inter Miami CF', league: 'MLS', aka: ['Messi'] }],
  snapshot: { gameDate: '2026-08-20', season: '2026-2027', player: { name: 'Tom Dutitre' }, club: { name: 'CS Sedan Ardennes', ref: 1 }, league: { id: 1, name: 'National 1 FFF' }, fixtures: [], stats: { total: { apps: 0 } }, squad: [], coaches: {}, roundResults: [], nextRound: [], scorerRace: [],
    rosters: { mine: ['Marc Coéquipier'], opponent: null }, table: [{ team: 'CS Sedan Ardennes', mine: true, pos: 1, form: [] }, { team: 'Nîmes Olympique', pos: 2, form: [] }] },
});

test('recherche : joueurs des clubs (pas les sélections), star avec son pseudo « …KOP », pas ses coéquipiers', () => {
  const st = baseState();
  assert.deepStrictEqual(dmSearch(st, scores(), 'me'), [], 'moins de 3 lettres : rien');
  const messi = dmSearch(st, scores(), 'messi');
  assert.deepStrictEqual(messi.map((p) => [p.handle, p.team, p.star, p.kind]), [['LeoMessiKOP', 'Inter Miami CF', 3, 'player']]);
  assert.deepStrictEqual(dmSearch(st, scores(), 'mbapp'), [], 'seulement en sélection : introuvable');
  assert.deepStrictEqual(dmSearch(st, scores(), 'coequi'), [], 'un coéquipier est déjà dans ses contacts');
  assert.strictEqual(dmSearch(st, scores(), 'nimois')[0].handle, 'HugoNimois');
});

test('répond ou ignore : tiré une fois par jour de jeu ; une fois qu’il a répondu, la conversation continue', () => {
  const st = baseState();
  const t = dmThread(st, 'LeoMessiKOP', () => 'id1', scores());
  assert.strictEqual(t.kind, 'player');
  assert.strictEqual(playerAnswers(st, t, () => 0.5), false, 'une icône ignore un inconnu');
  assert.strictEqual(t.seenOn, '2026-08-20');
  assert.strictEqual(playerAnswers(st, t, () => 0), false, 'même jour : pas de nouveau tirage');
  st.snapshot.gameDate = '2026-08-27';
  assert.strictEqual(playerAnswers(st, t, () => 0.01), true, 'un autre jour : nouveau tirage');
  assert.strictEqual(t.accepted, true);
  assert.strictEqual(playerAnswers(st, t, () => 0.99), true, 'accepté : il répond toujours');
  // Un joueur ordinaire de son championnat répond bien plus volontiers.
  const st2 = baseState();
  const t2 = dmThread(st2, 'HugoNimois', () => 'id2', scores());
  assert.strictEqual(playerAnswers(st2, t2, () => 0.5), true);
});

test('envoi : ignoré, aucune requête et le message reste ; accepté, une requête et sa réponse', async () => {
  const st = baseState();
  const aux = { scores: scores() };
  const store = { activeCareer: () => st, saveCareer: () => {}, getKey: () => 'x', loadAux: (_id, name) => aux[name] || null };
  const orig = Math.random;
  try {
    Math.random = () => 0.99; // Messi l'ignore
    asked = 0;
    await world.sendDm({ store, settings: { language: 'fr' }, handle: 'LeoMessiKOP', text: 'Salut Leo, un conseil pour mes coups francs ?', progress: () => {} });
    const t = st.dms.find((x) => x.handle === 'LeoMessiKOP');
    assert.strictEqual(asked, 0);
    assert.deepStrictEqual(t.messages.map((m) => m.who), ['me']);
    Math.random = () => 0.01; // un joueur de Nîmes répond
    await world.sendDm({ store, settings: { language: 'fr' }, handle: 'HugoNimois', text: 'Bien joué dimanche', progress: () => {} });
    const t2 = st.dms.find((x) => x.handle === 'HugoNimois');
    assert.strictEqual(asked, 1);
    assert.deepStrictEqual(t2.messages.map((m) => m.who), ['me', 'them']);
  } finally { Math.random = orig; }
});

test('rival choisi : gardé même sans match, annoncé une seule fois à la synchro ; « la presse choisit » le rend', () => {
  const st = baseState();
  const sc = scores();
  assert.deepStrictEqual(leagueRoster(sc, 1).map((p) => p.name), ['Paul Rival', 'Hugo Nîmois']);
  st.rivalPick = { name: 'Hugo Nîmois', on: '2026-08-20' };
  let r = updateRival(st, sc, st.snapshot);
  assert.deepStrictEqual([r.name, r.team, r.chosen, r.moment, r.stats.apps], ['Hugo Nîmois', 'Nîmes Olympique', true, 'chosen', 0]);
  r = updateRival(st, sc, st.snapshot, { sync: true });
  assert.strictEqual(r.moment, 'chosen', 'la synchro l’annonce');
  r = updateRival(st, sc, st.snapshot, { sync: true });
  assert.notStrictEqual(r.moment, 'chosen', 'une seule fois');
  assert.strictEqual(r.name, 'Hugo Nîmois');
  // Parti du championnat : la presse en choisit un autre.
  sc.teams[2][4] = ['Paul Rival'];
  r = updateRival(st, sc, st.snapshot);
  assert.strictEqual(st.rivalPick, null);
  assert.ok(!r || r.name !== 'Hugo Nîmois');
});

test('choisir son rival depuis l’interface : seulement un joueur de son championnat', () => {
  const st = baseState();
  const aux = { scores: scores() };
  const store = { activeCareer: () => st, saveCareer: () => {}, loadAux: (_id, name) => aux[name] || null };
  assert.throws(() => world.chooseRival({ store, name: 'Lionel Messi' }), /championnat/);
  world.chooseRival({ store, name: 'Paul Rival' });
  assert.strictEqual(st.rival.name, 'Paul Rival');
  assert.strictEqual(st.rival.chosen, true);
  world.chooseRival({ store, name: null });
  assert.strictEqual(st.rivalPick, null);
});
