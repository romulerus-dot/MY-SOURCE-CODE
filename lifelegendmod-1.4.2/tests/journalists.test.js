'use strict';
// Les journalistes « clins d'œil » de Kop (src/world/journalists.js) : son choix du 2026-12-12 après le vote Discord.
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const src = (f) => require(path.join(__dirname, '..', 'src', f));
const { CREWS, ROMANI, countryOf, crewOf } = src('world/journalists.js');
const { tribunePlan } = src('world/tribunePlan.js');
const { rumorSlot } = src('world/rumors.js');
const prompts = src('ai/prompts.js');

const state = (over = {}) => ({ careerId: 'essai', editions: [], clubPages: {}, accounts: {}, feed: [], ...over });
const snapshot = (league) => ({ gameDate: '2026-12-02', league: { name: league }, club: { name: 'CS Sedan Ardennes', coach: 'Nicolas Usaï' }, player: { history: {}, contractUntil: '2028-06-30' }, fixtures: [],
  table: [{ team: 'CS Sedan Ardennes', mine: true, pos: 4 }, { team: 'FC Girondins de Bordeaux', pos: 1 }] });
const handles = new Set(Object.values(CREWS).flat().map((m) => m.handle));

test('pays : seulement les 12 pays, d’après le nom exact du championnat', () => {
  const expect = { 'National 1 FFF': 'fr', 'Ligue 3 FFF': 'fr', 'Ligue 2 BKT': 'fr', 'Premier League': 'en', 'EFL Championship': 'en', LaLiga: 'es', 'Serie A': 'it', 'Serie C Girone B': 'it', Bundesliga: 'de', '2. Bundesliga': 'de',
    'Liga Portugal Betclic': 'pt', Eredivisie: 'nl', 'Jupiler Pro League': 'be', 'Süper Lig': 'tr', 'Liga MX Apertura': 'mx', 'Liga de Expansión MX Apertura': 'mx', 'Brasileirão Série A': 'br', 'Liga Profesional Argentina': 'ar' };
  for (const [league, country] of Object.entries(expect)) assert.strictEqual(countryOf(league), country, league);
  for (const league of ['Ligue 1 Congo', 'Ligue 1 Côte d\'Ivoire', 'Jamaica Premier League', 'Österreichische Bundesliga Reg. Season', '2. Liga', 'Scottish Championship', 'Saudi Pro League']) assert.strictEqual(crewOf(league), null, league);
});

test('équipes : pseudos uniques de 15 signes au plus, jamais un vrai nom connu', () => {
  const all = [ROMANI, ...Object.values(CREWS).flat()];
  assert.strictEqual(new Set(all.map((m) => m.handle.toLowerCase())).size, all.length);
  for (const m of all) {
    assert.ok(m.handle.length <= 15 && /^[A-Za-z0-9_]+$/.test(m.handle), m.handle);
    assert.ok(['journalist', 'pundit'].includes(m.type) && m.style && m.bio, m.handle);
  }
  const real = /Romano\b|Riolo|Ornstein|Lineker|Pedrerol|Di Marzio|Cassano|Matthäus|Plettenberg|Faitelson|Galvão Bueno|Fantino|Vignolo|OptaJean|OptaJoe|MisterChip\b/;
  for (const m of all) assert.ok(!real.test(m.name) && !real.test(m.handle), m.name);
});

test('Kop : en National 1, journalistes et consultants viennent de l’équipe française, certifiés', () => {
  const plan = tribunePlan({ state: state(), snapshot: snapshot('National 1 FFF'), changes: { newResults: [] }, handle: 'TomDutitre' });
  const pros = plan.filter((x) => x.type === 'journalist' || x.type === 'pundit');
  assert.ok(pros.length >= 2);
  for (const x of pros) {
    assert.ok(CREWS.fr.some((m) => m.handle === x.handle), x.handle);
    assert.ok(x.persona && x.verified && x.style, x.handle);
    assert.ok(x.new && x.bio_hint, 'premier post : une bio');
  }
});

test('Kop : celui qui a parlé il y a le plus longtemps passe d’abord ; plus de bio après son premier post', () => {
  const feed = [{ author: { handle: 'FabriceHawkings' }, gameDate: '2026-11-30', replies: [] }, { author: { handle: 'StatoJean' }, gameDate: '2026-11-20', replies: [] }];
  const plan = tribunePlan({ state: state({ feed, accounts: { FabriceHawkings: { name: 'Fabrice Hawkings', type: 'journalist' }, StatoJean: { name: 'StatoJean', type: 'journalist' } } }), snapshot: snapshot('National 1 FFF'), changes: { newResults: [] }, handle: 'TomDutitre' });
  const first = plan.find((x) => x.type === 'journalist');
  assert.strictEqual(first.handle, 'StatoJean');
  assert.ok(!first.new && !first.bio_hint);
});

test('Kop : un pays sans équipe garde les journalistes inventés', () => {
  const plan = tribunePlan({ state: state(), snapshot: snapshot('Ligue 1 Côte d\'Ivoire'), changes: { newResults: [] }, handle: 'TomDutitre' });
  assert.ok(!plan.some((x) => handles.has(x.handle) || x.persona));
});

test('transfert signé : le « Here we go! » de Fabrizio Romani en premier ; une offre seulement : pas de « Here we go! »', () => {
  const plan = tribunePlan({ state: state(), snapshot: snapshot('Ligue 3 FFF'), changes: { newResults: [], transfer: { from: 'CS Sedan Ardennes', to: 'FC Rouen 1899' } }, handle: 'TomDutitre' });
  assert.strictEqual(plan[0].handle, 'FabrizioRomani');
  assert.ok(plan[0].verified && /Here we go!/.test(plan[0].angle) && /FC Rouen 1899/.test(plan[0].angle) && plan[0].tag === 'TomDutitre');
  const slot = rumorSlot({ tier: 'reliable', club: 'Stade de Reims' }, { language: 'fr' });
  assert.strictEqual(slot.handle, 'FabrizioRomani');
  assert.ok(slot.verified && slot.persona && /Not « Here we go! »/.test(slot.angle));
  assert.strictEqual(rumorSlot({ tier: 'unverified', club: 'X' }).handle, 'MercatoSecret');
});

test('consigne : la règle 44 cadre les personnages (nom exact, football seulement, jamais la vraie personne)', () => {
  const sys = prompts.editionSystem({ language: 'fr' }, {});
  assert.match(sys, /44\. Media personalities/);
  assert.match(sys, /never the real person/);
  assert.match(sys, /never a private life, never an insult, never politics/);
});
