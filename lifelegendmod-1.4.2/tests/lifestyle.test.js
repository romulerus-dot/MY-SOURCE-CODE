'use strict';
// LifeStyle, étape 1 (src/world/lifestyle.js) : l'argent, les achats, les jauges et les proches, sans IA.

const test = require('node:test');
const assert = require('node:assert');
const L = require('../src/world/lifestyle');
const { CATALOG, itemById, TIERS } = require('../src/world/lifestyleCatalog');
const { influenceScore } = require('../src/world/influence');

const fixture = (date, { played = true, starter = true, rating = 6.5, score = [1, 0], venue = 'domicile' } = {}) => ({
  id: `${date}|1|2|81`, date, competition: 'Ligue 2 BKT', home: 'A', away: 'B', venue, played, ...(played ? { score, me: { starter, minutes: 90, rating, goals: 0, assists: 0 } } : {}),
});
function snap(gameDate = '2026-10-01', extra = {}) {
  return {
    gameDate,
    player: { id: 99, name: 'Test Durand', nationality: 'France', salary: 365000, careerStart: '2025-10-01', history: { joinedClub: '2025-07-01', firstClub: 'FC Test' }, profile: { unavailableDays: 0, formArrowLevel: 2 } },
    club: { ref: 1, name: 'A' }, league: { id: 81, name: 'Ligue 2 BKT' },
    fixtures: [fixture('2026-09-01'), fixture('2026-09-08'), fixture('2026-09-15'), fixture('2026-09-22'), fixture('2026-09-29'), fixture('2026-10-04', { played: false })],
    stats: { total: { apps: 5, starts: 5, minutes: 450, goals: 1, assists: 1, avgRating: 6.5 } },
    ...extra,
  };
}
const career = (s = snap()) => ({ careerId: 'c1', snapshot: s });

test('le départ : argent mis de côté depuis ses débuts, jauges à leur cible, famille à son nom', () => {
  const state = career();
  assert.deepStrictEqual(L.lifestyleTick(state, state.snapshot), { started: true });
  const ls = state.lifestyle;
  // 1 an de carrière : 365 000 × (0,15 + 0,35) = 182 500, arrondi au millier.
  assert.strictEqual(ls.cash, 183000);
  const t = L.lifeTargets(state, state.snapshot);
  for (const g of L.GAUGES) assert.strictEqual(ls.gauges[g], t[g].value);
  assert.deepStrictEqual(ls.relatives.map((r) => r.role).filter((r) => r !== 'brother' && r !== 'sister'), ['mother', 'father', 'friend']);
  for (const r of ls.relatives.filter((x) => x.role !== 'friend')) assert.match(r.name, / Durand$/);
  // Toujours les mêmes proches pour la même carrière.
  const again = career();
  L.lifestyleTick(again, again.snapshot);
  assert.deepStrictEqual(again.lifestyle.relatives, ls.relatives);
});

test('sans date de début connue, un matelas de départ seulement', () => {
  const s = snap('2026-10-01');
  s.player.careerStart = null; s.player.history = {};
  assert.strictEqual(L.startingCash(s), 55000);
  s.player.salary = 0;
  assert.strictEqual(L.startingCash(s), 10000);
});

test('le salaire et le loyer se comptent au jour de jeu, sans payer deux fois', () => {
  const state = career();
  L.lifestyleTick(state, state.snapshot);
  const cash0 = state.lifestyle.cash;
  const r = L.lifestyleTick(state, snap('2026-10-11'));
  assert.strictEqual(r.days, 10);
  assert.strictEqual(r.income, 10000);               // 365 000 / 365 × 10
  const rent = L.upkeepOf(state.lifestyle, 365000).total;
  assert.strictEqual(rent, 21900);                   // 6 % du salaire
  assert.strictEqual(r.spent, 600);                  // 21 900 / 365 × 10
  assert.strictEqual(state.lifestyle.cash, cash0 + 10000 - 600);
  // Même jour : rien. Une sauvegarde plus ancienne : rien, et rien de payé deux fois après.
  assert.strictEqual(L.lifestyleTick(state, snap('2026-10-11')).days, 0);
  assert.strictEqual(L.lifestyleTick(state, snap('2026-10-05')).days, -6);
  assert.strictEqual(L.lifestyleTick(state, snap('2026-10-12')).days, 1);
  assert.strictEqual(state.lifestyle.cash, cash0 + 10000 - 600 + 1000 - 60);
});

