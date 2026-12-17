'use strict';
// Les stars du football sur Kop (src/world/stars.js) : présentes dans le monde, citées dans un post, qui répond,
// soutien après une longue blessure, et leur place dans l'annuaire des mentions.
const test = require('node:test');
const assert = require('node:assert');
const { worldStars, starsIn, starOdds, starReactions, supportCast, handleOf } = require('../src/world/stars');
const { mentionDirectory } = require('../src/world/mentions');

const names = new Map([[1, 'Lionel Messi'], [2, 'Cristiano Ronaldo'], [3, 'Martin Ødegaard'], [4, 'Cole Palmer'], [5, 'Jean Dupont'], [6, 'Désiré Doué'], [7, 'Paul Martin'], [8, 'Kylian Mbappé']]);
const teams = new Map([
  [10, { name: 'Inter Miami CF', roster: [1] }],
  [11, { name: 'Al Nassr FC', roster: [2] }],
  [12, { name: 'Arsenal FC', roster: [3] }],
  [13, { name: 'Chelsea FC', roster: [4, 5] }],
  [14, { name: 'Paris Saint-Germain', roster: [6, 7] }],
  [15, { name: 'France', roster: [8], national: true }],
]);
const nameOf = (id) => names.get(id) || null;
const leagueOf = (c) => ({ 'Arsenal FC': 'Premier League', 'Chelsea FC': 'Premier League' }[c] || null);

test('stars du monde : celles d’un effectif de club, pseudo « …KOP », club et championnat du moment', () => {
  const stars = worldStars({ teams, nameOf, leagueOf, extra: [{ name: 'Jean Dupont', why: 'podium' }] });
  const by = Object.fromEntries(stars.map((s) => [s.name, s]));
  assert.strictEqual(by['Lionel Messi'].handle, 'LeoMessiKOP');
  assert.strictEqual(by['Cole Palmer'].handle, 'ColePalmerKOP');
  assert.strictEqual(by['Martin Ødegaard'].handle, 'MartinOdegaardKOP');
  assert.strictEqual(by['Cole Palmer'].club, 'Chelsea FC');
  assert.strictEqual(by['Cole Palmer'].league, 'Premier League');
  assert.strictEqual(by['Lionel Messi'].tier, 3);
  // Le joueur de l'année de son monde entre au niveau 1 ; une sélection nationale ne compte pas comme club.
  assert.strictEqual(by['Jean Dupont'].tier, 1);
  assert.ok(!by['Kylian Mbappé'], 'seulement en sélection : pas de club, pas de star');
  // Lui-même n'est jamais une star de la liste.
  assert.ok(!worldStars({ teams, nameOf, me: 'Cole Palmer' }).some((s) => s.name === 'Cole Palmer'));
  assert.strictEqual(handleOf('Joško Gvardiol'), 'JoskoGvardiolKOP');
});

test('stars citées : pseudo, nom, surnom en mot entier ; pas de faux amis', () => {
  const stars = worldStars({ teams, nameOf, leagueOf });
  const names0 = (t) => starsIn(t, stars).map((s) => s.name).sort();
  assert.deepStrictEqual(names0('Une bicyclette à la Ronaldo ce soir 🚲'), ['Cristiano Ronaldo']);
  assert.deepStrictEqual(names0('merci @ColePalmerKOP pour le conseil'), ['Cole Palmer']);
  assert.deepStrictEqual(names0('Messi et CR7, les deux GOAT'), ['Cristiano Ronaldo', 'Lionel Messi']);
  assert.deepStrictEqual(names0('Odegaard m’a inspiré'), ['Martin Ødegaard']);
  // « doué » n'est pas Désiré Doué, « Palmeras » n'est pas Palmer.
  assert.deepStrictEqual(names0('je suis doué, rendez-vous à Palmeras'), []);
  assert.deepStrictEqual(names0('Désiré Doué, quel joueur'), ['Désiré Doué']);
});

test('qui répond : une icône répond rarement à un inconnu, son club et son championnat rapprochent', () => {
  const stars = worldStars({ teams, nameOf, leagueOf });
  const messi = stars.find((s) => s.name === 'Lionel Messi'), palmer = stars.find((s) => s.name === 'Cole Palmer');
  assert.ok(starOdds(messi, { followers: 4200 }).reply <= 0.05);
  assert.ok(starOdds(messi, { followers: 2e7 }).reply >= 0.5);
  assert.ok(starOdds(palmer, { followers: 4200, league: 'Premier League' }).reply > starOdds(palmer, { followers: 4200 }).reply);
  assert.strictEqual(starOdds(palmer, { followers: 10, club: 'Chelsea FC' }).reply, 1);
  // Tirage : sous la chance de réponse → répond ; entre réponse et j'aime → aime ; au-dessus → silence.
  const acts = (r) => starReactions([messi], { followers: 4200 }, () => r)[0].act;
  assert.strictEqual(acts(0.01), 'reply');
  assert.strictEqual(acts(0.05), 'like');
  assert.strictEqual(acts(0.5), 'silence');
});

test('soutien après une longue blessure : coéquipiers, puis stars s’il est connu, sinon joueurs de son championnat', () => {
  const stars = worldStars({ teams, nameOf, leagueOf });
  const teammates = [{ name: 'A', handle: 'A1' }, { name: 'B', handle: 'B1' }, { name: 'C', handle: 'C1' }, { name: 'D', handle: 'D1' }];
  const leaguePlayers = [{ name: 'L1', handle: 'L1', team: 'X' }, { name: 'L2', handle: 'L2', team: 'Y' }];
  const rand = () => 0.3;
  assert.deepStrictEqual(supportCast({ injuredDays: 10, teammates, stars }, rand), [], 'blessure courte : rien');
  const unknown = supportCast({ injuredDays: 120, followers: 4200, teammates, stars, leaguePlayers }, rand);
  assert.strictEqual(unknown.filter((p) => p.why === 'teammate').length, 3);
  assert.strictEqual(unknown.filter((p) => p.why === 'star').length, 0);
  assert.strictEqual(unknown.filter((p) => p.why === 'league').length, 2);
  const famous = supportCast({ injuredDays: 120, followers: 3e6, teammates, stars, leaguePlayers, league: 'Premier League', club: 'Chelsea FC' }, rand);
  const famousStars = famous.filter((p) => p.why === 'star');
  assert.strictEqual(famousStars.length, 3);
  assert.ok(famousStars.every((p) => p.handle.endsWith('KOP') && p.team !== 'Chelsea FC'));
});

test('annuaire des mentions : stars certifiées ; une star coéquipière garde son pseudo « …KOP »', () => {
  const state = {
    snapshot: { player: { name: 'Moi' }, club: { name: 'Chelsea FC', ref: 13 }, rosters: { mine: ['Cole Palmer', 'Jean Dupont'], opponent: null }, table: [] },
    stars: worldStars({ teams, nameOf, leagueOf }),
    accounts: {},
  };
  const dir = mentionDirectory(state);
  const palmer = dir.filter((e) => e.name === 'Cole Palmer');
  assert.strictEqual(palmer.length, 1);
  assert.strictEqual(palmer[0].handle, 'ColePalmerKOP');
  assert.strictEqual(palmer[0].side, 'teammate');
  assert.strictEqual(dir.find((e) => e.name === 'Jean Dupont').handle, 'JeanDupont');
  const messi = dir.find((e) => e.name === 'Lionel Messi');
  assert.deepStrictEqual([messi.handle, messi.side, messi.verified, messi.team], ['LeoMessiKOP', 'star', true, 'Inter Miami CF']);
});
