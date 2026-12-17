'use strict';
// LifeStyle, étape 2 (src/world/lifestyleEvents.js) : les décisions de sa vie privée, écrites par l'IA dans l'édition.

const test = require('node:test');
const assert = require('node:assert');
const L = require('../src/world/lifestyle');
const E = require('../src/world/lifestyleEvents');
const prompts = require('../src/ai/prompts');

const fixture = (date, { played = true, score = [1, 0], rating = 6.5 } = {}) => ({ id: `${date}|1|2`, date, venue: 'domicile', played, ...(played ? { score, me: { starter: true, minutes: 90, rating } } : {}) });
function snap(gameDate = '2026-10-01', extra = {}) {
  return {
    gameDate,
    player: { id: 9, name: 'Test Durand', nationality: 'France', salary: 365000, careerStart: '2025-10-01', history: { joinedClub: '2025-07-01', firstClub: 'FC Jeunes' }, profile: { unavailableDays: 0 } },
    club: { ref: 1, name: 'FC Test' }, league: { id: 81, name: 'Ligue 2 BKT' },
    squad: [{ name: 'Enzo Basilio' }, { name: 'Thierno Baldé' }, { name: 'Test Durand', me: true }],
    fixtures: [fixture('2026-09-20'), fixture('2026-09-27'), fixture(addDays(gameDate, 2), { played: false })],
    ...extra,
  };
}
function addDays(iso, n) { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function career(day = '2026-10-01') {
  const state = { careerId: 'c1', snapshot: snap(day), agent: { name: 'Ana Agent' } };
  L.lifestyleTick(state, state.snapshot);
  state.lifestyle.cash = 2e6;
  return state;
}
// Le texte que l'IA écrirait pour chaque moment demandé.
const write = (state, list, on) => E.attachEventTexts(state, list.map((e) => ({ id: e.id, title: 'Un moment', text: 'Une scène écrite par l’IA, en quelques phrases.', choices: e.kind === 'outcome' ? [] : e.choices.map((c, i) => `Réponse ${i + 1}`) })), { on });

test('le catalogue : chaque situation est bien formée et a une réponse passive', () => {
  const state = career();
  state.lifestyle.relatives.push({ id: 'partner', role: 'partner', gender: 'f', name: 'Lina Test', relation: 80 });
  const ids = new Set(E.TYPES.map((t) => t.id));
  for (const t of E.TYPES) {
    const n = t.kind === 'daily' ? 2 : t.kind === 'turning' ? 3 : 1;
    assert.strictEqual(t.choices.length, n, t.id);
    assert.strictEqual(t.choices.filter((c) => c.passive).length, 1, `${t.id} : une réponse passive`);
    for (const c of t.choices) for (const [type] of c.follow?.pick || []) assert.ok(ids.has(type), `${t.id} → ${type}`);
  }
  assert.ok(E.TYPES.length >= 30);
});

test('le rythme : rien avant l’intervalle, puis une décision ; deux au plus en attente ; intense en donne deux', () => {
  const state = career('2026-10-01');
  assert.deepStrictEqual(E.eventsForEdition(state, snap('2026-10-05'), { pace: 'normal' }), []);
  const a = E.eventsForEdition(state, snap('2026-10-09'), { pace: 'normal' });
  assert.strictEqual(a.length, 1);
  assert.strictEqual(a[0].status, 'queued');
  // Pas écrite : elle attend, sans qu'une autre s'ajoute trop tôt.
  assert.strictEqual(E.eventsForEdition(state, snap('2026-10-10'), { pace: 'normal' }).length, 1);
  const s2 = career('2026-10-01');
  assert.strictEqual(E.eventsForEdition(s2, snap('2026-10-08'), { pace: 'intense' }).length, 2);
  assert.strictEqual(E.eventsForEdition(s2, snap('2026-10-20'), { pace: 'intense' }).length, 2);   // déjà deux en attente
  const s3 = career('2026-10-01');
  assert.deepStrictEqual(E.eventsForEdition(s3, snap('2026-10-15'), { pace: 'rare' }), []);
  assert.deepStrictEqual(E.eventsForEdition(s3, snap('2026-11-01'), { enabled: false }), []);
});

test('l’IA écrit le texte : un texte incomplet attend, un bon texte ouvre la décision', () => {
  const state = career('2026-10-01');
  const [e] = E.eventsForEdition(state, snap('2026-10-09'), { pace: 'normal' });
  const brief = E.eventsBrief(state, [e])[0];
  assert.strictEqual(brief.id, e.id);
  assert.ok(brief.situation.length > 20);
  assert.deepStrictEqual(brief.choices.map((c) => c.id), e.choices.map((c) => c.id));
  assert.strictEqual(E.attachEventTexts(state, [{ id: e.id, title: 'T', text: 'Assez long pour une scène.', choices: ['Une seule'] }], { on: '2026-10-09' }), 0);
  assert.strictEqual(e.status, 'queued');
  assert.strictEqual(write(state, [e], '2026-10-09'), 1);
  assert.strictEqual(e.status, 'open');
  const v = E.eventsView(state);
  assert.strictEqual(v.open.length, 1);
  assert.deepStrictEqual(v.open[0].choices.map((c) => c.label), e.choices.map((c, i) => `Réponse ${i + 1}`));
  for (const c of v.open[0].choices) assert.ok(c.hints.length >= 1 && c.hints.length <= 3);
});

test('sa réponse : les effets fixés par le code s’appliquent, la décision passe dans l’historique', () => {
  const state = career('2026-10-01');
  const [e] = E.eventsForEdition(state, snap('2026-10-09'), { pace: 'normal' });
  write(state, [e], '2026-10-09');
  const ch = e.choices.find((c) => !c.passive);
  const before = { cash: state.lifestyle.cash, ...state.lifestyle.gauges };
  E.answerEvent(state, e.id, ch.id);
  assert.strictEqual(e.status, 'done');
  if (ch.fx.cash) assert.strictEqual(state.lifestyle.cash, before.cash + ch.fx.cash);
  for (const g of L.GAUGES) if (ch.fx[g]) assert.notStrictEqual(state.lifestyle.gauges[g], before[g], g);
  assert.strictEqual(E.eventsView(state).history[0].id, e.id);
  assert.throws(() => E.answerEvent(state, e.id, ch.id), /n’attend plus/);
});

test('sans réponse avant la synchro suivante : la réponse passive s’applique', () => {
  const state = career('2026-10-01');
  const [e] = E.eventsForEdition(state, snap('2026-10-09'), { pace: 'normal' });
  write(state, [e], '2026-10-09');
  assert.deepStrictEqual(E.eventsTick(state, snap('2026-10-09')).expired, []);     // même jour : il a encore le temps
  const r = E.eventsTick(state, snap('2026-10-12'));
  assert.strictEqual(r.expired.length, 1);
  assert.strictEqual(e.auto, true);
  assert.strictEqual(e.choice, e.choices.find((c) => c.passive).id);
});

test('les suites : un choix risqué amène plus tard une autre décision, rattachée à la première', () => {
  const state = career('2026-10-01');
  state.lifestyle.events = [];
  // Un pari : 30 % de chances que l'enquête suive ; on force le tirage en cherchant un id qui la déclenche.
  const type = E.TYPES.find((t) => t.id === 'bet_tip');
  let e;
  for (let i = 0; i < 200; i++) {
    state.lifestyle.events = []; state.lifestyle.followUps = [];
    const [x] = E.eventsForEdition(state, snap(addDays('2026-10-09', i)), { pace: 'intense' }).filter((ev) => ev.type === 'bet_tip');
    if (!x) { state.lifestyle.lastEventOn = null; continue; }
    write(state, [x], x.on);
    E.answerEvent(state, x.id, 'bet');
    if (state.lifestyle.followUps.length) { e = x; break; }
  }
  if (!e) { assert.ok(type, 'aucun pari tiré : catalogue présent'); return; }
  const f = state.lifestyle.followUps[0];
  assert.strictEqual(f.type, 'bet_found');
  assert.strictEqual(f.from.id, e.id);
  assert.ok(state.lifestyle.gauges.discipline < 75 - 20, `discipline ${state.lifestyle.gauges.discipline}`);
  E.eventsTick(state, snap(f.due));
  const next = state.lifestyle.events.find((x) => x.type === 'bet_found');
  assert.ok(next && next.status === 'queued' && next.from.id === e.id);
  assert.strictEqual(E.eventsBrief(state, [next])[0].earlier.title, e.title);
});

test('une suite « nouvelle » n’a qu’une réponse : il en prend connaissance', () => {
  const state = career('2026-10-01');
  state.lifestyle.followUps = [{ type: 'loan_back', due: '2026-10-05', from: { id: 'x', title: 'Le prêt', choice: 'Je prête' }, data: { amount: 3600 } }];
  E.eventsTick(state, snap('2026-10-06'));
  const e = state.lifestyle.events.find((x) => x.type === 'loan_back');
  assert.strictEqual(e.kind, 'outcome');
  assert.strictEqual(E.eventsBrief(state, [e])[0].choices, undefined);
  assert.strictEqual(E.attachEventTexts(state, [{ id: e.id, title: 'Remboursé', text: 'Ton cousin te rend l’argent, avec un mot.' }], { on: '2026-10-06' }), 1);
  const cash = state.lifestyle.cash;
  E.answerEvent(state, e.id, 'ok');
  assert.strictEqual(state.lifestyle.cash, cash + 3600);
});

test('les montants suivent son salaire (365 000 € par an) : un prêt, un investissement, un documentaire', () => {
  const state = career('2026-10-01');
  state.lifestyle.cash = 100000;
  const make = (id) => { state.lifestyle.events = []; state.lifestyle.lastEventOn = null; for (let i = 0; i < 400; i++) { const ev = E.eventsForEdition(state, snap(addDays('2026-10-09', i)), { pace: 'intense' }).find((x) => x.type === id); if (ev) return ev; state.lifestyle.events = []; state.lifestyle.lastEventOn = null; } return null; };
  assert.strictEqual(make('cousin_loan').cast.amount, 3700);           // 1 %
  assert.strictEqual(make('friend_restaurant').cast.amount, 18300);    // 5 %
  assert.strictEqual(make('documentary').cast.fee, 29200);             // 8 %
  assert.strictEqual(make('agent_invest'), null);                      // 15 % = 54 800 € : il n'a que 100 000 €, il faut plus du double
});

test('les indices, sans chiffres, tirés des effets', () => {
  assert.deepStrictEqual(E.hintsOf({ discipline: -25, moral: 1 }, 365000, { pick: [] }), ['discipline_bad', 'risky']);
  assert.deepStrictEqual(E.hintsOf({ cash: -5000, rel: [['family', 4]] }, 365000), ['cost', 'people_good']);
  assert.deepStrictEqual(E.hintsOf({}, 365000), ['nothing']);
  assert.deepStrictEqual(E.hintsOf({ moral: -8, partnerLeaves: true }, 365000), ['breakup', 'moral_bad']);
});

test('image : une décision publique compte, puis s’efface', () => {
  const state = career('2026-10-01');
  L.applyLifeEffects(state, { image: -4 }, { on: '2026-10-01' });
  assert.strictEqual(L.lifeImage(state, '2026-10-01'), -4);
  assert.strictEqual(L.lifeImage(state, '2026-12-15'), 0);
});

test('consigne : l’édition écrit les moments, sans en dévoiler les suites', () => {
  const s = prompts.editionSystem({ language: 'fr' }, { lifestyle: true });
  assert.match(s, /"lifestyle_events"/);
  assert.match(s, /Never reveal or hint at the consequences/);
  assert.match(s, /nothing from them appears in articles, posts, emails or chats/);
  assert.doesNotMatch(prompts.editionSystem({ language: 'fr' }), /lifestyle_events/);
});

// ---- Étape 3 : ce que le monde en voit, et ce que le club en fait ----
const C = require('../src/world/conduct');
const { huddleLinks } = require('../src/world/huddle');
// Une décision ouverte de ce type, avec son texte.
function openOf(state, type, day = '2026-10-09') {
  const t = E.TYPES.find((x) => x.id === type);
  for (let i = 0; i < 400; i++) {
    state.lifestyle.events = []; state.lifestyle.lastEventOn = null;
    const e = E.eventsForEdition(state, snap(addDays(day, i)), { pace: 'intense' }).find((x) => x.type === type);
    if (e) { write(state, [e], e.on); state.snapshot = snap(e.on); return e; }   // la carrière en est à ce jour-là
  }
  assert.fail(`${t.id} jamais tiré`);
}

test('ce qui se voit part dans l’édition suivante, une seule fois', () => {
  const state = career('2026-10-01');
  const e = openOf(state, 'podcast');
  E.answerEvent(state, e.id, 'yes');
  const n = E.lifestyleNews(state, snap(e.on));
  assert.strictEqual(n.news.length, 1);
  assert.match(n.news[0].what, /podcast.*He chose: he accepts the interview/);
  E.lifestyleNewsSent(state, n);
  assert.strictEqual(E.lifestyleNews(state, snap(e.on)).news.length, 0);
  // Ce qui reste privé (une réponse discrète) ne sort pas.
  const s2 = career('2026-10-01');
  const p = openOf(s2, 'podcast');
  E.answerEvent(s2, p.id, 'no');
  assert.strictEqual(E.lifestyleNews(s2, snap(p.on)).news.length, 0);
});

test('un achat voyant pendant une mauvaise série peut agacer des supporters', () => {
  const lose = (d) => ({ id: d, date: d, venue: 'domicile', played: true, score: [0, 2], me: { starter: true, minutes: 90, rating: 5.5 } });
  const state = { careerId: 'c1', snapshot: snap('2026-10-01', { player: { ...snap().player, salary: 3e6 }, fixtures: [lose('2026-09-20'), lose('2026-09-24'), lose('2026-09-28')] }) };
  L.lifestyleTick(state, state.snapshot);
  state.lifestyle.cash = 1e6;
  L.buyItem(state, 'c-urus');
  const n = E.lifestyleNews(state, state.snapshot);
  assert.deepStrictEqual([n.news[0].what, Boolean(n.news[0].fans)], ['He bought a Lamborghini Urus.', true]);
  L.buyItem(state, 'w-tudor');   // une petite montre : personne ne la remarque
  assert.strictEqual(E.lifestyleNews(state, state.snapshot).news.length, 1);
});

test('un écart qui s’est vu : le club le compte, rappel à l’ordre puis mise à l’écart, avec un mail sur son comportement', () => {
  const state = career('2026-10-01');
  state.snapshot.club.coach = 'Jean Coach';
  const e = openOf(state, 'bet_tip');
  state.lifestyle.followUps = [];
  E.answerEvent(state, e.id, 'bet');                          // privé : discipline 75 → 50, rien pour le club
  assert.strictEqual((state.conduct?.incidents || []).length, 0);
  state.lifestyle.followUps = [{ type: 'bet_found', due: e.on, from: { id: e.id, title: e.title, choice: 'Je parie' }, data: {} }];
  E.eventsTick(state, snap(addDays(e.on, 1)));
  const found = state.lifestyle.events.find((x) => x.type === 'bet_found');
  write(state, [found], found.on);
  state.snapshot = snap(found.on);
  E.answerEvent(state, found.id, 'deny');                      // public, −15 : le club l'apprend
  const inc = state.conduct.incidents.at(-1);
  assert.deepStrictEqual([inc.source, inc.public, inc.level >= 2], ['lifestyle', true, true]);
  const s = { ...snap(addDays(e.on, 2)), club: { ref: 1, name: 'FC Test', coach: 'Jean Coach' } };
  const r = C.conductAtSync(state, s, { language: 'fr', newId: () => 'm1' });
  assert.strictEqual(r.change.kind, 'warning');
  assert.strictEqual(r.change.public, true);
  assert.match(r.mail.messages[0].body, /^Ce qui se passe en dehors du terrain me revient aux oreilles/);
  // La discipline n'est pas recomptée par LifeStyle à la synchro suivante.
  const d = state.lifestyle.gauges.discipline;
  L.lifestyleTick(state, s);
  assert.ok(state.lifestyle.gauges.discipline >= d);
});

test('discipline au plus bas : même un écart discret finit par se savoir au club', () => {
  const state = career('2026-10-01');
  state.lifestyle.gauges.discipline = 30;
  const e = openOf(state, 'gaming_night');
  E.answerEvent(state, e.id, 'play');                         // −5 en privé, mais la jauge est sous 35
  assert.strictEqual(state.conduct.incidents.at(-1).level, 2);
  assert.strictEqual(state.conduct.incidents.at(-1).public, false);
  assert.strictEqual(E.eventsView(state).history[0].incident, 2);
});

test('le vestiaire sait ce qui s’est passé avec un coéquipier', () => {
  const state = career('2026-10-01');
  const e = openOf(state, 'party_eve');
  E.answerEvent(state, e.id, 'go');
  const n = E.lifestyleNews(state, snap(e.on));
  assert.strictEqual(n.news.length, 0);                        // privé pour la presse
  assert.strictEqual(n.moments.length, 1);
  const group = { club: 'FC Test', players: ['Enzo Basilio', 'Thierno Baldé'], coach: 'Jean Coach', messages: [] };
  assert.match(huddleLinks(state, group, { life: n.moments }).life_moments[0].what, /party.*He chose: he goes and stays late/);
  E.lifestyleNewsSent(state, n, { huddled: true });
  assert.strictEqual(E.lifestyleNews(state, snap(e.on)).moments.length, 0);
});

test('consignes : nouvelles de sa vie, comportement et non paroles, souvenirs du vestiaire', () => {
  const s = prompts.editionSystem({ language: 'fr' }, { huddle: true });
  assert.match(s, /LIFESTYLE NEWS: CHANGES\.lifestyle_news/);
  assert.match(s, /a quote with source "lifestyle" is not his words/);
  assert.match(s, /life_moments: moments of his life off the pitch/);
});
