'use strict';
// LifeStyle, ajouts du 2026-12-08 (ses choix 1, 2 et 4) : le déménagement quand il change de club, les décisions liées
// aux moments de sa carrière, sa vie hors du terrain dans l'adieu et dans La Relève.

const test = require('node:test');
const assert = require('node:assert');
const L = require('../src/world/lifestyle');
const E = require('../src/world/lifestyleEvents');
const R = require('../src/world/retirement');
const { heirSummary, linkHeir } = require('../src/world/heir');

const addDays = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const fixture = (date, played = true) => ({ id: `${date}|1|2`, date, venue: 'domicile', played, ...(played ? { score: [1, 0], me: { starter: true, minutes: 90, rating: 6.5 } } : {}) });
const CLUB = { ref: 1, name: 'FC Test' }, LIGUE2 = { id: 81, name: 'Ligue 2 BKT' };
function snap(gameDate, { club = CLUB, league = LIGUE2 } = {}) {
  return {
    gameDate, club, league,
    player: { id: 9, name: 'Test Durand', nationality: 'France', salary: 365000, careerStart: '2025-10-01', history: { joinedClub: '2025-07-01', firstClub: 'FC Jeunes' }, profile: { unavailableDays: 0 } },
    squad: [{ name: 'Enzo Basilio' }, { name: 'Thierno Baldé' }, { name: 'Test Durand', me: true }],
    fixtures: [fixture('2026-09-20'), fixture('2026-09-27'), fixture(addDays(gameDate, 2), false)],
  };
}
// Une synchro comme dans world.js : l'instantané, l'argent et les jauges, puis les décisions.
function sync(state, s, changes = { firstSync: false }) {
  state.snapshot = s;
  L.lifestyleTick(state, s);
  return E.eventsTick(state, s, { changes });
}
function career(day = '2026-10-01') {
  const state = { careerId: 'c1', agent: { name: 'Ana Agent' } };
  sync(state, snap(day), { firstSync: true });
  state.lifestyle.cash = 2e6;
  sync(state, snap(day)); // LifeStyle retient où il joue
  return state;
}
const write = (state, list, on) => E.attachEventTexts(state, list.map((e) => ({ id: e.id, title: 'Un moment', text: 'Une scène écrite par l’IA, en quelques phrases.', choices: e.kind === 'outcome' ? [] : e.choices.map((c, i) => `Réponse ${i + 1}`) })), { on });
// Les moments de carrière seulement : les étapes de l'histoire d'amour (src/world/lifestyleLove.js) attendent dans la même file.
const types = (state) => (state.lifestyle.moments || []).map((m) => m.type).filter((t) => !require('../src/world/lifestyleLove').isLoveType(t)).sort();

test('le déménagement : propriétaire dans le même pays, il met son logement en location', () => {
  const state = career();
  L.buyItem(state, 'h-house');
  const house = state.lifestyle.owned[0];
  assert.strictEqual(L.residence(state.lifestyle).id, house.id);
  const s = snap('2026-10-10', { club: { ref: 2, name: 'FC Ailleurs' }, league: { id: 80, name: 'Ligue 1 Uber Eats' } });
  const tick = sync(state, s);
  assert.deepStrictEqual(tick.moments.map((m) => m.type), ['move_home', 'new_club_song']);
  assert.deepStrictEqual(types(state), ['move_home', 'new_club_song']);
  // Le déménagement passe tout de suite ; la chanson d'arrivée attend une semaine.
  const [e] = E.eventsForEdition(state, s, { pace: 'normal' });
  assert.strictEqual(e.type, 'move_home');
  assert.strictEqual(e.moment, true);
  assert.match(e.brief, /FC Ailleurs, in the same country; his home \(a house with a garden\) is near his former club, FC Test/);
  assert.deepStrictEqual(e.choices.map((c) => c.id), ['sell', 'let', 'commute']);
  assert.strictEqual(e.choices.find((c) => c.passive).id, 'let');
  assert.deepStrictEqual(E.eventsBrief(state, [e])[0].kind, 'career moment (it follows what just happened in his career)');
  write(state, [e], '2026-10-10');
  const view = E.eventsView(state).open[0];
  assert.strictEqual(view.moment, true);
  assert.deepStrictEqual(view.choices.slice(0, 2).map((c) => c.hints[0]), ['home_sell', 'home_let']);
  assert.ok(view.choices[2].hints.includes('discipline_bad'));
  const done = E.answerEvent(state, e.id, 'let');
  assert.deepStrictEqual(done.applied.home, { action: 'let', item: 'h-house', amount: 22000 });
  // Il loue ailleurs : plus de confort de son logement, un loyer à payer, un loyer qui rentre.
  assert.strictEqual(L.residence(state.lifestyle), null);
  assert.strictEqual(L.upkeepOf(state.lifestyle, 365000).lines[0].item, 'rent');
  assert.strictEqual(L.lifeTargets(state, s).moral.parts.home, 0);
  sync(state, snap('2027-01-08', { club: { ref: 2, name: 'FC Ailleurs' }, league: { id: 80, name: 'Ligue 1 Uber Eats' } }));
  const rent = state.lifestyle.ledger.find((x) => x.kind === 'rent_in');
  assert.ok(rent && rent.item === 'h-house' && rent.amount === Math.round((22000 * 90) / 365), JSON.stringify(rent));
  const v = L.lifestyleView(state);
  assert.strictEqual(v.income.rentals, 22000);
  assert.strictEqual(v.owned[0].letIncome, 22000);
  // Il peut y revenir.
  L.moveIntoHome(state, house.id);
  assert.strictEqual(L.residence(state.lifestyle).id, house.id);
  assert.throws(() => L.moveIntoHome(state, 'rien'), /plus ce logement/);
});

