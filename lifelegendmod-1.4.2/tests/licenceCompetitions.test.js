'use strict';
// La Licence : les compétitions proposées pour ses rêves = toutes celles de la sauvegarde, même sans match encore
// (carrière commencée le 1er janvier : pas un match de Premier League ni de Ligue des champions dans la sauvegarde).
const test = require('node:test');
const assert = require('node:assert/strict');
const { competitionNames } = require('../src/world/snapshot');

const career = (names, matchIds = []) => ({
  competitions: new Map(names.map((n, i) => [i + 1, n])),
  matches: matchIds.map((id) => ({ competitionId: id })),
});

test('competitionNames : toutes les compétitions, même sans match', () => {
  const c = career(['Canadian Premier League', 'Premier League', 'UEFA Champions League', 'FIFA World Cup'], [1]);
  assert.deepEqual(competitionNames(c), ['Canadian Premier League', 'FIFA World Cup', 'Premier League', 'UEFA Champions League']);
});

test('competitionNames : sans les amicaux ni les phases, une seule fois chaque nom', () => {
  const c = career([
    'UEFA Champions League', 'UEFA Champions League', 'Match amical international', "Match d'entraînement", 'Match de gala', '4+4',
    'Bundesliga', 'Bundesliga Relegation Round', 'Bundesliga Championship Round', 'MLS First Round', 'Liga MX Apertura Playoffs',
    'Regular Season', 'Top Six', 'Playoffs Group A', 'Cypriot First Division Regular Season', 'Copa America', 'Copa América',
    'Liga MX Apertura',
  ]);
  assert.deepEqual(competitionNames(c), ['Bundesliga', 'Copa America', 'Cypriot First Division', 'Liga MX Apertura', 'UEFA Champions League']);
});
