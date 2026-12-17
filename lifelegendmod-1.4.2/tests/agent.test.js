'use strict';
// L'agent : quand son point mercato est dû, et la réorientation d'offres (expérimentale) désactivée par défaut.

const test = require('node:test');
const assert = require('node:assert');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const { reportDue, applyStance, extensionByStance } = require(path.join(ROOT, 'src/world/agent.js'));
const world = require(path.join(ROOT, 'src/world/world.js'));

const view = (o = {}) => ({ computedOn: '2021-02-10', windowOpen: false, offers: [], clubs: [{ team: 'Utrecht', trend: 'flat' }, { team: 'Augsburg', trend: 'flat' }], extension: 30, ...o });
const agent = (days, rep = {}) => ({ lastReportOn: new Date(Date.parse('2021-02-10') - days * 864e5).toISOString().slice(0, 10), reported: { clubs: [{ team: 'Utrecht' }, { team: 'Augsburg' }], extension: 30, windowOpen: false, offers: [], ...rep } });

test('point mercato de l’agent : rare, sauf vraie nouveauté', () => {
  assert.strictEqual(reportDue({ reported: null }, view()), true, 'premier rapport');
  assert.strictEqual(reportDue(agent(14), view()), false, '14 jours sans nouveauté');
  assert.strictEqual(reportDue(agent(41), view()), false, '41 jours sans nouveauté');
  assert.strictEqual(reportDue(agent(42), view()), true, '6 semaines');
  assert.strictEqual(reportDue(agent(5), view({ clubs: [{ team: 'Augsburg', trend: 'flat' }, { team: 'Utrecht', trend: 'flat' }] })), false, 'mêmes clubs dans un autre ordre');
  assert.strictEqual(reportDue(agent(5), view({ clubs: [{ team: 'Utrecht', trend: 'flat' }, { team: 'Genk', trend: 'new' }] })), true, 'nouveau club intéressé');
  assert.strictEqual(reportDue(agent(5), view({ offers: [{ club: 'Genk', salary: 50000, contractUntil: '2023-08-31' }] })), true, 'nouvelle offre');
  assert.strictEqual(reportDue(agent(5), view({ extension: 46 })), false, 'prolongation +16 points');
  assert.strictEqual(reportDue(agent(5), view({ extension: 52 })), true, 'prolongation +22 points');
  assert.strictEqual(reportDue(agent(5, { windowOpen: false }), view({ windowOpen: true })), true, 'ouverture du mercato');
});

test('réorientation d’offres : refusée tant qu’elle n’est pas activée, sans toucher à la carrière', () => {
  const store = { activeCareer: () => { throw new Error('la carrière ne doit pas être lue'); } };
  assert.throws(() => world.redirectOffer({ store, settings: {}, offerId: 1, toRef: 2 }), /désactivée/);
  assert.throws(() => world.redirectOffer({ store, settings: { offerRedirect: false }, offerId: 1, toRef: 2 }), /désactivée/);
});

test('prolongation : les chiffres par attitude sont ceux que donnerait chaque attitude', () => {
  const market = { extensionBase: 0.4962, following: [] };
  const by = extensionByStance(market);
  assert.deepStrictEqual(by, { stay: 62, open: 50, leave: 27 });
  for (const stance of ['stay', 'open', 'leave']) {
    const v = applyStance(market, stance, null);
    assert.strictEqual(v.extension, by[stance]);
    assert.deepStrictEqual(v.extensionByStance, by);
  }
});

test('prolongation : contrat encore long, pas de chiffre quelle que soit l’attitude', () => {
  const market = { extensionBase: null, following: [] };
  assert.deepStrictEqual(extensionByStance(market), { stay: null, open: null, leave: null });
  assert.strictEqual(applyStance(market, 'stay', null).extension, null);
});

// ---- Sa vraie place de titulaire (idée d'un joueur, 2026-11-26) ----
const { starterOutlook } = require(path.join(ROOT, 'src/world/agent.js'));

test('place de titulaire : d’après les feuilles de match, chaque note comparée à la moyenne de son match', () => {
  const entry = (playerId, pos, rating, starter = true) => ({ playerId, pos, starter, minutes: 90, ratingRaw: Math.round(rating * 10) });
  const filler = (base, n = 10) => Array.from({ length: n }, (_, i) => entry(base + i, 4, 6));
  const matches = [];
  // Lui (avant-centre, id 1) : 8 matchs où il est nettement au-dessus de la moyenne.
  for (let i = 0; i < 8; i++) matches.push({ played: true, date: `2026-09-${10 + i}`, home: { ref: 100 }, away: { ref: 900 + i }, homeLineup: [entry(1, 9, 7.4), ...filler(10)], awayLineup: filler(500) });
  // Club 200 : un avant-centre moyen ; club 300 : un avant-centre excellent ; club 400 : pas d'avant-centre.
  for (let i = 0; i < 6; i++) {
    matches.push({ played: true, date: `2026-09-${10 + i}`, home: { ref: 200 }, away: { ref: 800 + i }, homeLineup: [entry(20, 9, 6), ...filler(30)], awayLineup: filler(600) });
    matches.push({ played: true, date: `2026-09-${10 + i}`, home: { ref: 300 }, away: { ref: 700 + i }, homeLineup: [entry(40, 9, 8.2), ...filler(50)], awayLineup: filler(650) });
    matches.push({ played: true, date: `2026-09-${10 + i}`, home: { ref: 400 }, away: { ref: 600 + i }, homeLineup: filler(70, 11), awayLineup: filler(680) });
  }
  const club = (prestige) => ({ team: 'X', league: 'L', prestige, level: 0.3 });
  const prestige = new Map([[100, club(0.5)], [200, club(0.5)], [300, club(0.5)], [400, club(0.5)]]);
  const o = starterOutlook({ player: { id: 1 }, matches }, { club: { ref: 100 } }, prestige);
  assert.strictEqual(o.group, 'cf');
  assert.ok(o.edge > 0.5, `${o.edge}`);
  const at = (ref) => o.clubs.get(ref);
  assert.ok(at(200).chance >= 80, `club moyen ${at(200).chance}`);
  assert.ok(at(300).chance <= 20, `club fort ${at(300).chance}`);
  assert.deepStrictEqual([at(400).fits, at(400).chance], [false, 10]);
  // Un club plus fort note plus durement : le même club moyen, un cran au-dessus, fait baisser sa chance.
  const higher = starterOutlook({ player: { id: 1 }, matches }, { club: { ref: 100 } }, new Map([...prestige, [200, { ...club(0.8), level: 0.6 }]]));
  assert.ok(higher.clubs.get(200).chance < at(200).chance);
  // Pas assez de matchs pour en juger : pas d'estimation (l'agent garde l'ancienne).
  assert.strictEqual(starterOutlook({ player: { id: 1 }, matches: matches.slice(-6) }, { club: { ref: 100 } }, prestige), null);
});
