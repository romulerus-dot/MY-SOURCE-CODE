'use strict';
// LifeStyle, ses choix du 2026-12-15 : les placements et la courbe de sa fortune (src/world/lifestyleInvest.js),
// l'histoire d'amour (src/world/lifestyleLove.js), le bilan de fin de saison (src/world/lifestyleSeasons.js).

const test = require('node:test');
const assert = require('node:assert');
const L = require('../src/world/lifestyle');
const E = require('../src/world/lifestyleEvents');
const I = require('../src/world/lifestyleInvest');
const Love = require('../src/world/lifestyleLove');
const S = require('../src/world/lifestyleSeasons');
const prompts = require('../src/ai/prompts');

function addDays(iso, n) { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function snap(gameDate = '2026-10-01', extra = {}) {
  return {
    gameDate, season: '2026-2027',
    player: { id: 9, name: 'Test Durand', nationality: 'France', age: 23, salary: 365000, careerStart: '2025-10-01', history: { joinedClub: '2025-07-01', firstClub: 'FC Jeunes' }, profile: { unavailableDays: 0 } },
    club: { ref: 1, name: 'FC Test' }, league: { id: 81, name: 'Ligue 2 BKT' },
    squad: [{ name: 'Enzo Basilio' }, { name: 'Test Durand', me: true }],
    fixtures: [{ id: 'f1', date: addDays(gameDate, 20), venue: 'domicile', played: false }],
    ...extra,
  };
}
function career(day = '2026-10-01', id = 'c1') {
  const state = { careerId: id, snapshot: snap(day) };
  L.lifestyleTick(state, state.snapshot);
  state.lifestyle.cash = 500000;
  return state;
}
// Avance le jeu de n jours : la synchro LifeStyle, puis les décisions.
function advance(state, n, extra = {}) {
  state.snapshot = snap(addDays(state.snapshot.gameDate, n), extra);
  L.lifestyleTick(state, state.snapshot);
  return E.eventsTick(state, state.snapshot, { changes: { firstSync: false } });
}
const write = (state, list) => E.attachEventTexts(state, list.map((e) => ({ id: e.id, title: 'Un moment', text: 'Une scène écrite par l’IA, en quelques phrases.', choices: e.kind === 'outcome' ? [] : e.choices.map((c) => `Choix ${c.id}`) })), { on: state.snapshot.gameDate });
// Ouvre l'étape d'histoire d'amour en attente et y répond.
function answerLove(state, type, choice) {
  const list = E.eventsForEdition(state, state.snapshot, {});
  const e = list.find((x) => x.type === type);
  assert.ok(e, `${type} attendu, eu : ${list.map((x) => x.type).join(', ') || 'rien'}`);
  write(state, [e]);
  E.answerEvent(state, e.id, choice);
  return e;
}

// ---------- Placements ----------
test('livret : 2 % par an, retrait d’une partie, le bilan compte le gain et pas l’argent placé', () => {
  const state = career();
  I.invest(state, 'savings', 10000);
  const ls = state.lifestyle;
  assert.strictEqual(ls.cash, 490000);
  assert.strictEqual(ls.ledger.at(-1).kind, 'placement');
  advance(state, 365);
  const p = ls.placements[0];
  assert.ok(Math.abs(p.value - 10200) <= 2, `valeur ${p.value}`);
  I.invest(state, 'savings', 1000);
  assert.strictEqual(ls.placements.length, 1, 'le livret se remplit, un seul');
  I.withdraw(state, p.id, 5000);
  assert.ok(ls.placements[0].value > 6000 && ls.placements[0].value < 6300);
  const totals = L.ledgerTotals(ls.ledger).lines.map((l) => l.kind);
  assert.ok(!totals.includes('placement') && totals.includes('placement_gain'), totals.join(','));
  assert.throws(() => I.invest(state, 'savings', 200), /au moins 500/);
  assert.throws(() => I.invest(state, 'savings', 9e9), /pas assez/);
});

test('immobilier : 4 % de loyers versés, valeur qui bouge chaque mois, 6 % de frais à la revente', () => {
  const state = career();
  assert.throws(() => I.invest(state, 'property', 20000), /au moins 40/);
  I.invest(state, 'property', 100000);
  const ls = state.lifestyle, p = ls.placements[0];
  advance(state, 182);
  const rent = ls.ledger.filter((e) => e.kind === 'placement_in').reduce((n, e) => n + e.amount, 0);
  assert.ok(rent > 1800 && rent < 2200, `loyers ${rent}`);
  assert.notStrictEqual(p.value, 100000, 'la valeur a bougé');
  const before = ls.cash, value = p.value;
  I.withdraw(state, p.id);
  assert.strictEqual(ls.cash - before, Math.round((value * 0.94) / 100) * 100);
  assert.strictEqual(ls.placements.length, 0);
  assert.strictEqual(ls.placementsClosed.at(-1).result, 'withdrawn');
});

test('fonds en bourse : un tirage reproductible par mois, en moyenne autour de 6 % par an', () => {
  const run = (id) => { const st = career('2026-10-01', id); I.invest(st, 'fund', 10000); const p = st.lifestyle.placements[0]; p.id = 'fixe'; advance(st, 365); return p.value; };
  assert.strictEqual(run('a1'), run('a1'), 'même carrière, même placement : même résultat');
  let sum = 0;
  const n = 160, seen = new Set();
  for (let i = 0; i < n; i++) { const v = run(`m${i}`); seen.add(v); sum += v / 10000 - 1; }
  const mean = sum / n;
  assert.ok(seen.size > n * 0.9, 'des résultats différents');
  assert.ok(mean > 0.02 && mean < 0.1, `moyenne ${mean}`);
});

test('affaire d’un proche : la mise, le terme, le résultat dans Décisions, la relation qui suit ; départ anticipé à 60 %', () => {
  const state = career();
  const ls = state.lifestyle;
  ls.relatives = ls.relatives.filter((r) => r.role !== 'friend');
  ls.relatives.push({ id: 'friend', role: 'friend', gender: 'm', name: 'Karim Test', relation: 60 });
  assert.throws(() => I.invest(state, 'business', 10000, { relativeId: 'mother' }), /ami, ton frère ou ta sœur/);
  I.invest(state, 'business', 20000, { relativeId: 'friend' });
  assert.throws(() => I.invest(state, 'business', 10000, { relativeId: 'friend' }), /déjà une affaire/);
  const p = ls.placements[0], friend = () => ls.relatives.find((r) => r.id === 'friend');
  assert.strictEqual(friend().relation, 65);
  const days = L.daysBetween(p.on, p.due);
  assert.ok(days >= 180 && days <= 420, `terme ${days}`);
  assert.ok(I.PROJECT_EN[p.project]);
  const cash0 = ls.cash;
  advance(state, days + 1);
  const closed = ls.placementsClosed.at(-1);
  const mult = { double: 2, good: 1.3, even: 1, lost: 0 }[closed.result];
  assert.ok(mult !== undefined, closed.result);
  assert.strictEqual(closed.out, Math.round((20000 * mult) / 100) * 100);
  assert.ok(ls.cash - cash0 >= closed.out, 'l’argent est versé (et le salaire)');
  const news = ls.events.find((e) => e.type === 'venture_result');
  assert.ok(news && news.kind === 'outcome' && /Karim Test/.test(news.brief), news?.brief);
  // Départ anticipé.
  I.invest(state, 'business', 10000, { relativeId: 'friend' });
  const rel = friend().relation, back = ls.cash;
  I.withdraw(state, ls.placements[0].id);
  assert.strictEqual(ls.cash - back, 6000);
  assert.ok(Math.abs(friend().relation - (rel - 6)) < 0.01, `relation ${friend().relation}`);
});

test('la courbe : reconstituée depuis le registre, un point par jour, fortune = argent + placements + biens', () => {
  const state = career();
  const ls = state.lifestyle;
  ls.relatives = ls.relatives.filter((r) => !I.BUSINESS_ROLES.includes(r.role));
  advance(state, 30);
  advance(state, 30);
  const w = I.backfillWorth(ls);
  assert.strictEqual(w.at(-1).cash, ls.cash, 'le dernier point est l’argent d’aujourd’hui');
  assert.ok(w.length >= 2 && w[0].on <= w.at(-1).on);
  I.invest(state, 'savings', 50000);
  I.invest(state, 'fund', 20000);
  const v = I.investView(state);
  const last = v.worth.at(-1);
  assert.strictEqual(last.placed, 70000);
  assert.strictEqual(last.total, last.cash + last.placed + last.assets);
  assert.strictEqual(new Set(ls.worth.map((x) => x.on)).size, ls.worth.length, 'un point par jour');
  assert.ok(v.kinds.find((k) => k.id === 'business').blocked === 'nobody', 'personne pour une affaire');
});

// ---------- L'histoire d'amour ----------
test('la rencontre : une femme et un homme inventés, au choix ; jamais tirée au sort', () => {
  const state = career();
  const ls = state.lifestyle;
  assert.ok(E.TYPES.filter((t) => t.love).every((t) => t.choices.filter((c) => c.passive).length === 1));
  advance(state, 1);
  assert.strictEqual(ls.love.stage, 'single');
  const wait = L.daysBetween(state.snapshot.gameDate, ls.love.next);
  assert.ok(wait >= 18 && wait <= 80, `attente ${wait}`);
  const ev = advance(state, wait + 1);
  assert.deepStrictEqual(ev.love.map((m) => m.type), ['love_meet']);
  const { a, b } = ev.love[0].data;
  assert.strictEqual(a.gender, 'f');
  assert.strictEqual(b.gender, 'm');
  assert.notStrictEqual(a.job, b.job);
  const e = answerLove(state, 'love_meet', 'b');
  assert.ok(e.love && e.choices[1].what.includes(b.name));
  const brief = E.eventsBrief(state, [e])[0];
  assert.ok(/love life/.test(brief.kind) && brief.people.length === 2, JSON.stringify(brief));
  const partner = ls.relatives.find((r) => r.role === 'partner');
  assert.strictEqual(partner.name, b.name);
  assert.strictEqual(partner.gender, 'm');
  assert.strictEqual(ls.love.stage, 'met');
  // Laisser passer : la rencontre suivante plus tard.
  const other = career('2026-10-01', 'c2');
  advance(other, 1);
  advance(other, 90);
  answerLove(other, 'love_meet', 'pass');
  assert.strictEqual(other.lifestyle.love.stage, 'single');
  assert.ok(L.daysBetween(other.snapshot.gameDate, other.lifestyle.love.next) >= 60);
});

test('les étapes : premier rendez-vous, couple officiel (public ou non), emménager, fiançailles, mariage', () => {
  const state = career();
  const ls = state.lifestyle;
  advance(state, 1);
  advance(state, 90);
  answerLove(state, 'love_meet', 'a');
  advance(state, 8);
  answerLove(state, 'love_first_date', 'dinner');
  assert.strictEqual(ls.love.stage, 'dating');
  advance(state, 31);
  answerLove(state, 'love_official', 'private');
  assert.strictEqual(ls.love.stage, 'couple');
  assert.strictEqual(Love.loveFacts(state), undefined, 'gardé discret : la presse ne sait rien');
  advance(state, 91);
  answerLove(state, 'partner_move_in', 'yes');
  assert.strictEqual(ls.love.stage, 'living');
  advance(state, 241);
  answerLove(state, 'love_proposal', 'simple');
  assert.strictEqual(ls.love.stage, 'engaged');
  const facts = Love.loveFacts(state);
  assert.strictEqual(facts.status, 'engaged');
  assert.strictEqual(facts.partner, ls.relatives.find((r) => r.role === 'partner').name);
  advance(state, 121);
  answerLove(state, 'love_wedding', 'small');
  assert.strictEqual(ls.love.stage, 'married');
  assert.deepStrictEqual(ls.love.history.map((h) => h.stage), ['met', 'dating', 'couple', 'living', 'engaged', 'married']);
  assert.strictEqual(Love.loveView(state).stage, 'married');
  assert.ok(/47\. Love life/.test(prompts.CORE_RULES || prompts.editionSystem({})), 'consigne de l’IA');
});

test('un ou une partenaire ajouté à la main commence à « en couple » ; retiré, l’histoire s’arrête', () => {
  const state = career();
  advance(state, 1);
  L.setPartner(state, { name: 'Lina Test', gender: 'f' });
  assert.strictEqual(state.lifestyle.love.stage, 'couple');
  L.setPartner(state, { name: 'Lina Nouveau', gender: 'f' });
  assert.strictEqual(state.lifestyle.love.stage, 'couple', 'renommée : la même histoire');
  L.setPartner(state, null);
  assert.strictEqual(state.lifestyle.love.stage, 'single');
  assert.ok(state.lifestyle.love.history.at(-1).manual);
});

test('une relation au plus bas : la crise, puis la rupture', () => {
  const state = career();
  advance(state, 1);
  L.setPartner(state, { name: 'Lina Test', gender: 'f' });
  const ls = state.lifestyle, partner = () => ls.relatives.find((r) => r.role === 'partner');
  partner().relation = 20;
  const ev = advance(state, 1);
  assert.deepStrictEqual(ev.love.map((m) => m.type), ['love_crisis']);
  answerLove(state, 'love_crisis', 'avoid');
  partner().relation = 10;
  const end = advance(state, 1);
  assert.strictEqual(end.breakup, 'Lina Test');
  assert.strictEqual(partner(), undefined);
  assert.strictEqual(ls.love.stage, 'single');
  assert.ok(ls.events.some((e) => e.type === 'love_breakup' && /Lina Test/.test(e.brief)));
  assert.ok(L.daysBetween(state.snapshot.gameDate, ls.love.next) >= 90);
});

// ---------- Le bilan de saison ----------
test('bilan de saison : fermé à la fin du championnat, l’argent poste par poste, jauges, fortune, proches', () => {
  const state = career();
  const ls = state.lifestyle;
  S.seasonTick(state, state.snapshot, {});
  assert.ok(ls.season && ls.season.label === '2026-2027');
  advance(state, 60);
  S.seasonTick(state, state.snapshot, {});
  I.invest(state, 'savings', 10000);
  advance(state, 60);
  ls.gauges.moral = 20;
  S.seasonTick(state, state.snapshot, {});
  const recap = S.seasonTick(state, state.snapshot, { seasonComplete: true });
  assert.ok(recap, 'bilan prêt');
  assert.strictEqual(recap.label, '2026-2027');
  assert.ok(recap.money.income.some((l) => l.kind === 'salary' && l.amount > 100000));
  assert.ok(!recap.money.spent.some((l) => l.kind === 'placement'), 'placer n’est pas dépenser');
  assert.strictEqual(recap.gauges.low.moral, 20);
  assert.ok(recap.gauges.track.length >= 3);
  assert.ok(recap.worth.from > 0 && recap.worth.to > 0);
  assert.ok(recap.relations.length >= 2 && recap.relations.every((r) => r.from !== null));
  assert.deepStrictEqual(S.seasonsView(state).list.map((x) => x.label), ['2026-2027']);
  // La saison suivante attend son nom, sans fermer un bilan de quelques jours.
  assert.strictEqual(ls.season.label, null);
  state.snapshot = snap(addDays(state.snapshot.gameDate, 30), { season: '2027-2028' });
  assert.strictEqual(S.seasonTick(state, state.snapshot, {}), null);
  assert.strictEqual(ls.season.label, '2027-2028');
});

test('bilan de saison : un changement de saison manqué la ferme quand même ; pas de bilan de quelques jours', () => {
  const state = career();
  S.seasonTick(state, state.snapshot, {});
  state.snapshot = snap(addDays(state.snapshot.gameDate, 5), { season: '2027-2028' });
  assert.strictEqual(S.seasonTick(state, state.snapshot, {}), null, 'cinq jours : rien');
  assert.strictEqual(state.lifestyle.season.label, '2027-2028');
  state.snapshot = snap(addDays(state.snapshot.gameDate, 200), { season: '2028-2029' });
  const recap = S.seasonTick(state, state.snapshot, {});
  assert.strictEqual(recap?.label, '2027-2028');
});
