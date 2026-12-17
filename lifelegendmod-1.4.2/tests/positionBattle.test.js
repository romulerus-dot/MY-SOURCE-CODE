'use strict';
// Concurrent au poste et « pourquoi tu joues (ou pas) » (src/world/positionBattle.js), ajouts du 2026-11-30.

const test = require('node:test');
const assert = require('node:assert');
const { battleFromCareer, battleTick, whyPlaying, battleFacts } = require('../src/world/positionBattle');

const ME = 10, CLUB = 1;
// Postes des feuilles de match : 1 défenseur central, 4 milieu central, 9 avant-centre.
const e = (playerId, pos, { starter = true, minutes = starter ? 90 : 20, rating = 60, goals = 0, assists = 0 } = {}) => ({ playerId, pos, starter, minutes, ratingRaw: rating, goals, assists });
// n matchs du club ; lineupOf(i) donne la feuille de match du club au i-ème match (l'adversaire aligne 11 joueurs à 6,0).
function career(n, lineupOf, { roster = null, joined = null, position = 'AC' } = {}) {
  const matches = Array.from({ length: n }, (_, i) => ({
    played: true, date: `2027-03-${String(i + 1).padStart(2, '0')}`, competitionId: 5,
    home: { ref: CLUB, name: 'New York RB' }, away: { ref: 200 + i, name: `Adversaire ${i + 1}` },
    homeLineup: lineupOf(i), awayLineup: Array.from({ length: 11 }, (_, k) => e(900 + k, 4)),
  }));
  return { matches, club: { ref: CLUB, roster: roster || [ME, 11, 12, 13, 14] }, player: { id: ME, history: joined ? { joinedClub: joined } : null, profile: { position } } };
}
const names = { [ME]: 'William Marshall', 11: 'Julian Hall', 12: 'Eric Choupo', 13: 'Adri Mehmeti', 14: 'Ethan Horvath' };
const nameOf = (id) => names[id] || null;

test('un seul avant-centre : il est titulaire, le concurrent est le premier remplaçant du poste', () => {
  const b = battleFromCareer(career(10, (i) => [e(ME, 9, { rating: 70 }), e(13, 4), i < 2 ? e(11, 9, { starter: false }) : e(11, 9, { starter: false, minutes: 15 })]), nameOf);
  assert.strictEqual(b.group, 'cf');
  assert.strictEqual(b.places, 1);
  assert.strictEqual(b.status, 'alone');                       // personne d'autre n'a été titulaire en pointe
  assert.strictEqual(b.rival, null);
  const b2 = battleFromCareer(career(10, (i) => [i < 7 ? e(ME, 9, { rating: 70 }) : e(ME, 9, { starter: false }), i >= 7 ? e(11, 9) : e(11, 9, { starter: false })]), nameOf);
  assert.strictEqual(b2.rival.name, 'Julian Hall');
  assert.strictEqual(b2.status, 'ahead');                      // 7 titularisations contre 3
  assert.deepStrictEqual([b2.me.starts, b2.rival.starts], [7, 3]);
  assert.strictEqual(b2.strip.length, 10);
  assert.deepStrictEqual(b2.strip.at(-1), { date: '2027-03-10', opponent: 'Adversaire 10', me: 'sub', rival: 'start' });
});

test('remplaçant : le concurrent est celui qui tient la place, et le statut dit qui est devant', () => {
  const b = battleFromCareer(career(10, (i) => [i < 2 ? e(ME, 9) : e(ME, 9, { starter: false }), i < 2 ? e(11, 9, { starter: false }) : e(11, 9)]), nameOf);
  assert.strictEqual(b.rival.name, 'Julian Hall');
  assert.strictEqual(b.status, 'behind');                      // 2 contre 8
  assert.strictEqual(b.rank, 2);
  const even = battleFromCareer(career(10, (i) => [i % 2 ? e(ME, 9) : e(ME, 9, { starter: false }), i % 2 ? e(11, 9, { starter: false }) : e(11, 9)]), nameOf);
  assert.strictEqual(even.status, 'shared');                   // 5 et 5
});

test('deux places en attaque : le concurrent est le troisième, la hiérarchie les montre tous', () => {
  const b = battleFromCareer(career(10, (i) => [e(ME, 9), i < 7 ? e(12, 9) : e(11, 9), i < 7 ? e(11, 9, { starter: false }) : e(12, 9, { starter: false })]), nameOf);
  assert.strictEqual(b.places, 2);
  assert.strictEqual(b.rival.name, 'Julian Hall');
  assert.strictEqual(b.status, 'ahead');
  assert.deepStrictEqual(b.depth.map((d) => [d.name, d.starts, Boolean(d.me), Boolean(d.rival)]), [['William Marshall', 10, true, false], ['Eric Choupo', 7, false, false], ['Julian Hall', 3, false, true]]);
});

test('un joueur parti du club ne compte plus ; sans titularisation, le poste vient du profil', () => {
  const lu = (i) => [i < 3 ? e(ME, 9, { starter: false }) : e(ME, 9), i < 3 ? e(11, 9) : e(11, 9, { starter: false })];
  assert.strictEqual(battleFromCareer(career(10, lu, { roster: [ME, 12, 13] }), nameOf).rival, null);
  const b = battleFromCareer(career(5, (i) => [e(ME, 9, { starter: false }), e(13, 4), e(12, 1)], { position: 'MC' }), nameOf);
  assert.strictEqual(b.group, 'cm');
  assert.strictEqual(b.rival.name, 'Adri Mehmeti');
  assert.strictEqual(b.status, 'behind');
  assert.strictEqual(battleFromCareer(career(2, () => [e(ME, 9)]), nameOf), null);       // trop peu de matchs
  // Seulement depuis son arrivée au club.
  assert.strictEqual(battleFromCareer(career(10, () => [e(ME, 9)], { joined: '2027-03-09' }), nameOf), null);
});