test('les contrats d’équipementier : la somme par saison au prorata, puis chaque prime', () => {
  const state = career();
  L.lifestyleTick(state, state.snapshot);
  state.sponsor = { deal: { id: 'd1', brand: 'Puma', fee: 36500, bonus: 1000, since: '2026-10-05', until: '2028-06-30', contributions: 0 }, history: [] };
  const cash0 = state.lifestyle.cash;
  L.lifestyleTick(state, snap('2026-10-15'));        // 10 jours sous contrat sur 14
  const kinds = state.lifestyle.ledger.filter((e) => e.on === '2026-10-15').map((e) => [e.kind, e.amount]);
  assert.deepStrictEqual(kinds.find(([k]) => k === 'sponsor'), ['sponsor', 1000]);
  state.sponsor.deal.contributions = 3;
  L.lifestyleTick(state, snap('2026-10-15'));
  assert.ok(state.lifestyle.ledger.some((e) => e.kind === 'bonus' && e.amount === 3000 && e.count === 3));
  L.lifestyleTick(state, snap('2026-10-15'));
  assert.strictEqual(state.lifestyle.ledger.filter((e) => e.kind === 'bonus').length, 1);
  assert.ok(state.lifestyle.cash > cash0);
});

test('un contrat signé avant LifeStyle ne repaie pas ses anciennes primes', () => {
  const state = career();
  state.sponsor = { deal: { id: 'd0', brand: 'Nike', fee: 0, bonus: 500, since: '2026-01-01', until: '2027-06-30', contributions: 8 }, history: [] };
  L.lifestyleTick(state, state.snapshot);
  L.lifestyleTick(state, snap('2026-10-02'));
  assert.ok(!state.lifestyle.ledger.some((e) => e.kind === 'bonus'));
});

test('en pause : rien ne court et rien n’est rattrapé', () => {
  const state = career();
  L.lifestyleTick(state, state.snapshot);
  const cash0 = state.lifestyle.cash;
  assert.strictEqual(L.lifestyleTick(state, snap('2026-11-01'), { enabled: false }), null);
  assert.ok(state.lifestyle.paused);
  assert.strictEqual(L.lifeInfluence(state), 0);
  assert.throws(() => L.buyItem(state, 'w-tudor'), /en pause/);
  assert.strictEqual(L.lifestyleTick(state, snap('2026-11-02')).days, 1);
  assert.strictEqual(state.lifestyle.cash, cash0 + 1000 - 60);
});

test('acheter : gamme, argent, vacances, cadeaux ; le logement acheté met fin au loyer', () => {
  const state = career();
  L.lifestyleTick(state, state.snapshot);
  const ls = state.lifestyle;
  assert.throws(() => L.buyItem(state, 'nope'), /n’existe pas/);
  assert.throws(() => L.buyItem(state, 'c-911'), /gamme/);                 // 365 000 € : gamme débutant
  assert.throws(() => L.buyItem(state, 't-ibiza'), /trêve/);               // prochain match dans 3 jours
  assert.throws(() => L.buyItem(state, 'g-dinner'), /à qui/);
  assert.throws(() => L.buyItem(state, 'g-dinner', { relativeId: 'nobody' }), /à qui/);
  const moral0 = ls.gauges.moral;
  L.buyItem(state, 'c-golf');
  assert.strictEqual(ls.gauges.moral, moral0 + itemById('c-golf').boost);
  assert.strictEqual(ls.owned.length, 1);
  assert.strictEqual(ls.cash, 183000 - 49000);
  const mother = ls.relatives.find((r) => r.role === 'mother'), rel0 = mother.relation;
  L.buyItem(state, 'g-dinner', { relativeId: 'mother' });
  assert.strictEqual(mother.relation, rel0 + 4);
  assert.strictEqual(ls.bought.length, 1);
  assert.throws(() => L.buyItem(state, 'h-house'), /assez d’argent/);
  ls.cash = 400000;
  L.buyItem(state, 'h-apt');
  assert.throws(() => L.buyItem(state, 'h-apt'), /déjà/);
  assert.ok(!L.upkeepOf(ls, 365000).lines.some((l) => l.item === 'rent'));
  // Revendre : 95 % pour un logement, 60 % pour une voiture ; le loyer revient sans logement.
  const flat = ls.owned.find((o) => o.item === 'h-apt');
  const cash1 = ls.cash;
  L.sellItem(state, flat.id);
  assert.strictEqual(ls.cash, cash1 + 304000);
  assert.ok(L.upkeepOf(ls, 365000).lines.some((l) => l.item === 'rent'));
  assert.throws(() => L.sellItem(state, flat.id), /ne possèdes plus/);
});