test('le déménagement à l’étranger : vendre ou prêter à sa famille ; cours de langue deux semaines après', () => {
  const state = career();
  L.buyItem(state, 'h-apt');
  const s = snap('2026-10-10', { club: { ref: 3, name: 'Leeds United' }, league: { id: 10, name: 'EFL Championship' } });
  sync(state, s);
  assert.deepStrictEqual(types(state), ['language_lessons', 'move_home_abroad', 'new_club_song']);
  assert.deepStrictEqual(state.lifestyle.moments.map((m) => [m.type, m.due]), [['move_home_abroad', '2026-10-10'], ['new_club_song', '2026-10-17'], ['language_lessons', '2026-10-24']]);
  const [e] = E.eventsForEdition(state, s, { pace: 'normal' });
  assert.strictEqual(e.type, 'move_home_abroad');
  assert.deepStrictEqual(e.choices.map((c) => c.id), ['sell', 'let', 'family']);
  write(state, [e], '2026-10-10');
  const cash = state.lifestyle.cash;
  const done = E.answerEvent(state, e.id, 'sell');
  assert.strictEqual(done.applied.home.action, 'sell');
  assert.strictEqual(done.applied.home.amount, 304000);
  assert.strictEqual(state.lifestyle.cash, cash + 304000);
  assert.strictEqual(state.lifestyle.owned.length, 0);
  // Un autre propriétaire prête sa maison à sa famille : ses proches s'en réjouissent.
  const s2 = career();
  L.buyItem(s2, 'h-house');
  sync(s2, s);
  const [e2] = E.eventsForEdition(s2, s, { pace: 'normal' });
  write(s2, [e2], '2026-10-10');
  const mother = s2.lifestyle.relatives.find((r) => r.id === 'mother').relation;
  const d2 = E.answerEvent(s2, e2.id, 'family');
  assert.strictEqual(d2.applied.home.action, 'family');
  assert.strictEqual(s2.lifestyle.owned[0].lent, 'family');
  assert.ok(s2.lifestyle.relatives.find((r) => r.id === 'mother').relation > mother);
  assert.strictEqual(L.residence(s2.lifestyle), null);
  // Le logement a été vendu avant sa réponse : la décision ne fait rien de plus.
  const s3 = career();
  L.buyItem(s3, 'h-house');
  sync(s3, s);
  const [e3] = E.eventsForEdition(s3, s, { pace: 'normal' });
  write(s3, [e3], '2026-10-10');
  L.sellItem(s3, s3.lifestyle.owned[0].id);
  assert.strictEqual(E.answerEvent(s3, e3.id, 'sell').applied.home, undefined);
});

test('le déménagement d’un locataire ; les moments passent avant les décisions tirées au sort', () => {
  const state = career();
  const s = snap('2026-10-10', { club: { ref: 2, name: 'FC Ailleurs' }, league: { id: 80, name: 'Ligue 1 Uber Eats' } });
  sync(state, s);
  const list = E.eventsForEdition(state, s, { pace: 'normal' });
  assert.deepStrictEqual(list.map((e) => e.type), ['move_flat']);
  assert.strictEqual(list[0].cast.cost, 3700);
  assert.strictEqual(state.lifestyle.lastEventOn, '2026-10-10');
  // Une semaine plus tard, la chanson d'arrivée : avec la décision encore en attente, la place est prise.
  const later = snap('2026-10-17', { club: { ref: 2, name: 'FC Ailleurs' }, league: { id: 80, name: 'Ligue 1 Uber Eats' } });
  sync(state, later);
  assert.deepStrictEqual(E.eventsForEdition(state, later, { pace: 'normal' }).map((e) => e.type), ['move_flat', 'new_club_song']);
  assert.deepStrictEqual(types(state), []);
  // Jamais tirés au sort : sans moment de carrière, aucune de ces décisions n'arrive.
  const s2 = career();
  const moments = new Set(E.TYPES.filter((t) => t.moment).map((t) => t.id));
  assert.strictEqual(moments.size, 11);
  for (let i = 1; i <= 30; i++) {
    const day = addDays('2026-10-01', i * 8);
    sync(s2, snap(day));
    for (const e of E.eventsForEdition(s2, snap(day), { pace: 'intense' })) { assert.ok(!moments.has(e.type), e.type); write(s2, [e], day); }
    for (const e of s2.lifestyle.events.filter((x) => x.status === 'open')) E.answerEvent(s2, e.id, e.choices[0].id);
  }
});