// Synchro : un snapshot minimal avec la bataille donnée.
const snapOf = (battle, { date = '2027-04-01', roster = ['William Marshall', 'Julian Hall', 'Eric Choupo'] } = {}) => ({ gameDate: date, positionBattle: battle, rosters: { mine: roster } });
const battle = (status, rival = { id: 11, name: 'Julian Hall', starts: 3 }) => ({ group: 'cf', places: 1, matches: 10, status, me: { starts: status === 'ahead' ? 8 : 2 }, rival });

test('à la synchro : il prend la place, il la perd, une fois toutes les trois semaines au plus', () => {
  const state = {};
  assert.strictEqual(battleTick(state, snapOf(battle('behind')), { firstSync: true }), null);           // rien la première fois
  const won = battleTick(state, snapOf(battle('ahead'), { date: '2027-04-08' }));
  assert.strictEqual(won.kind, 'overtook');
  assert.strictEqual(won.rival, 'Julian Hall');
  assert.deepStrictEqual(won.starts_last_matches, { him: 8, competitor: 3, matches: 10 });
  assert.strictEqual(battleTick(state, snapOf(battle('behind'), { date: '2027-04-15' })), null);      // trop tôt
  battleTick(state, snapOf(battle('ahead'), { date: '2027-04-20' }));                                  // revenu devant, rien
  const lost = battleTick(state, snapOf(battle('behind'), { date: '2027-05-10' }));
  assert.strictEqual(lost.kind, 'lost_place');
  assert.strictEqual(state.battle.history.length, 2);
});

test('à la synchro : son concurrent quitte le club, un nouveau venu le remplace', () => {
  const state = { transfers: [{ player: 'Julian Hall', from: 'New York RB', to: 'LA Galaxy', direction: 'départ' }, { player: 'Paulo Novo', from: 'Benfica', to: 'New York RB', direction: 'arrivée' }] };
  battleTick(state, snapOf(battle('shared')), { firstSync: true });
  const gone = battleTick(state, snapOf(battle('alone', null), { date: '2027-04-03', roster: ['William Marshall', 'Eric Choupo'] }));
  assert.deepStrictEqual({ kind: gone.kind, rival: gone.rival, to: gone.to }, { kind: 'rival_left', rival: 'Julian Hall', to: 'LA Galaxy' });
  const fresh = battleTick(state, snapOf(battle('shared', { id: 30, name: 'Paulo Novo', starts: 4 }), { date: '2027-05-01', roster: ['William Marshall', 'Eric Choupo', 'Paulo Novo'] }));
  assert.deepStrictEqual({ kind: fresh.kind, rival: fresh.rival, from: fresh.from }, { kind: 'new_rival', rival: 'Paulo Novo', from: 'Benfica' });
});

// Pourquoi il joue : les fixtures du snapshot (me = sa ligne).
const fx = (n, me) => Array.from({ length: n }, (_, i) => ({ played: true, date: `2027-03-${String(i + 1).padStart(2, '0')}`, me: me(i) }));
test('pourquoi il joue (ou pas) : statut et raisons', () => {
  const s = { gameDate: '2027-04-01', club: { coach: 'Michael Bradley' }, player: { history: { joinedClub: '2026-07-01' }, profile: { formArrowLevel: 4, formArrow: 'Excellente', age: 18, unavailableDays: 0 } },
    fixtures: fx(10, (i) => ({ starter: i < 8, minutes: i < 8 ? 90 : 0, goals: i === 2 ? 2 : 0, assists: i === 3 ? 1 : 0 })),
    positionBattle: { group: 'cf', places: 1, matches: 10, status: 'ahead', me: { starts: 8, edge: 0.4, rated: 8, apps: 8, minutes: 720, goals: 2, assists: 1, avg: 6.8 }, rival: { name: 'Julian Hall', starts: 2, edge: -0.2, rated: 2, apps: 6, minutes: 300, goals: 0, assists: 0, avg: 5.9 }, depth: [] } };
  const w = whyPlaying({}, s);
  assert.strictEqual(w.status, 'starter');
  assert.deepStrictEqual([w.starts, w.subs, w.goals, w.assists], [8, 0, 2, 1]);
  assert.deepStrictEqual(w.factors.map((f) => [f.k, f.tone]), [['battle_up', 'up'], ['form', 'up'], ['decisive', 'up'], ['coach_good', 'flat'], ['coach_young', 'up']]); // Michael Bradley : un formateur (src/world/coachStyle.js), il a 18 ans
  const hurt = whyPlaying({ conduct: { stage: 2, incidents: [{ target: 'coach', level: 3, date: '2027-03-20' }], pending: { count: 1, matches: [{}] } } }, { ...s, player: { ...s.player, profile: { ...s.player.profile, unavailableDays: 12, formArrowLevel: 0 } } });
  assert.strictEqual(hurt.status, 'injured');
  assert.deepStrictEqual(hurt.factors.filter((f) => f.tone === 'down').map((f) => f.k), ['injury', 'left_out', 'form', 'coach_broken']);
  const facts = battleFacts({}, s);
  assert.strictEqual(facts.competitor.name, 'Julian Hall');
  assert.strictEqual(facts.situation, 'he is currently ahead of the competitor for the starting place');
  assert.deepStrictEqual(facts.playing_time_reasons, ['better ratings than his competitor lately', 'form: good', 'decisive lately (goals and assists)', 'his coach likes to give young players a chance']);
  assert.strictEqual(battleFacts({}, { ...s, positionBattle: null }), undefined);
});