test('les vacances s’ouvrent quand le prochain match est à 10 jours ou plus', () => {
  const state = career(snap('2026-10-01', { fixtures: [fixture('2026-10-11', { played: false })] }));
  L.lifestyleTick(state, state.snapshot);
  assert.strictEqual(L.nextMatchIn(state.snapshot), 10);
  L.buyItem(state, 't-family');
  state.snapshot = snap('2026-10-05', { fixtures: [fixture('2026-10-11', { played: false })] });
  assert.throws(() => L.buyItem(state, 't-marrakech'), /trêve/);
});

test('les gammes suivent le salaire', () => {
  assert.strictEqual(L.tierOf(0), 'starter');
  assert.strictEqual(L.tierOf(TIERS.rising), 'rising');
  assert.strictEqual(L.tierOf(TIERS.star + 1), 'star');
  for (const x of CATALOG) assert.ok(['starter', 'rising', 'star'].includes(x.tier) && x.price > 0, x.id);
  assert.strictEqual(new Set(CATALOG.map((x) => x.id)).size, CATALOG.length);
});

test('ses écarts font baisser la discipline une seule fois, et le vestiaire s’il visait ses coéquipiers', () => {
  const state = career();
  state.conduct = { stage: 0, incidents: [{ date: '2026-09-01', source: 'kop', level: 3, target: 'coach', quote: 'avant LifeStyle' }] };
  L.lifestyleTick(state, state.snapshot);
  const d0 = state.lifestyle.gauges.discipline, v0 = state.lifestyle.gauges.vestiaire;
  state.conduct.incidents.push({ date: '2026-10-01', source: 'huddle', level: 2, target: 'teammates', quote: 'bande de nuls' });
  L.lifestyleTick(state, state.snapshot);
  assert.strictEqual(state.lifestyle.gauges.discipline, d0 - 8);
  assert.strictEqual(state.lifestyle.gauges.vestiaire, v0 - 6);
  L.lifestyleTick(state, state.snapshot);
  assert.strictEqual(state.lifestyle.gauges.discipline, d0 - 8);
});

test('les jauges reviennent vers leur cible avec le temps', () => {
  const state = career();
  L.lifestyleTick(state, state.snapshot);
  const target = L.lifeTargets(state, state.snapshot).moral.value;
  state.lifestyle.gauges.moral = target + 20;
  L.lifestyleTick(state, snap('2026-10-08'));
  const after = state.lifestyle.gauges.moral;
  assert.ok(after < target + 20 && after > target, `${after}`);
  // Une série de défaites et une blessure tirent la cible du moral vers le bas.
  const bad = snap('2026-10-08', { fixtures: [1, 2, 3, 4, 5].map((i) => fixture(`2026-09-0${i}`, { score: [0, 3], rating: 5.2, starter: false })) });
  bad.player.profile.unavailableDays = 12;
  assert.ok(L.lifeTargets(state, bad).moral.value < target - 20);
});

test('Influence et image : de petits effets, bornés', () => {
  const state = career();
  L.lifestyleTick(state, state.snapshot);
  state.lifestyle.gauges.moral = 100; state.lifestyle.gauges.vestiaire = 100;
  assert.strictEqual(L.lifeInfluence(state), 8);
  state.lifestyle.gauges.moral = 0; state.lifestyle.gauges.vestiaire = 0;
  assert.strictEqual(L.lifeInfluence(state), -8);
  const s = { ...state.snapshot, fixtures: state.snapshot.fixtures.map((f) => ({ ...f })) };
  assert.strictEqual(influenceScore(state, s).parts.life, -8);
  state.lifestyle.cash = 1e6;
  L.buyItem(state, 'd-assoc');
  assert.strictEqual(L.lifeImage(state, '2026-10-01'), 3);
  assert.strictEqual(L.lifeImage(state, '2026-10-31'), 2);
  assert.strictEqual(L.lifeImage(state, '2026-12-15'), 0);
});