test('les moments de sa carrière : blessure longue, sélection, prolongation, fin de saison, départ annoncé', () => {
  const state = career();
  const day = (n) => snap(addDays('2026-10-01', n));
  sync(state, day(1), { injury: { days: 5 } });
  assert.deepStrictEqual(types(state), []);
  sync(state, day(2), { injury: { days: 30 }, callUp: { team: 'France', next: 'France - Italie (Qualifications européennes, 2026-10-12)', first: true } });
  assert.deepStrictEqual(types(state), ['first_callup', 'injury_rehab']);
  sync(state, day(3), { callUp: { team: 'France', next: null } }); // pas la première : rien
  sync(state, day(4), { droppedFromSquad: { team: 'France' }, contractSigned: { club: 'FC Test', until: '2030-06-30' }, seasonComplete: true, plannedMove: { club: 'Leeds United', effective: '2027-01-01', immediate: false } });
  assert.deepStrictEqual(types(state), ['contract_party', 'farewell_fans', 'first_callup', 'injury_rehab', 'nt_dropped', 'season_holidays']);
  const by = Object.fromEntries(state.lifestyle.moments.map((m) => [m.type, m.data]));
  assert.deepStrictEqual(by.injury_rehab, { days: 30 });
  assert.deepStrictEqual(by.farewell_fans, { to: 'Leeds United', club: 'FC Test', when: '2027-01-01' });
  // Deux à la fois au plus, les plus anciens d'abord, avec leurs montants du jour.
  const first = E.eventsForEdition(state, day(4), { pace: 'normal' });
  assert.deepStrictEqual(first.map((e) => e.type).sort(), ['first_callup', 'injury_rehab']);
  const rehab = first.find((e) => e.type === 'injury_rehab');
  assert.strictEqual(rehab.cast.days, 30);
  assert.strictEqual(rehab.cast.cost, 7300);
  assert.match(rehab.brief, /out for about 30 days/);
  assert.match(first.find((e) => e.type === 'first_callup').brief, /called up by France for the first time; his family dreams of being in the stands for France - Italie/);
  // Une blessure peu après la précédente ne redemande rien (deux mois au moins).
  write(state, first, '2026-10-05');
  for (const e of first) E.answerEvent(state, e.id, e.choices[0].id);
  sync(state, day(10), { injury: { days: 20 } });
  assert.ok(!types(state).includes('injury_rehab'));
  // Le transfert arrive : l'adieu aux supporters n'a plus lieu d'être.
  sync(state, snap('2027-01-02', { club: { ref: 3, name: 'Leeds United' }, league: { id: 10, name: 'EFL Championship' } }));
  assert.ok(!types(state).includes('farewell_fans'));
  assert.ok(types(state).includes('move_flat'));
});

test('un moment pas écrit en trois semaines est abandonné ; rien à la première synchro ni LifeStyle en pause', () => {
  const state = career();
  sync(state, snap('2026-10-02'), { contractSigned: { club: 'FC Test', until: '2030-06-30' } });
  assert.deepStrictEqual(types(state), ['contract_party']);
  sync(state, snap('2026-10-23'));
  assert.deepStrictEqual(types(state), ['contract_party']);
  sync(state, snap('2026-10-24'));
  assert.deepStrictEqual(types(state), []);
  const s2 = career();
  sync(s2, snap('2026-10-02'), { firstSync: true, contractSigned: { club: 'FC Test', until: '2030-06-30' } });
  assert.deepStrictEqual(types(s2), []);
  assert.deepStrictEqual(E.eventsTick(s2, snap('2026-10-03'), { enabled: false, changes: { contractSigned: { club: 'FC Test' } } }), { expired: [], moments: [] });
});