test('ses proches : renommer, ajouter ou retirer son ou sa partenaire', () => {
  const state = career();
  L.lifestyleTick(state, state.snapshot);
  L.renameRelative(state, 'mother', '  Awa   Durand ');
  assert.strictEqual(state.lifestyle.relatives.find((r) => r.id === 'mother').name, 'Awa Durand');
  assert.throws(() => L.renameRelative(state, 'mother', 'A'), /deux lettres/);
  assert.throws(() => L.renameRelative(state, 'cousin', 'Paul'), /n’existe pas/);
  L.setPartner(state, { name: 'Sam', gender: 'm' });
  assert.deepStrictEqual(state.lifestyle.relatives.find((r) => r.role === 'partner'), { id: 'partner', role: 'partner', gender: 'm', name: 'Sam', relation: 70 });
  L.setPartner(state, null);
  assert.ok(!state.lifestyle.relatives.some((r) => r.role === 'partner'));
});

test('la vue de la page : tout calculé, rien à refaire dans l’interface', () => {
  const state = career();
  assert.deepStrictEqual(L.lifestyleView(state, {}), { ready: false, enabled: true });
  L.lifestyleTick(state, state.snapshot);
  const v = L.lifestyleView(state, { lifestylePace: 'intense' });
  assert.strictEqual(v.ready, true);
  assert.strictEqual(v.pace, 'intense');
  assert.strictEqual(v.home, 'rent');
  assert.strictEqual(v.catalog.find((x) => x.id === 'c-911').blocked, 'tier');
  assert.strictEqual(v.catalog.find((x) => x.id === 't-ibiza').blocked, 'window');
  assert.strictEqual(v.catalog.find((x) => x.id === 'w-tudor').blocked, null);
  assert.strictEqual(v.catalog.find((x) => x.id === 'c-golf').name, 'Volkswagen Golf GTI');
  assert.strictEqual(v.firstClub, 'FC Test');
});

test('Bilan de Fortune : un total par poste, sans la somme de départ, depuis la plus vieille ligne', () => {
  const t = L.ledgerTotals([
    { on: '2026-09-07', kind: 'start', amount: 64000 },
    { on: '2026-12-26', kind: 'salary', amount: 103701, days: 110 },
    { on: '2026-12-26', kind: 'upkeep', amount: -6208, days: 110 },
    { on: '2027-01-02', kind: 'sponsor', amount: 5000, brand: 'Puma', days: 5 },
    { on: '2027-01-02', kind: 'bonus', amount: 2000, brand: 'Puma', count: 2 },
    { on: '2027-01-03', kind: 'buy', amount: -650, item: 'w-tissot' },
    { on: '2027-01-04', kind: 'buy', amount: -300, item: 'g-dinner' },
    { on: '2027-01-05', kind: 'sell', amount: 200, item: 'w-tissot' },
    { on: '2027-01-05', kind: 'close', amount: 0, item: 'g-dinner' },
    { on: '2027-04-25', kind: 'event', amount: -20200, note: 'Investissement' },
    { on: '2027-04-26', kind: 'event', amount: 1500, note: 'Publicité' },
    { on: '2027-04-25', kind: 'salary', amount: 67484, days: 61 },
  ]);
  assert.strictEqual(t.since, '2026-09-07');
  const by = Object.fromEntries(t.lines.map((l) => [l.brand ? `${l.kind}:${l.brand}` : l.kind, l.amount]));
  assert.deepStrictEqual(by, { salary: 171185, upkeep: -6208, 'sponsor:Puma': 5000, 'bonus:Puma': 2000, buy: -950, sell: 200, event: -18700 });
  assert.deepStrictEqual(L.ledgerTotals([]), { since: null, lines: [] });
});