test('le pays d’un championnat : la France reste la France, l’Angleterre n’est pas les États-Unis', () => {
  assert.strictEqual(E.countryOf('Ligue 1 Uber Eats'), E.countryOf('Ligue 2 BKT'));
  assert.strictEqual(E.countryOf('Premier League'), E.countryOf('EFL Championship'));
  assert.notStrictEqual(E.countryOf('Premier League'), E.countryOf('MLS'));
  assert.notStrictEqual(E.countryOf('Premier League'), E.countryOf('Scottish Premiership'));
  assert.notStrictEqual(E.countryOf('Ligue 1 Uber Eats'), E.countryOf('Roshn Saudi League'));
  assert.notStrictEqual(E.countryOf('Bundesliga'), E.countryOf('Serie A TIM'));
});

test('l’adieu raconte sa vie hors du terrain ; La Relève : « son fils » reçoit une part de la fortune et la maison', () => {
  const state = career();
  state.snapshot.player.salary = 700000; // sa fondation est de la gamme Confirmé
  L.buyItem(state, 'h-house');
  L.buyItem(state, 'd-foundation');
  L.setPartner(state, { name: 'Lina Test', gender: 'f' });
  const facts = L.lifeFacts(state);
  assert.deepStrictEqual(facts.homes, [{ home: 'a house with a garden', status: 'where he lives' }]);
  assert.strictEqual(facts.own_foundation, true);
  assert.strictEqual(facts.savings_eur, Math.round(state.lifestyle.cash / 1000) * 1000);
  assert.deepStrictEqual(facts.family.map((r) => r.is), ['his mother', 'his father', state.lifestyle.relatives[2].role === 'sister' ? 'his sister' : 'his brother', 'his childhood friend', 'his partner']);
  assert.ok(facts.family.every((r) => ['very close', 'close', 'strained', 'estranged'].includes(r.bond)));
  // Dans l'édition d'adieu.
  state.seasons = { a: { season: '2026', club: 'FC Test', league: 'Ligue 2', stats: { apps: 30, goals: 8, assists: 2, minutes: 2400 }, trophies: [] } };
  state.snapshot.player.profile.age = 34;
  state.retirement = { status: 'announced', announcedOn: '2026-10-01', statement: 'Merci à tous pour ces belles années de football.' };
  const fw = R.farewellTick(state, state.snapshot, { language: 'fr', clubAuthor: (c) => ({ handle: 'x', name: c.name }), me: { handle: 'me', isMe: true } });
  assert.strictEqual(fw.news.life_off_pitch.own_foundation, true);
  assert.match(fw.news.life_off_pitch.note, /never his savings/);
  // LifeStyle en pause : rien n'est raconté.
  state.lifestyle.paused = true;
  assert.strictEqual(L.lifeFacts(state), undefined);
  state.lifestyle.paused = false;

  // La Relève.
  const old = { ...state, careerId: 'old', profile: { handle: 'td', displayName: 'Test Durand' } };
  const sum = heirSummary(old);
  assert.deepStrictEqual(sum.life, { cash: state.lifestyle.cash, home: { item: 'h-house', price: 550000 }, partner: { name: 'Lina Test', gender: 'f' } });
  const son = { careerId: 'new' };
  son.snapshot = { ...snap('2045-08-01'), player: { ...snap('2045-08-01').player, id: 77, name: 'Junior Durand', careerStart: '2045-07-01', salary: 20000 } };
  linkHeir(son, old, 'son', '2045-08-01');
  sync(son, son.snapshot, { firstSync: true });
  const ls = son.lifestyle;
  const share = Math.round((state.lifestyle.cash * 0.25) / 1000) * 1000;
  assert.strictEqual(ls.ledger.find((x) => x.kind === 'inherit').amount, share);
  assert.strictEqual(ls.inherited.cash, share);
  assert.strictEqual(ls.owned[0].item, 'h-house');
  assert.strictEqual(L.residence(ls).item, 'h-house');
  assert.strictEqual(ls.relatives.find((r) => r.id === 'father').name, 'Test Durand');
  assert.strictEqual(ls.relatives.find((r) => r.id === 'mother').name, 'Lina Test');
  // Son protégé ne reçoit rien.
  const pupil = { careerId: 'p' };
  pupil.snapshot = son.snapshot;
  linkHeir(pupil, old, 'protege', '2045-08-01');
  sync(pupil, pupil.snapshot, { firstSync: true });
  assert.strictEqual(pupil.lifestyle.owned.length, 0);
  assert.ok(!pupil.lifestyle.ledger.some((x) => x.kind === 'inherit'));
  assert.notStrictEqual(pupil.lifestyle.relatives.find((r) => r.id === 'father').name, 'Test Durand');
});
